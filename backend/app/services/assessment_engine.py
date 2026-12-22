"""Adaptive 5-question MCQ assessment engine with server-side answer keys.

Security guarantee:
`correct_index` is NEVER sent to the client when starting an assessment. It stays
strictly inside the backend store until the student submits answers.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.constants import cap_confidence
from app.integrations.gemini_client import generate_structured


class GeneratedMCQ(BaseModel):
    prompt: str
    options: list[str] = Field(min_length=4, max_length=4)
    correct_index: int = Field(ge=0, le=3)
    difficulty: int = Field(default=2, ge=1, le=5)
    explanation: str


class GeneratedMCQSet(BaseModel):
    questions: list[GeneratedMCQ] = Field(min_length=3, max_length=5)


# Curated local prototype question bank (works with zero API keys!)
_LOCAL_QUESTION_BANK: dict[str, list[dict[str, Any]]] = {
    "rest_apis": [
        {"prompt": "Which HTTP status code best represents a newly created resource after a POST request?", "options": ["200 OK", "201 Created", "204 No Content", "302 Found"], "correct_index": 1, "difficulty": 1, "explanation": "201 Created explicitly signals a new resource was created."},
        {"prompt": "Which HTTP method is defined as idempotent and typically replaces an entire resource?", "options": ["POST", "PUT", "CONNECT", "TRACE"], "correct_index": 1, "difficulty": 2, "explanation": "Repeating the same PUT leaves the server state identical."},
        {"prompt": "Why should API pagination use a cursor or limit/offset instead of returning all rows?", "options": ["To hide database errors", "To reduce latency, memory, and payload size", "Because JSON forbids arrays over 100 items", "To avoid HTTP headers"], "correct_index": 1, "difficulty": 2, "explanation": "Bounded responses protect server RAM and network performance."},
        {"prompt": "What is the proper HTTP status code when a request has valid JSON syntax but fails business validation?", "options": ["401 Unauthorized", "403 Forbidden", "422 Unprocessable Entity", "500 Internal Server Error"], "correct_index": 2, "difficulty": 3, "explanation": "422 signals semantic validation failure on otherwise well-formed input."},
        {"prompt": "Which header carries a Bearer JWT token for API authentication?", "options": ["X-Token-Id", "Authorization", "Accept-Auth", "Cache-Control"], "correct_index": 1, "difficulty": 1, "explanation": "Standard OAuth/JWT uses `Authorization: Bearer <token>`."},
    ],
    "docker": [
        {"prompt": "What is the main difference between a Docker image and a Docker container?", "options": ["They are identical", "An image is a read-only template; a container is a running instance", "A container builds an image on shutdown", "Images only work on Linux servers"], "correct_index": 1, "difficulty": 1, "explanation": "Multiple isolated containers can run from one immutable image."},
        {"prompt": "Why are multi-stage Dockerfile builds recommended for production?", "options": ["They keep compiler tools in the final image", "They drastically shrink final image size and attack surface", "They bypass container networking", "They remove the need for environment variables"], "correct_index": 1, "difficulty": 2, "explanation": "Copying only built artifacts keeps production images lean and secure."},
        {"prompt": "Which instruction defines the command run when a container starts unless overridden?", "options": ["RUN", "COPY", "CMD", "FROM"], "correct_index": 2, "difficulty": 2, "explanation": "RUN executes at build time; CMD sets default startup execution."},
        {"prompt": "Why should you copy `requirements.txt` and install deps BEFORE copying all source code?", "options": ["Docker requires alphabetical ordering", "To reuse Docker's build cache when only code changes", "It reduces container CPU usage", "Python fails otherwise"], "correct_index": 1, "difficulty": 3, "explanation": "Layer caching skips reinstalling packages when dependencies haven't changed."},
        {"prompt": "Where should secrets like API keys be passed to a container in production?", "options": ["Hardcoded in ENV inside Dockerfile", "Committed in git", "Injected at runtime via secret manager / env vars", "Inside README.md"], "correct_index": 2, "difficulty": 2, "explanation": "Secrets baked into image layers can be extracted from history."},
    ],
    "sql": [
        {"prompt": "Which SQL clause filters rows AFTER a GROUP BY aggregation?", "options": ["WHERE", "HAVING", "ORDER BY", "DISTINCT"], "correct_index": 1, "difficulty": 2, "explanation": "WHERE filters rows before grouping; HAVING filters aggregated groups."},
        {"prompt": "What does an INNER JOIN return?", "options": ["All rows from both tables", "Only rows matching the join condition in both tables", "All rows from the left table only", "Unmatched rows only"], "correct_index": 1, "difficulty": 1, "explanation": "INNER JOIN keeps strictly matched pairs."},
        {"prompt": "What is the primary trade-off of adding too many database indexes?", "options": ["Reads become slower", "Writes (INSERT/UPDATE/DELETE) slow down and storage grows", "Foreign keys stop working", "SQL syntax changes"], "correct_index": 1, "difficulty": 3, "explanation": "Every index must be maintained on writes."},
        {"prompt": "Which SQL feature prevents duplicate values across a column combination?", "options": ["DEFAULT", "UNIQUE constraint", "GROUP BY", "LIKE"], "correct_index": 1, "difficulty": 2, "explanation": "UNIQUE guarantees relational uniqueness at the DB level."},
        {"prompt": "Why should queries always use parameterized placeholders instead of string concatenation?", "options": ["Shorter code only", "To prevent SQL injection vulnerabilities", "To bypass indexes", "To allow NULL values"], "correct_index": 1, "difficulty": 2, "explanation": "Parameterized queries safely separate SQL code from user data."},
    ],
    "python": [
        {"prompt": "Which Python data structure gives average O(1) key lookup?", "options": ["list", "tuple", "dict", "str"], "correct_index": 2, "difficulty": 1, "explanation": "Dictionaries use hash tables for O(1) average lookup."},
        {"prompt": "What happens if you call a blocking synchronous HTTP call directly inside an `async def` FastAPI endpoint?", "options": ["FastAPI automatically speeds it up", "It blocks the event loop and stalls other concurrent requests", "It raises a SyntaxError", "It caches the response"], "correct_index": 1, "difficulty": 3, "explanation": "Use async clients (like httpx.AsyncClient) or `def` threadpool routes."},
        {"prompt": "What is the purpose of a Python virtual environment (`.venv`)?", "options": ["To encrypt Python source code", "To isolate project package versions from the system Python", "To double CPU speed", "To replace Git"], "correct_index": 1, "difficulty": 1, "explanation": "Virtual environments prevent dependency conflicts across projects."},
        {"prompt": "Which Pydantic feature protects your API from bad Gemini/LLM JSON output?", "options": ["Random sampling", "Strict runtime schema validation & typing", "HTML escaping", "File compression"], "correct_index": 1, "difficulty": 2, "explanation": "Pydantic validates field types, ranges, and required keys immediately."},
        {"prompt": "What does `pytest` fixture scope help avoid?", "options": ["Writing assertions", "Repeating setup/teardown code across tests", "Running tests locally", "Using git branches"], "correct_index": 1, "difficulty": 2, "explanation": "Fixtures cleanly share reusable test setup."},
    ],
    "fastapi": [
        {"prompt": "Which library powers request/response validation and OpenAPI schemas inside FastAPI?", "options": ["Flask-WTF", "Pydantic", "Matplotlib", "BeautifulSoup"], "correct_index": 1, "difficulty": 1, "explanation": "FastAPI relies on Pydantic models for validation and docs."},
        {"prompt": "What is the best place to put `Depends(require_role('faculty', 'admin'))`?", "options": ["Inside frontend CSS", "On protected FastAPI route handlers", "Inside README.md", "In browser localStorage"], "correct_index": 1, "difficulty": 2, "explanation": "Authorization must ALWAYS be enforced server-side."},
        {"prompt": "What HTTP status code should your API return when an optional external service (like Judge0) is missing its API key?", "options": ["200 OK with fake data", "404 Not Found", "503 Service Unavailable with an honest error message", "301 Moved Permanently"], "correct_index": 2, "difficulty": 2, "explanation": "503 communicates the dependency is temporarily unavailable/unconfigured."},
        {"prompt": "Why does FastAPI provide `BackgroundTasks`?", "options": ["To replace PostgreSQL", "To run light follow-up work after returning an API response", "To train large deep learning models", "To style React charts"], "correct_index": 1, "difficulty": 2, "explanation": "Ideal for small post-response tasks like recalibration or notifications."},
        {"prompt": "Which file automatically documents all FastAPI routes interactively?", "options": ["/docs (Swagger UI)", "/robots.txt", "/favicon.ico", "/env"], "correct_index": 0, "difficulty": 1, "explanation": "FastAPI auto-generates OpenAPI docs at `/docs`."},
    ],
    "cloud": [
        {"prompt": "Why is Render free tier (512 MB RAM) likely to crash if you install PyTorch `sentence-transformers`?", "options": ["Render forbids Python", "PyTorch + model weights exceed the available RAM (OOM crash)", "HTTP doesn't work with vectors", "Free tier disables JSON"], "correct_index": 1, "difficulty": 2, "explanation": "Using an embedding API (like Gemini Embeddings) keeps RAM tiny."},
        {"prompt": "Where should `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` be stored in deployment?", "options": ["Frontend Vite `.env`", "Public GitHub repo", "Backend environment variables only", "Inside browser cookies"], "correct_index": 2, "difficulty": 1, "explanation": "Any secret sent to the browser is exposed to every user."},
        {"prompt": "What is the purpose of a `/health` endpoint in cloud hosting?", "options": ["To delete old users", "To let orchestrators verify the service is alive and ready", "To upload PDFs", "To generate embeddings"], "correct_index": 1, "difficulty": 1, "explanation": "Load balancers and monitors probe `/health` continuously."},
        {"prompt": "What does CORS control?", "options": ["SQL indexing", "Which browser origins are allowed to call your backend API", "Python syntax formatting", "Docker image compression"], "correct_index": 1, "difficulty": 2, "explanation": "Restrict CORS origins to your known frontend domain(s)."},
        {"prompt": "What is the safest way to handle missing env configuration on startup?", "options": ["Crash silently", "Print all API keys to logs", "Fail fast or return explicit unconfigured status without leaking secrets", "Hardcode personal tokens"], "correct_index": 2, "difficulty": 2, "explanation": "Explicit config flags keep demos honest and secure."},
    ],
}


def _generic_questions_for_skill(skill_name: str) -> list[dict[str, Any]]:
    return [
        {"prompt": f"When claiming {skill_name} on an engineering resume, what provides the strongest proof?", "options": ["Listing it twice in the Skills section", "A working project, tests, or verified practical assessment", "A screenshot of a blog post", "Adding buzzwords in white text"], "correct_index": 1, "difficulty": 1, "explanation": "Working evidence and practical checks distinguish real ability from keyword stuffing."},
        {"prompt": f"Which approach helps you debug an issue while working with {skill_name}?", "options": ["Guess randomly and push to main", "Reproduce with a minimal example, inspect logs/errors, and verify with a test", "Ignore the error message", "Delete the repository"], "correct_index": 1, "difficulty": 2, "explanation": "Systematic reproduction and verification isolate root causes quickly."},
        {"prompt": f"What matters most when using {skill_name} in a team codebase?", "options": ["Zero documentation", "Clear interfaces, version control, and reproducible setup", "Hardcoding credentials", "Avoiding code reviews"], "correct_index": 1, "difficulty": 2, "explanation": "Maintainability and clear contracts help teams ship safely."},
        {"prompt": f"Why should automated checks cover core logic built with {skill_name}?", "options": ["To make files longer", "To catch regressions early before production", "To replace Git", "To skip understanding requirements"], "correct_index": 1, "difficulty": 2, "explanation": "Fast tests protect team changes from silent breakage."},
        {"prompt": f"Which trade-off best reflects senior-level judgment in {skill_name}?", "options": ["Always pick the newest hype tool", "Balance simplicity, reliability, security, and maintainability for the task", "Copy entire repos without reading", "Never measure performance"], "correct_index": 1, "difficulty": 3, "explanation": "Engineering decisions weigh real constraints rather than hype."},
    ]


async def start_mcq_assessment(
    store: Any,
    student_id: str,
    skill_id: str,
) -> dict[str, Any]:
    """Create a 5-question MCQ session and return questions WITHOUT answer keys."""
    skills_map = store.skills_by_id()
    skill = skills_map.get(skill_id)
    if not skill:
        raise ValueError(f"Skill '{skill_id}' not found.")
    skill_name = skill["canonical_name"]
    prof = store.get_student_profiles(student_id).get(skill_id, {})
    target_lvl = max(1, min(4, round(float(prof.get("proficiency_level", 2.0)))))

    mode = "curated_question_bank"
    raw_questions: list[dict[str, Any]] | None = None

    if settings.is_gemini_configured:
        try:
            prompt = (
                f"Generate exactly 5 technical multiple-choice questions to verify an engineering "
                f"student's real proficiency in '{skill_name}' around level {target_lvl}/5. "
                "Each question must have exactly 4 distinct options, one unambiguous correct_index (0-3), "
                "difficulty (1-4), and a concise 1-sentence explanation."
            )
            generated = await generate_structured(prompt, GeneratedMCQSet)
            raw_questions = [q.model_dump() for q in generated.questions]
            mode = "gemini_generated"
        except Exception:
            raw_questions = None

    if not raw_questions:
        raw_questions = _LOCAL_QUESTION_BANK.get(skill_id) or _generic_questions_for_skill(skill_name)

    assessment_id = f"mcq-{uuid.uuid4().hex[:8]}"
    now = datetime.now(UTC).isoformat()
    server_questions = []
    client_questions = []

    for idx, q in enumerate(raw_questions, start=1):
        qid = f"q{idx}"
        server_questions.append({"id": qid, **q})
        # SECURITY: intentionally omit `correct_index` and `explanation` from client payload!
        client_questions.append(
            {
                "id": qid,
                "prompt": q["prompt"],
                "options": q["options"],
                "difficulty": q.get("difficulty", 2),
            }
        )

    store.assessments[assessment_id] = {
        "id": assessment_id,
        "student_id": student_id,
        "skill_id": skill_id,
        "skill_name": skill_name,
        "assessment_type": "mcq",
        "status": "in_progress",
        "provider": mode,
        "started_at": now,
        "metadata": {"questions": server_questions},
    }

    return {
        "assessment_id": assessment_id,
        "skill_id": skill_id,
        "skill_name": skill_name,
        "mode": mode,
        "question_count": len(client_questions),
        "questions": client_questions,
    }


def complete_mcq_assessment(
    store: Any,
    assessment_id: str,
    answers: dict[str, int],
    role_id: str = "role-backend",
) -> dict[str, Any]:
    """Grade answers deterministically, update skill profile, and snapshot readiness."""
    assessment = store.assessments.get(assessment_id)
    if not assessment:
        raise ValueError(f"Assessment '{assessment_id}' not found.")

    server_questions = assessment["metadata"]["questions"]
    correct = 0
    breakdown: list[dict[str, Any]] = []

    for q in server_questions:
        qid = q["id"]
        chosen = answers.get(qid)
        is_correct = chosen == q["correct_index"]
        if is_correct:
            correct += 1
        breakdown.append(
            {
                "id": qid,
                "prompt": q["prompt"],
                "chosen_index": chosen,
                "correct_index": q["correct_index"],
                "is_correct": is_correct,
                "explanation": q["explanation"],
            }
        )

    total = len(server_questions) or 1
    score_pct = round((correct / total) * 100.0, 1)
    # Deterministic mapping from score -> observed proficiency (0.5 - 4.7)
    proficiency_observed = round(max(0.5, min(4.7, 0.5 + (correct / total) * 4.2)), 2)
    confidence_observed = cap_confidence("mcq", 0.62 + (correct / total) * 0.13)
    now = datetime.now(UTC).isoformat()

    assessment["status"] = "completed"
    assessment["completed_at"] = now

    store.assessment_results.append(
        {
            "id": f"res-{uuid.uuid4().hex[:8]}",
            "assessment_id": assessment_id,
            "student_id": assessment["student_id"],
            "skill_id": assessment["skill_id"],
            "assessment_type": "mcq",
            "proficiency_observed": proficiency_observed,
            "confidence": confidence_observed,
            "score": score_pct,
            "created_at": now,
        }
    )
    store.add_or_update_evidence(
        {
            "student_id": assessment["student_id"],
            "skill_id": assessment["skill_id"],
            "source_type": "assessment",
            "source_reference": assessment_id,
            "title": f"Verified MCQ: {assessment['skill_name']} ({correct}/{total})",
            "description": f"Scored {score_pct}% on adaptive MCQ verification ({assessment['provider']}).",
            "verification_status": "verified",
            "claimed_level": proficiency_observed,
            "confidence": confidence_observed,
            "metadata": {"score_pct": score_pct, "correct": correct, "total": total},
            "created_at": now,
            "verified_at": now,
        }
    )

    updated_profile = store.recalibrate_skill(assessment["student_id"], assessment["skill_id"])
    snapshot = store.record_snapshot(assessment["student_id"], role_id, f"mcq_{assessment['skill_id']}")

    return {
        "assessment_id": assessment_id,
        "skill_id": assessment["skill_id"],
        "skill_name": assessment["skill_name"],
        "correct": correct,
        "total": total,
        "score_pct": score_pct,
        "proficiency_observed": proficiency_observed,
        "confidence_observed": confidence_observed,
        "updated_profile": updated_profile,
        "new_snapshot": snapshot,
        "breakdown": breakdown,
    }
