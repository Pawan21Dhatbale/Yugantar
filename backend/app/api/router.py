"""Top-level API router mounting all feature route modules."""

from fastapi import APIRouter

from app.api.routes import (
    analysis,
    analytics,
    assessments,
    demo_ingestion,
    evidence,
    health,
    ingestion,
    interviews,
    local_app,
    roadmap,
    roles,
    skills,
)

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(local_app.router, prefix="/local-app", tags=["local-app"])
api_router.include_router(skills.router, prefix="/skills", tags=["skills"])
api_router.include_router(roles.router, prefix="/roles", tags=["roles"])
api_router.include_router(ingestion.router, prefix="/ingestion", tags=["ingestion"])
api_router.include_router(demo_ingestion.router, prefix="/demo-ingestion", tags=["demo-ingestion"])
api_router.include_router(analysis.router, prefix="/analysis", tags=["analysis"])
api_router.include_router(roadmap.router, prefix="/roadmap", tags=["roadmap"])
api_router.include_router(analytics.router, prefix="/analytics", tags=["analytics"])
api_router.include_router(evidence.router, prefix="/evidence", tags=["evidence"])
api_router.include_router(assessments.router, prefix="/assessments", tags=["assessments"])
api_router.include_router(interviews.router, prefix="/interviews", tags=["interviews"])
