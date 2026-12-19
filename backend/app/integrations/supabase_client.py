from functools import lru_cache
from supabase import create_client, Client
from app.core.config import settings

@lru_cache
def get_supabase_admin() -> Client:
    """Server-only service-role client; never expose its key in frontend."""
    if not settings.supabase_url or not settings.supabase_service_role_key:
        raise RuntimeError("Supabase server credentials are not configured.")
    return create_client(settings.supabase_url, settings.supabase_service_role_key)
