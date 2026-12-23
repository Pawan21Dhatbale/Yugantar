from fastapi import APIRouter
from app.api.routes import analysis, auth, dashboard, esco, health, skills

api_router = APIRouter()
api_router.include_router(health.router, tags=["health"])
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"])
api_router.include_router(esco.router, prefix="/esco", tags=["esco"])
api_router.include_router(skills.router, prefix="/skills", tags=["skills"])
api_router.include_router(analysis.router, prefix="/analysis", tags=["analysis"])
