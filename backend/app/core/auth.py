"""Supabase JWT authentication and role-based access helpers.

How it works (plain English):
1. Frontend sends `Authorization: Bearer <supabase_access_token>`.
2. If `SUPABASE_JWT_SECRET` is configured, we verify the JWT locally (fast, HS256).
   Otherwise, if Supabase URL + keys are configured, we verify via `supabase.auth.get_user()`.
3. We load the user's `role` and `department_id` from `public.profiles` (never trust a role
   sent by the client!).
4. Protected routes use `Depends(get_current_user)` or `Depends(require_role("faculty", "admin"))`.
"""

import logging
from typing import Any

import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from app.core.config import settings
from app.integrations.supabase_client import get_supabase_admin

logger = logging.getLogger(__name__)

# auto_error=False lets us return clean, consistent 401/503 responses.
bearer_scheme = HTTPBearer(auto_error=False)


class AuthenticatedUser(BaseModel):
    """Identity extracted from a verified Supabase JWT + `profiles` table."""

    user_id: str
    email: str | None = None
    role: str = "student"
    department_id: str | None = None


def _decode_jwt_locally(token: str) -> dict[str, Any]:
    """Verify a Supabase HS256 access token locally using SUPABASE_JWT_SECRET."""
    try:
        payload = jwt.decode(
            token,
            settings.supabase_jwt_secret,
            algorithms=["HS256"],
            audience="authenticated",
        )
        return payload
    except jwt.ExpiredSignatureError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token has expired. Please sign in again.",
        ) from exc
    except jwt.InvalidTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        ) from exc


def _load_profile_claims(user_id: str, fallback_email: str | None) -> AuthenticatedUser:
    """Fetch authoritative role and department_id from `public.profiles`."""
    try:
        client = get_supabase_admin()
        response = (
            client.table("profiles")
            .select("id, email, role, department_id")
            .eq("id", user_id)
            .maybe_single()
            .execute()
        )
        row = response.data if response else None
    except Exception as exc:
        logger.warning("Failed to load profile for user %s: %s", user_id, exc)
        row = None

    if not row:
        # Safe default: never elevate to faculty/admin if profile lookup fails.
        return AuthenticatedUser(user_id=user_id, email=fallback_email, role="student")

    return AuthenticatedUser(
        user_id=row["id"],
        email=row.get("email") or fallback_email,
        role=row.get("role") or "student",
        department_id=row.get("department_id"),
    )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> AuthenticatedUser:
    """Require a valid Supabase JWT and return the authenticated user's profile."""
    if not settings.is_supabase_configured:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Supabase auth is unconfigured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.",
        )

    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Missing Bearer token in Authorization header.",
        )

    token = credentials.credentials

    if settings.supabase_jwt_secret:
        payload = _decode_jwt_locally(token)
        user_id = payload.get("sub")
        email = payload.get("email")
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication token is missing subject (sub).",
            )
        return _load_profile_claims(str(user_id), email)

    # Fallback: ask Supabase Auth API to verify the token.
    try:
        client = get_supabase_admin()
        user_resp = client.auth.get_user(token)
        if not user_resp or not user_resp.user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired authentication token.",
            )
        return _load_profile_claims(str(user_resp.user.id), user_resp.user.email)
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning("Supabase token verification failed: %s", exc)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not verify authentication token.",
        ) from exc


def require_role(*allowed_roles: str):
    """FastAPI dependency factory that restricts a route to specific roles.

    Example:
        @router.get("/admin-only")
        async def route(user: AuthenticatedUser = Depends(require_role("faculty", "admin"))):
            ...
    """

    async def _checker(
        user: AuthenticatedUser = Depends(get_current_user),
    ) -> AuthenticatedUser:
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Required role: {', '.join(allowed_roles)}.",
            )
        return user

    return _checker
