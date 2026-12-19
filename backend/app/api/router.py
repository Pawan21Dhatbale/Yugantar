from fastapi import APIRouter
from app.api.routes import health, skills, analysis

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(skills.router, prefix="/skills", tags=["skills"])
api_router.include_router(analysis.router, prefix="/analysis", tags=["analysis"])
