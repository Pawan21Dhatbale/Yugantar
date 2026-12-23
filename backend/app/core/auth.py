from typing import Any
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from app.integrations.supabase_client import get_supabase_admin
from app.schemas.dashboard import UserProfile

bearer_scheme = HTTPBearer(auto_error=False)
FACULTY_ROLES = {"faculty", "hod", "admin"}


def is_missing_table_error(exc: Exception) -> bool:
    message = str(exc).lower()
    return (
        "pgrst205" in message
        or "42p01" in message
        or "does not exist" in message
        or "could not find the table" in message
    )


def is_permission_error(exc: Exception) -> bool:
    message = str(exc).lower()
    return "42501" in message or "permission denied" in message


def _get_client_or_503():
    try:
        return get_supabase_admin()
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


def _resolve_department_name(client: Any, department_id: str | None) -> str | None:
    if not department_id:
        return None
    try:
        res = (
            client.table("departments")
            .select("name")
            .eq("id", department_id)
            .limit(1)
            .execute()
        )
        rows = res.data or []
        return rows[0]["name"] if rows else None
    except Exception:
        return None


def _profile_from_auth_user(user: Any) -> UserProfile:
    meta = getattr(user, "user_metadata", None) or {}
    raw_role = str(meta.get("role", "student")).strip().lower()
    role = raw_role if raw_role in {"student", "faculty", "hod"} else "student"
    raw_grad = meta.get("graduation_year")
    grad_year = int(raw_grad) if str(raw_grad).isdigit() else None
    return UserProfile(
        id=user.id,
        email=getattr(user, "email", None),
        full_name=(meta.get("full_name") or "").strip() or None,
        role=role,  # type: ignore[arg-type]
        department_name=(meta.get("department_name") or "").strip() or None,
        roll_number=(meta.get("roll_number") or "").strip() or None,
        designation=(meta.get("designation") or "").strip() or None,
        graduation_year=grad_year,
    )


def load_user_profile(client: Any, user: Any) -> tuple[UserProfile, bool]:
    """Load profile from public.profiles; returns (profile, schema_ready)."""
    try:
        res = (
            client.table("profiles")
            .select("id, full_name, email, role, department_id, graduation_year, roll_number, designation")
            .eq("id", user.id)
            .limit(1)
            .execute()
        )
    except Exception as exc:
        if is_missing_table_error(exc) or is_permission_error(exc):
            return _profile_from_auth_user(user), False
        # Retry without newer columns in case only migration 1 was run
        try:
            res = (
                client.table("profiles")
                .select("id, full_name, email, role, department_id, graduation_year")
                .eq("id", user.id)
                .limit(1)
                .execute()
            )
        except Exception as inner_exc:
            if is_missing_table_error(inner_exc) or is_permission_error(inner_exc):
                return _profile_from_auth_user(user), False
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to load user profile from Supabase.",
            ) from inner_exc

    rows = res.data or []
    if not rows:
        fallback = _profile_from_auth_user(user)
        return fallback, True

    row = rows[0]
    dept_name = _resolve_department_name(client, row.get("department_id"))
    return (
        UserProfile(
            id=row["id"],
            email=row.get("email") or getattr(user, "email", None),
            full_name=row.get("full_name"),
            role=row.get("role") or "student",
            department_id=row.get("department_id"),
            department_name=dept_name,
            roll_number=row.get("roll_number"),
            designation=row.get("designation"),
            graduation_year=row.get("graduation_year"),
        ),
        True,
    )


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> tuple[UserProfile, bool, Any]:
    if not credentials or credentials.scheme.lower() != "bearer" or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please sign in.",
        )
    client = _get_client_or_503()
    try:
        user_resp = client.auth.get_user(credentials.credentials)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token. Please sign in again.",
        ) from exc

    user = getattr(user_resp, "user", None)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token. Please sign in again.",
        )

    profile, schema_ready = load_user_profile(client, user)
    return profile, schema_ready, user


def require_faculty_or_hod(
    auth_ctx: tuple[UserProfile, bool, Any] = Depends(get_current_user),
) -> tuple[UserProfile, bool, Any]:
    profile, _, _ = auth_ctx
    if profile.role not in FACULTY_ROLES:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="HOD or Faculty access is required for this endpoint.",
        )
    return auth_ctx
