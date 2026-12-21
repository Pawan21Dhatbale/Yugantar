"""Backend-only Supabase client helpers.

IMPORTANT: The service-role key bypasses Row Level Security (RLS) and must NEVER
leave the backend. Use it only after FastAPI has authenticated/authorized the user.
"""

from functools import lru_cache

from supabase import Client, create_client

from app.core.config import settings


class SupabaseNotConfiguredError(RuntimeError):
    """Raised when required Supabase credentials are missing."""


def is_supabase_configured() -> bool:
    """Return True when the backend can talk to Supabase with service-role creds."""
    return settings.is_supabase_configured


@lru_cache(maxsize=1)
def get_supabase_admin() -> Client:
    """Return cached server-only service-role Supabase client."""
    if not settings.is_supabase_configured:
        raise SupabaseNotConfiguredError(
            "Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env."
        )
    return create_client(settings.supabase_url, settings.supabase_service_role_key)


@lru_cache(maxsize=1)
def get_supabase_anon() -> Client:
    """Return cached anon Supabase client for public read-only operations."""
    if not settings.supabase_url or not settings.supabase_anon_key:
        raise SupabaseNotConfiguredError(
            "Supabase anon credentials are not configured. Set SUPABASE_URL and SUPABASE_ANON_KEY."
        )
    return create_client(settings.supabase_url, settings.supabase_anon_key)


def clear_supabase_client_cache() -> None:
    """Clear cached Supabase clients (useful in tests)."""
    get_supabase_admin.cache_clear()
    get_supabase_anon.cache_clear()
