"""Backend-only Judge0 API proxy client.

Always returns an honest unconfigured state if JUDGE0_API_URL / JUDGE0_API_KEY
are not set in backend/.env.
"""

from __future__ import annotations

import asyncio
from typing import Any

import httpx

from app.core.config import settings

JUDGE0_LANGUAGE_IDS: dict[str, int] = {
    "python": 71,      # Python 3.8.1
    "javascript": 63,  # Node.js
    "typescript": 74,  # TypeScript
    "java": 62,        # Java (OpenJDK)
    "cpp": 54,         # C++ (GCC)
}


class Judge0NotConfiguredError(RuntimeError):
    """Raised when Judge0 credentials are missing."""


async def run_submission(
    *,
    source_code: str,
    language: str,
    stdin: str = "",
    expected_output: str = "",
    timeout_seconds: float = 15.0,
) -> dict[str, Any]:
    """Submit code to Judge0 and poll briefly for execution output."""
    if not settings.is_judge0_configured:
        raise Judge0NotConfiguredError(
            "Judge0 is not configured. Add JUDGE0_API_URL and JUDGE0_API_KEY to backend/.env."
        )

    lang_id = JUDGE0_LANGUAGE_IDS.get(language.lower())
    if lang_id is None:
        raise ValueError(f"Unsupported language '{language}'.")

    headers = {"Content-Type": "application/json", "X-RapidAPI-Key": settings.judge0_api_key}
    base = settings.judge0_api_url.rstrip("/")

    async with httpx.AsyncClient(timeout=timeout_seconds, headers=headers) as client:
        create_resp = await client.post(
            f"{base}/submissions",
            params={"base64_encoded": "false", "wait": "false"},
            json={
                "source_code": source_code,
                "language_id": lang_id,
                "stdin": stdin,
                "expected_output": expected_output,
            },
        )
        create_resp.raise_for_status()
        token = create_resp.json().get("token")
        if not token:
            raise RuntimeError("Judge0 did not return a submission token.")

        for _ in range(8):
            await asyncio.sleep(1.0)
            poll = await client.get(
                f"{base}/submissions/{token}",
                params={"base64_encoded": "false"},
            )
            poll.raise_for_status()
            data = poll.json()
            status_id = (data.get("status") or {}).get("id", 0)
            if status_id >= 3:  # Completed (Accepted / Wrong Answer / Error)
                return data

    raise RuntimeError("Judge0 submission timed out waiting for result.")
