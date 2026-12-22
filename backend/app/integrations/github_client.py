"""Backend-only GitHub REST API client (public repo & language signal reader)."""

from __future__ import annotations

import logging
from typing import Any

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)
GITHUB_API_BASE = "https://api.github.com"


class GitHubAPIError(RuntimeError):
    """Raised when GitHub API returns an error or rate limit."""


class GitHubUserNotFoundError(GitHubAPIError):
    """Raised when the requested GitHub username does not exist."""


def _headers() -> dict[str, str]:
    headers = {
        "Accept": "application/vnd.github+json",
        "User-Agent": "DnyanSetu-Prototype/1.0",
    }
    if settings.github_token:
        headers["Authorization"] = f"Bearer {settings.github_token}"
    return headers


async def fetch_user_profile_and_repos(username: str, *, max_repos: int = 20) -> dict[str, Any]:
    """Fetch public profile, non-fork repos, languages, and root manifest filenames."""
    clean_username = username.strip().lstrip("@")
    if not clean_username:
        raise GitHubAPIError("GitHub username cannot be empty.")

    async with httpx.AsyncClient(timeout=10.0, headers=_headers()) as client:
        user_resp = await client.get(f"{GITHUB_API_BASE}/users/{clean_username}")
        if user_resp.status_code == 404:
            raise GitHubUserNotFoundError(f"GitHub user '{clean_username}' was not found.")
        if user_resp.status_code == 403:
            raise GitHubAPIError("GitHub API rate limit reached. Add GITHUB_TOKEN in backend/.env.")
        if user_resp.status_code != 200:
            raise GitHubAPIError(f"GitHub API error ({user_resp.status_code}).")
        profile = user_resp.json()

        repos_resp = await client.get(
            f"{GITHUB_API_BASE}/users/{clean_username}/repos",
            params={"per_page": max_repos, "sort": "pushed", "type": "owner"},
        )
        repos_raw = repos_resp.json() if repos_resp.status_code == 200 else []
        repos: list[dict[str, Any]] = []
        for repo in repos_raw:
            if repo.get("fork"):
                continue
            repo_name = repo.get("name", "")
            languages: dict[str, int] = {}
            lang_url = repo.get("languages_url")
            if lang_url and len(repos) < 10:
                try:
                    lr = await client.get(lang_url)
                    if lr.status_code == 200:
                        languages = lr.json()
                except Exception as exc:
                    logger.debug("Language fetch failed for %s: %s", repo_name, exc)

            root_files: list[str] = []
            if len(repos) < 8:
                try:
                    cr = await client.get(f"{GITHUB_API_BASE}/repos/{clean_username}/{repo_name}/contents")
                    if cr.status_code == 200 and isinstance(cr.json(), list):
                        root_files = [item.get("name", "") for item in cr.json() if isinstance(item, dict)]
                except Exception as exc:
                    logger.debug("Contents fetch failed for %s: %s", repo_name, exc)

            repos.append(
                {
                    "name": repo_name,
                    "html_url": repo.get("html_url"),
                    "description": repo.get("description") or "",
                    "topics": repo.get("topics") or [],
                    "stargazers_count": repo.get("stargazers_count", 0),
                    "pushed_at": repo.get("pushed_at"),
                    "languages": languages,
                    "root_files": root_files,
                }
            )

    return {"profile": profile, "repos": repos}
