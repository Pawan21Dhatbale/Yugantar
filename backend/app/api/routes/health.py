"""System health and honest integration configuration status."""

from fastapi import APIRouter

from app.core.config import settings

router = APIRouter()


@router.get("/health")
async def health():
    using_demo_store = settings.demo_mode and not settings.is_supabase_configured
    return {
        "status": "healthy",
        "service": "dnyansetu-api",
        "mode": "local_clean" if using_demo_store else "connected",
        "integrations": {
            "supabase": settings.is_supabase_configured,
            "gemini": settings.is_gemini_configured,
            "github_token": settings.is_github_configured,
            "judge0": settings.is_judge0_configured,
        },
    }
