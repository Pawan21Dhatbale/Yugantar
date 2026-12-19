from app.core.config import settings

async def generate_text(prompt: str) -> str:
    """Backend-only Gemini integration boundary."""
    if not settings.gemini_api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured.")
    from google import genai
    client = genai.Client(api_key=settings.gemini_api_key)
    response = client.models.generate_content(model=settings.gemini_model, contents=prompt)
    return response.text or ""
