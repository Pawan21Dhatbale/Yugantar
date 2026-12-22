"""GitHub evidence verifier mapping real repo signals to canonical skills."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from app.core.constants import SOURCE_CONFIDENCE_CAPS, cap_confidence
from app.integrations.github_client import (
    GitHubAPIError,
    fetch_user_profile_and_repos,
)

LANGUAGE_TO_SKILL: dict[str, str] = {
    "python": "python",
    "javascript": "javascript",
    "typescript": "typescript",
    "java": "java",
    "html": "html_css",
    "css": "html_css",
    "scss": "html_css",
    "shell": "linux",
    "dockerfile": "docker",
    "sql": "sql",
    "plpgsql": "postgresql",
}

FILE_TO_SKILLS: dict[str, list[str]] = {
    "dockerfile": ["docker"],
    "docker-compose.yml": ["docker"],
    "docker-compose.yaml": ["docker"],
    "requirements.txt": ["python"],
    "pyproject.toml": ["python"],
    "package.json": ["javascript", "nodejs"],
    "tsconfig.json": ["typescript"],
    "tailwind.config.js": ["tailwind"],
    "tailwind.config.ts": ["tailwind"],
    "pytest.ini": ["testing"],
    ".github": ["cicd", "git"],
}

KEYWORD_TO_SKILLS: dict[str, str] = {
    "fastapi": "fastapi",
    "react": "react",
    "postgres": "postgresql",
    "postgresql": "postgresql",
    "supabase": "postgresql",
    "docker": "docker",
    "kubernetes": "kubernetes",
    "rest api": "rest_apis",
    "rest-api": "rest_apis",
    "pytest": "testing",
    "jwt": "auth_security",
    "oauth": "auth_security",
    "pandas": "pandas_numpy",
    "numpy": "pandas_numpy",
    "scikit": "ml_fundamentals",
    "machine-learning": "ml_fundamentals",
    "machine learning": "ml_fundamentals",
    "llm": "nlp_llm",
    "rag": "nlp_llm",
    "gemini": "nlp_llm",
    "redis": "redis",
    "tailwind": "tailwind",
    "ci/cd": "cicd",
    "github-actions": "cicd",
    "aws": "cloud",
    "render": "cloud",
    "vercel": "cloud",
}


def extract_github_skill_signals(repos: list[dict[str, Any]], *, username: str) -> list[dict[str, Any]]:
    """Aggregate repos into canonical skill evidence items (strictly capped <= 0.65)."""
    by_skill: dict[str, dict[str, Any]] = {}

    for repo in repos:
        repo_name = repo.get("name", "repo")
        repo_url = repo.get("html_url") or f"https://github.com/{username}/{repo_name}"
        text_blob = " ".join([repo_name, repo.get("description") or "", " ".join(repo.get("topics") or [])]).lower()
        root_files = [f.lower() for f in (repo.get("root_files") or [])]
        languages = repo.get("languages") or {}
        total_bytes = sum(languages.values()) or 1
        has_readme = any(f.startswith("readme") for f in root_files)

        detected: dict[str, list[str]] = {}
        for lang, bcount in languages.items():
            sid = LANGUAGE_TO_SKILL.get(lang.lower())
            if sid:
                pct = round((bcount / total_bytes) * 100)
                detected.setdefault(sid, []).append(f"{lang} ({pct}% code)")
        for fname in root_files:
            for sid in FILE_TO_SKILLS.get(fname, []):
                detected.setdefault(sid, []).append(f"manifest: {fname}")
        for kw, sid in KEYWORD_TO_SKILLS.items():
            if kw in text_blob:
                detected.setdefault(sid, []).append(f"topic/desc: {kw}")

        for sid, reasons in detected.items():
            entry = by_skill.setdefault(
                sid,
                {"skill_id": sid, "repos": set(), "reasons": set(), "has_readme": False, "repo_urls": []},
            )
            entry["repos"].add(repo_name)
            entry["reasons"].update(reasons)
            entry["has_readme"] = entry["has_readme"] or has_readme
            if repo_url not in entry["repo_urls"]:
                entry["repo_urls"].append(repo_url)

    now = datetime.now(UTC).isoformat()
    evidence: list[dict[str, Any]] = []
    for sid, info in sorted(by_skill.items()):
        repo_count = len(info["repos"])
        reason_count = len(info["reasons"])
        # Honest bounded heuristics: GitHub alone maxes out at 0.65 (not 1.0!)
        raw_conf = 0.42 + min(0.14, repo_count * 0.05) + min(0.06, reason_count * 0.02) + (0.03 if info["has_readme"] else 0.0)
        claimed_lvl = min(4.2, round(2.2 + repo_count * 0.45 + (0.25 if info["has_readme"] else 0.0), 2))
        reasons_text = ", ".join(sorted(info["reasons"])[:4])
        evidence.append(
            {
                "skill_id": sid,
                "source_type": "github",
                "source_reference": info["repo_urls"][0],
                "title": f"GitHub evidence across {repo_count} repo(s): {reasons_text}",
                "description": f"Verified public code signals for @{username}: {reasons_text}.",
                "verification_status": "partially_verified",
                "claimed_level": claimed_lvl,
                "confidence": cap_confidence("github", raw_conf),
                "metadata": {
                    "github_username": username,
                    "repo_count": repo_count,
                    "repos": sorted(info["repos"])[:5],
                    "signals": sorted(info["reasons"])[:8],
                    "confidence_cap": SOURCE_CONFIDENCE_CAPS["github"],
                },
                "created_at": now,
                "verified_at": now,
            }
        )
    return evidence


async def sync_github_evidence(
    username: str,
    *,
    allow_demo_fallback: bool = False,
) -> dict[str, Any]:
    """Fetch real GitHub data, or optionally run a clearly labeled demo sample if offline."""
    try:
        data = await fetch_user_profile_and_repos(username)
        repos = data["repos"]
        evidence = extract_github_skill_signals(repos, username=username)
        return {
            "mode": "live_github",
            "username": username,
            "repos_analyzed": len(repos),
            "evidence_items": evidence,
            "message": f"Analyzed {len(repos)} public non-fork repo(s) for @{username}.",
        }
    except GitHubAPIError as exc:
        if not allow_demo_fallback:
            raise
        # Clearly labeled simulated fallback when offline/rate-limited during local demo
        sample_repos = [
            {
                "name": "dnyansetu-api-demo",
                "html_url": f"https://github.com/{username}/dnyansetu-api-demo",
                "description": "FastAPI REST API backend with PostgreSQL, JWT auth, Docker, pytest, and CI/CD.",
                "topics": ["fastapi", "postgresql", "docker", "pytest"],
                "languages": {"Python": 48000, "Dockerfile": 1800, "SQL": 6400},
                "root_files": ["README.md", "requirements.txt", "Dockerfile", "pytest.ini", ".github"],
            },
            {
                "name": "react-dashboard-demo",
                "html_url": f"https://github.com/{username}/react-dashboard-demo",
                "description": "React TypeScript Tailwind dashboard consuming REST APIs.",
                "topics": ["react", "typescript", "tailwind"],
                "languages": {"TypeScript": 32000, "CSS": 4200, "HTML": 1600},
                "root_files": ["README.md", "package.json", "tsconfig.json", "tailwind.config.ts"],
            },
        ]
        evidence = extract_github_skill_signals(sample_repos, username=username)
        return {
            "mode": "simulated_offline_demo",
            "username": username,
            "repos_analyzed": len(sample_repos),
            "evidence_items": evidence,
            "message": f"Live GitHub unavailable ({exc}). Using clearly labeled simulated repo signals.",
        }
