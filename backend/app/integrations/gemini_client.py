"""Backend-only Google Gemini API client (LLM + Embeddings).

Key safety rules:
- GEMINI_API_KEY is never exposed to the frontend.
- All calls are async (`client.aio`) so FastAPI never blocks the event loop.
- Structured outputs are strictly validated with Pydantic (`schema.model_validate_json`).
- Clear `GeminiNotConfiguredError` is raised when the API key is missing so routes
  return an honest 503 unconfigured response.
"""

import asyncio
import logging
from functools import lru_cache
from typing import TypeVar

from pydantic import BaseModel, ValidationError

from app.core.config import settings

logger = logging.getLogger(__name__)

T = TypeVar("T", bound=BaseModel)


class GeminiNotConfiguredError(RuntimeError):
    """Raised when GEMINI_API_KEY is missing."""


class GeminiRequestError(RuntimeError):
    """Raised when Gemini fails after retries or returns invalid output."""


@lru_cache(maxsize=1)
def get_gemini_client():
    """Return a cached singleton `google.genai.Client`."""
    if not settings.gemini_api_key:
        raise GeminiNotConfiguredError(
            "GEMINI_API_KEY is not configured. Add it to backend/.env to enable AI features."
        )
    from google import genai

    return genai.Client(api_key=settings.gemini_api_key)


def clear_gemini_client_cache() -> None:
    """Clear the cached client (useful for tests when env changes)."""
    get_gemini_client.cache_clear()


async def generate_text(
    prompt: str,
    *,
    system_instruction: str | None = None,
    timeout_seconds: float = 30.0,
    max_retries: int = 2,
) -> str:
    """Generate plain text asynchronously with timeout and simple retry/backoff."""
    client = get_gemini_client()
    from google.genai import types

    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        temperature=0.2,
    )

    last_error: Exception | None = None
    for attempt in range(max_retries + 1):
        try:
            response = await asyncio.wait_for(
                client.aio.models.generate_content(
                    model=settings.gemini_model,
                    contents=prompt,
                    config=config,
                ),
                timeout=timeout_seconds,
            )
            return response.text or ""
        except TimeoutError as exc:
            last_error = exc
            logger.warning("Gemini text request timed out (attempt %d/%d).", attempt + 1, max_retries + 1)
        except Exception as exc:
            last_error = exc
            logger.warning("Gemini text request failed (attempt %d/%d): %s", attempt + 1, max_retries + 1, exc)

        if attempt < max_retries:
            await asyncio.sleep(1.0 * (attempt + 1))

    raise GeminiRequestError(f"Gemini text generation failed: {last_error}") from last_error


async def generate_structured(
    prompt: str,
    schema: type[T],
    *,
    system_instruction: str | None = None,
    timeout_seconds: float = 45.0,
    max_retries: int = 2,
) -> T:
    """Generate JSON constrained to a Pydantic schema and validate it strictly.

    Treat all LLM output as untrusted input: even with `response_schema`, we
    explicitly validate with `schema.model_validate_json(...)`.
    """
    client = get_gemini_client()
    from google.genai import types

    config = types.GenerateContentConfig(
        system_instruction=system_instruction,
        response_mime_type="application/json",
        response_schema=schema,
        temperature=0.1,
    )

    last_error: Exception | None = None
    for attempt in range(max_retries + 1):
        try:
            response = await asyncio.wait_for(
                client.aio.models.generate_content(
                    model=settings.gemini_model,
                    contents=prompt,
                    config=config,
                ),
                timeout=timeout_seconds,
            )
            raw_text = (response.text or "").strip()
            if not raw_text:
                raise GeminiRequestError("Gemini returned an empty structured response.")
            return schema.model_validate_json(raw_text)
        except ValidationError as exc:
            last_error = exc
            logger.warning(
                "Gemini output failed Pydantic validation for %s (attempt %d/%d): %s",
                schema.__name__,
                attempt + 1,
                max_retries + 1,
                exc,
            )
        except TimeoutError as exc:
            last_error = exc
            logger.warning(
                "Gemini structured request timed out for %s (attempt %d/%d).",
                schema.__name__,
                attempt + 1,
                max_retries + 1,
            )
        except Exception as exc:
            last_error = exc
            logger.warning(
                "Gemini structured request failed for %s (attempt %d/%d): %s",
                schema.__name__,
                attempt + 1,
                max_retries + 1,
                exc,
            )

        if attempt < max_retries:
            await asyncio.sleep(1.0 * (attempt + 1))

    raise GeminiRequestError(
        f"Gemini structured generation failed for {schema.__name__}: {last_error}"
    ) from last_error


async def embed_texts(
    texts: list[str],
    *,
    output_dimensionality: int | None = None,
    timeout_seconds: float = 30.0,
) -> list[list[float]]:
    """Compute text embeddings using Gemini Embeddings API (zero local PyTorch RAM).

    Default model: `gemini-embedding-001` with `output_dimensionality=768`
    to match `public.skill_embeddings.embedding vector(768)`.
    """
    if not texts:
        return []

    client = get_gemini_client()
    from google.genai import types

    dim = output_dimensionality or settings.embedding_dim
    config = types.EmbedContentConfig(output_dimensionality=dim)

    try:
        response = await asyncio.wait_for(
            client.aio.models.embed_content(
                model=settings.gemini_embedding_model,
                contents=texts,
                config=config,
            ),
            timeout=timeout_seconds,
        )
        return [list(item.values) for item in response.embeddings]
    except TimeoutError as exc:
        raise GeminiRequestError("Gemini embedding request timed out.") from exc
    except Exception as exc:
        raise GeminiRequestError(f"Gemini embedding request failed: {exc}") from exc
