"""Thread-safe in-memory local store for DnyanSetu (NO fake student data).

What IS pre-loaded:
- Only the neutral reference catalog (starter engineering skill names, how skills
  connect to each other, 3 common job roles, free learning links, and a reference
  Computer Engineering syllabus).
What starts 100% EMPTY:
- Students, skills you enter, proof items, test results, readiness history, and
  custom student records. Student analytics comes ONLY from what logged-in users enter.
"""

from __future__ import annotations

import copy
import re
import threading
import uuid
from datetime import UTC, datetime
from typing import Any

DEFAULT_DEPT_ID = "dept-main"
DEFAULT_DEPT_NAME = "My College Department"
DEMO_USER_ID = "student-default"  # kept as fallback constant for tests/default header


def _now_iso() -> str:
    return datetime.now(UTC).isoformat()


def _department_id(department: str | None) -> str:
    clean = (department or "").strip().lower()
    if not clean or clean in {DEFAULT_DEPT_ID, DEFAULT_DEPT_NAME.lower()}:
        return DEFAULT_DEPT_ID
    slug = re.sub(r"[^a-z0-9]+", "-", clean).strip("-")
    if not slug:
        return DEFAULT_DEPT_ID
    return slug if slug.startswith("dept-") else f"dept-{slug}"


def _skill(
    sid: str,
    name: str,
    category: str,
    aliases: list[str],
    ontology_source: str,
    ontology_ref: str,
    description: str,
) -> dict[str, Any]:
    return {
        "id": sid,
        "canonical_name": name,
        "normalized_name": name.lower().strip(),
        "category": category,
        "aliases": aliases,
        "ontology_source": ontology_source,
        "ontology_reference": ontology_ref,
        "description": description,
    }


def _build_seed_skills() -> list[dict[str, Any]]:
    return [
        _skill("python", "Python", "programming", ["py", "python3", "python 3"], "ESCO", "esco:python", "Popular language for backend, scripts, and AI."),
        _skill("javascript", "JavaScript", "programming", ["js", "es6", "vanilla js"], "ESCO", "esco:javascript", "Main language for interactive websites."),
        _skill("typescript", "TypeScript", "programming", ["ts"], "SFIA", "PROG", "JavaScript with safety checks for bigger apps."),
        _skill("java", "Java", "programming", ["core java", "java 17", "jdk"], "ESCO", "esco:java", "Common language for big company backends."),
        _skill("dsa", "Data Structures & Algorithms", "core_cs", ["dsa", "algorithms", "data structures", "leetcode"], "O*NET", "15-1252", "Problem solving, arrays, trees, graphs, speed."),
        _skill("git", "Git & Version Control", "tooling", ["git", "github", "gitlab", "version control"], "ESCO", "esco:git", "Saving code history and working in teams."),
        _skill("linux", "Linux & CLI", "systems", ["linux", "bash", "shell", "command line", "ubuntu"], "SFIA", "SYSN", "Using terminal commands and Linux basics."),
        _skill("os", "Operating Systems", "core_cs", ["os", "threads", "concurrency", "virtual memory"], "O*NET", "15-1252", "How computers manage programs and memory."),
        _skill("networking", "Computer Networks", "core_cs", ["cn", "http", "tcp/ip", "dns", "networking"], "O*NET", "15-1244", "How websites and servers talk over the internet."),
        _skill("sql", "SQL", "database", ["mysql", "sqlite", "structured query language", "rdbms"], "ESCO", "esco:sql", "Reading and saving data in tables."),
        _skill("postgresql", "PostgreSQL", "database", ["postgres", "psql", "supabase db"], "ESCO", "esco:postgresql", "Popular database used in real apps."),
        _skill("db_design", "Database Design", "database", ["normalization", "er modeling", "schema design", "acid"], "SFIA", "DBDS", "Planning clean tables and links."),
        _skill("redis", "Redis & Caching", "database", ["redis", "caching", "in-memory cache"], "SFIA", "DBDS", "Keeping frequent data fast to load."),
        _skill("rest_apis", "REST APIs", "backend", ["rest", "restful api", "web apis", "api design"], "SFIA", "PROG", "Letting apps and servers share data safely."),
        _skill("fastapi", "FastAPI", "backend", ["fast api", "pydantic api"], "SFIA", "PROG", "Simple, fast Python tool for building APIs."),
        _skill("auth_security", "Auth & Web Security", "security", ["jwt", "oauth", "oauth2", "rbac", "owasp", "cybersecurity"], "SFIA", "SCTY", "Logins, permissions, and keeping data safe."),
        _skill("testing", "Automated Testing", "quality", ["pytest", "unit testing", "jest", "integration tests", "tdd"], "SFIA", "TEST", "Writing checks so code does not break."),
        _skill("system_design", "System Design", "architecture", ["hld", "scalability", "microservices", "load balancing", "distributed systems"], "SFIA", "ARCH", "Planning apps that handle lots of users."),
        _skill("html_css", "HTML & CSS", "frontend", ["html", "html5", "css", "css3", "flexbox", "grid"], "ESCO", "esco:html", "Building web page layout and styling."),
        _skill("react", "React", "frontend", ["reactjs", "react.js", "hooks", "vite"], "SFIA", "PROG", "Popular tool for building modern web apps."),
        _skill("tailwind", "Tailwind CSS", "frontend", ["tailwind", "tailwindcss", "utility css"], "SFIA", "PROG", "Quick styling helpers for clean designs."),
        _skill("nodejs", "Node.js", "backend", ["node", "node.js", "express", "expressjs"], "ESCO", "esco:nodejs", "Running JavaScript on the server."),
        _skill("state_mgmt", "State & Data Fetching", "frontend", ["redux", "tanstack query", "react query", "context api"], "SFIA", "PROG", "Managing live data cleanly inside a web app."),
        _skill("docker", "Docker & Containers", "devops", ["docker", "containers", "dockerfile", "docker compose"], "SFIA", "SYSP", "Packaging apps so they run anywhere."),
        _skill("cicd", "CI/CD Pipelines", "devops", ["ci/cd", "github actions", "jenkins", "continuous integration"], "SFIA", "RELM", "Auto-testing and auto-updating live apps."),
        _skill("cloud", "Cloud Deployment", "devops", ["aws", "gcp", "azure", "cloud", "render", "vercel"], "SFIA", "ITSP", "Putting your app online for real users."),
        _skill("kubernetes", "Kubernetes", "devops", ["k8s", "helm", "container orchestration"], "SFIA", "SYSP", "Running many app copies automatically."),
        _skill("statistics", "Probability & Statistics", "data_ml", ["stats", "probability", "hypothesis testing", "bayesian"], "O*NET", "15-2041", "Reading numbers, averages, and test results."),
        _skill("pandas_numpy", "Pandas & NumPy", "data_ml", ["pandas", "numpy", "data wrangling", "eda"], "ESCO", "esco:pandas", "Cleaning and working with data tables in Python."),
        _skill("ml_fundamentals", "Machine Learning", "data_ml", ["ml", "scikit-learn", "sklearn", "supervised learning", "regression"], "SFIA", "DATM", "Training programs to spot patterns in data."),
        _skill("nlp_llm", "NLP & LLM Engineering", "data_ml", ["nlp", "llm", "rag", "embeddings", "gemini", "transformers", "genai"], "SFIA", "MLNG", "Working with AI text models and chat tools."),
        _skill("communication", "Technical Communication", "soft_skill", ["communication", "documentation", "presentation", "teamwork"], "ESCO", "esco:communication", "Explaining your ideas clearly in teams and interviews."),
    ]


def _build_seed_relationships() -> list[dict[str, Any]]:
    edges = [
        ("python", "fastapi", "PREREQUISITE_OF", 1.0),
        ("python", "testing", "PREREQUISITE_OF", 0.8),
        ("networking", "rest_apis", "PREREQUISITE_OF", 1.0),
        ("rest_apis", "fastapi", "PREREQUISITE_OF", 0.9),
        ("sql", "postgresql", "PREREQUISITE_OF", 1.0),
        ("sql", "db_design", "PREREQUISITE_OF", 0.9),
        ("postgresql", "fastapi", "RELATED_TO", 0.7),
        ("rest_apis", "auth_security", "PREREQUISITE_OF", 0.9),
        ("dsa", "system_design", "PREREQUISITE_OF", 0.8),
        ("db_design", "system_design", "PREREQUISITE_OF", 0.8),
        ("redis", "system_design", "RELATED_TO", 0.7),
        ("fastapi", "docker", "PREREQUISITE_OF", 0.7),
        ("linux", "docker", "PREREQUISITE_OF", 1.0),
        ("git", "cicd", "PREREQUISITE_OF", 0.9),
        ("testing", "cicd", "PREREQUISITE_OF", 0.9),
        ("docker", "cicd", "PREREQUISITE_OF", 0.7),
        ("docker", "cloud", "PREREQUISITE_OF", 1.0),
        ("cicd", "cloud", "PREREQUISITE_OF", 0.8),
        ("cloud", "kubernetes", "PREREQUISITE_OF", 1.0),
        ("docker", "kubernetes", "PREREQUISITE_OF", 1.0),
        ("os", "linux", "PREREQUISITE_OF", 0.7),
        ("html_css", "javascript", "PREREQUISITE_OF", 0.8),
        ("html_css", "tailwind", "PREREQUISITE_OF", 0.9),
        ("javascript", "typescript", "PREREQUISITE_OF", 1.0),
        ("javascript", "react", "PREREQUISITE_OF", 1.0),
        ("typescript", "react", "RELATED_TO", 0.8),
        ("react", "state_mgmt", "PREREQUISITE_OF", 0.9),
        ("javascript", "nodejs", "PREREQUISITE_OF", 1.0),
        ("rest_apis", "react", "RELATED_TO", 0.8),
        ("rest_apis", "nodejs", "PREREQUISITE_OF", 0.8),
        ("python", "pandas_numpy", "PREREQUISITE_OF", 1.0),
        ("statistics", "ml_fundamentals", "PREREQUISITE_OF", 1.0),
        ("pandas_numpy", "ml_fundamentals", "PREREQUISITE_OF", 1.0),
        ("ml_fundamentals", "nlp_llm", "PREREQUISITE_OF", 0.9),
        ("python", "nlp_llm", "PREREQUISITE_OF", 0.9),
        ("sql", "pandas_numpy", "RELATED_TO", 0.7),
    ]
    return [
        {
            "id": f"rel-{i}",
            "source_skill_id": src,
            "target_skill_id": dst,
            "relationship_type": rtype,
            "weight": w,
        }
        for i, (src, dst, rtype, w) in enumerate(edges, start=1)
    ]


def _build_seed_roles() -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    roles = [
        {
            "id": "role-backend",
            "title": "Backend Developer",
            "normalized_title": "backend developer",
            "department_id": DEFAULT_DEPT_ID,
            "description": "Builds servers, APIs, databases, tests, and puts apps online.",
            "source_name": "Standard Reference (roadmap.sh / SFIA)",
            "source_url": "https://roadmap.sh/backend",
        },
        {
            "id": "role-fullstack",
            "title": "Full-Stack Developer",
            "normalized_title": "full-stack developer",
            "department_id": DEFAULT_DEPT_ID,
            "description": "Builds both the website screens and the backend server.",
            "source_name": "Standard Reference (roadmap.sh / SFIA)",
            "source_url": "https://roadmap.sh/full-stack",
        },
        {
            "id": "role-ml-data",
            "title": "ML / Data Engineer",
            "normalized_title": "ml / data engineer",
            "department_id": DEFAULT_DEPT_ID,
            "description": "Cleans data, trains AI models, and connects them to real apps.",
            "source_name": "Standard Reference (roadmap.sh / SFIA)",
            "source_url": "https://roadmap.sh/ai-data-scientist",
        },
    ]

    reqs_spec = {
        "role-backend": [
            ("python", 4.5, 2.0, "must_have", "Strong Python for backend work."),
            ("sql", 4.0, 2.0, "must_have", "Write clear SQL queries and joins."),
            ("postgresql", 3.5, 1.5, "must_have", "Work with PostgreSQL databases."),
            ("rest_apis", 4.0, 2.0, "must_have", "Build clean REST APIs."),
            ("fastapi", 3.5, 1.5, "good_to_have", "Build validated Python APIs."),
            ("auth_security", 3.5, 1.6, "must_have", "Handle logins and permissions safely."),
            ("git", 4.0, 1.2, "must_have", "Use Git branches and pull requests."),
            ("dsa", 3.5, 1.5, "must_have", "Solve coding problems efficiently."),
            ("testing", 3.5, 1.4, "good_to_have", "Write simple automated tests."),
            ("docker", 3.0, 1.4, "must_have", "Package apps in Docker containers."),
            ("cicd", 2.5, 1.1, "good_to_have", "Set up basic auto-checks on GitHub."),
            ("cloud", 3.0, 1.5, "must_have", "Deploy apps online to the cloud."),
            ("linux", 3.0, 1.0, "good_to_have", "Comfortable with basic terminal commands."),
            ("system_design", 3.0, 1.2, "nice_to_have", "Basics of scaling and caching."),
        ],
        "role-fullstack": [
            ("html_css", 4.0, 1.5, "must_have", "Clean page layout and mobile styling."),
            ("javascript", 4.5, 2.0, "must_have", "Good command of JavaScript."),
            ("typescript", 3.5, 1.6, "must_have", "Typed code to prevent bugs."),
            ("react", 4.5, 2.0, "must_have", "Build interactive screens with React."),
            ("tailwind", 3.5, 1.1, "good_to_have", "Fast, consistent styling."),
            ("state_mgmt", 3.0, 1.2, "good_to_have", "Handle loading, errors, and live data."),
            ("rest_apis", 4.0, 1.8, "must_have", "Connect screens to backend APIs."),
            ("nodejs", 3.5, 1.5, "good_to_have", "Build server routes in Node.js."),
            ("sql", 3.5, 1.6, "must_have", "Save and read data in tables."),
            ("auth_security", 3.0, 1.4, "must_have", "Safe logins and role checks."),
            ("git", 4.0, 1.2, "must_have", "Collaborate cleanly using Git."),
            ("testing", 3.0, 1.2, "good_to_have", "Basic automated checks."),
            ("docker", 2.5, 1.0, "nice_to_have", "Run apps cleanly in containers."),
            ("cloud", 3.0, 1.3, "good_to_have", "Deploy frontend and backend online."),
        ],
        "role-ml-data": [
            ("python", 4.5, 2.0, "must_have", "Fluent Python for data and AI."),
            ("sql", 4.0, 1.8, "must_have", "Query and group datasets in SQL."),
            ("statistics", 4.0, 1.9, "must_have", "Probability, averages, and evaluation."),
            ("pandas_numpy", 4.5, 2.0, "must_have", "Clean and explore tables in Python."),
            ("ml_fundamentals", 4.0, 2.0, "must_have", "Train and test machine learning models."),
            ("nlp_llm", 3.5, 1.8, "must_have", "Use embeddings and AI text tools safely."),
            ("dsa", 3.5, 1.4, "must_have", "Write efficient data logic."),
            ("git", 3.5, 1.1, "must_have", "Track notebooks and code changes."),
            ("fastapi", 3.0, 1.3, "good_to_have", "Share models through an API."),
            ("docker", 3.0, 1.3, "good_to_have", "Keep environments reproducible."),
            ("cloud", 3.0, 1.2, "good_to_have", "Host models online."),
            ("testing", 3.0, 1.1, "good_to_have", "Check data quality and model outputs."),
            ("communication", 3.5, 1.3, "good_to_have", "Explain results in simple terms."),
        ],
    }

    requirements: list[dict[str, Any]] = []
    idx = 1
    for role_id, rows in reqs_spec.items():
        for skill_id, req_lvl, weight, rtype, excerpt in rows:
            requirements.append(
                {
                    "id": f"req-{idx}",
                    "job_role_id": role_id,
                    "skill_id": skill_id,
                    "required_level": req_lvl,
                    "importance_weight": weight,
                    "requirement_type": rtype,
                    "source_excerpt": excerpt,
                }
            )
            idx += 1

    return roles, requirements


def _build_seed_resources() -> list[dict[str, Any]]:
    return [
        {
            "id": "res-fastapi-docker-cloud",
            "title": "Build & Put Online a Python API with Docker",
            "resource_type": "project",
            "provider": "FastAPI Official Docs",
            "url": "https://fastapi.tiangolo.com/deployment/docker/",
            "difficulty": "intermediate",
            "estimated_hours": 14,
            "description": "Learn FastAPI, Docker, logins, auto-checks, and putting your app online in one project.",
            "skills": [("fastapi", 1.5), ("docker", 1.6), ("cloud", 1.5), ("auth_security", 1.2), ("cicd", 1.0)],
        },
        {
            "id": "res-sql-postgres-mastery",
            "title": "PostgreSQL Tables, Joins & Speed Basics",
            "resource_type": "course",
            "provider": "PostgreSQL Tutorial",
            "url": "https://www.postgresql.org/docs/current/tutorial.html",
            "difficulty": "beginner",
            "estimated_hours": 8,
            "description": "Practice creating clean tables, linking them, and writing faster queries.",
            "skills": [("sql", 1.4), ("postgresql", 1.6), ("db_design", 1.3)],
        },
        {
            "id": "res-rest-auth",
            "title": "Simple API Safety & Login Guide",
            "resource_type": "article",
            "provider": "OWASP",
            "url": "https://owasp.org/API-Security/",
            "difficulty": "intermediate",
            "estimated_hours": 6,
            "description": "Learn how to protect logins, check user input, and block abuse.",
            "skills": [("auth_security", 1.5), ("rest_apis", 1.0), ("testing", 0.8)],
        },
        {
            "id": "res-pytest-cicd",
            "title": "Starter Auto-Tests & GitHub Actions",
            "resource_type": "project",
            "provider": "GitHub Docs",
            "url": "https://docs.github.com/en/actions",
            "difficulty": "beginner",
            "estimated_hours": 5,
            "description": "Run automatic checks on your code every time you push to GitHub.",
            "skills": [("testing", 1.5), ("cicd", 1.5), ("git", 0.9)],
        },
        {
            "id": "res-linux-docker",
            "title": "Terminal Basics & Docker Getting Started",
            "resource_type": "video",
            "provider": "Docker Official Docs",
            "url": "https://docs.docker.com/get-started/",
            "difficulty": "beginner",
            "estimated_hours": 6,
            "description": "Easy walkthrough from basic commands to your first container.",
            "skills": [("linux", 1.3), ("docker", 1.5)],
        },
        {
            "id": "res-react-ts-fullstack",
            "title": "Build a Simple React + TypeScript Web App",
            "resource_type": "project",
            "provider": "React Official Docs",
            "url": "https://react.dev/learn",
            "difficulty": "intermediate",
            "estimated_hours": 16,
            "description": "Build responsive screens that talk to a real backend API.",
            "skills": [("react", 1.5), ("typescript", 1.4), ("tailwind", 1.2), ("state_mgmt", 1.3), ("rest_apis", 0.9)],
        },
        {
            "id": "res-ml-pipeline",
            "title": "Simple Machine Learning + API Project",
            "resource_type": "project",
            "provider": "Scikit-Learn Docs",
            "url": "https://scikit-learn.org/stable/user_guide.html",
            "difficulty": "intermediate",
            "estimated_hours": 12,
            "description": "Clean data with Pandas, train a model, and serve predictions through an API.",
            "skills": [("pandas_numpy", 1.4), ("statistics", 1.2), ("ml_fundamentals", 1.6), ("fastapi", 1.0)],
        },
        {
            "id": "res-rag-llm",
            "title": "Structured AI Extraction with Gemini",
            "resource_type": "course",
            "provider": "Google Gemini Docs",
            "url": "https://ai.google.dev/gemini-api/docs",
            "difficulty": "intermediate",
            "estimated_hours": 9,
            "description": "Read messy text safely with AI and check results with Pydantic.",
            "skills": [("nlp_llm", 1.7), ("python", 0.8), ("testing", 0.8)],
        },
        {
            "id": "res-dsa-system",
            "title": "Problem Solving to System Design Primer",
            "resource_type": "book",
            "provider": "System Design Primer",
            "url": "https://github.com/donnemartin/system-design-primer",
            "difficulty": "intermediate",
            "estimated_hours": 15,
            "description": "Step-by-step guide to scaling apps, caching, and handling traffic.",
            "skills": [("dsa", 1.3), ("system_design", 1.6), ("redis", 1.0)],
        },
        {
            "id": "res-networking-http",
            "title": "How HTTP & Web Requests Work",
            "resource_type": "article",
            "provider": "MDN Web Docs",
            "url": "https://developer.mozilla.org/en-US/docs/Web/HTTP",
            "difficulty": "beginner",
            "estimated_hours": 4,
            "description": "Simple explanation of URLs, status codes, headers, and security.",
            "skills": [("networking", 1.5), ("rest_apis", 0.8)],
        },
        {
            "id": "res-git-collab",
            "title": "Team Git Basics (Branches & Pull Requests)",
            "resource_type": "micro_task",
            "provider": "Atlassian Git Tutorials",
            "url": "https://www.atlassian.com/git/tutorials",
            "difficulty": "beginner",
            "estimated_hours": 3,
            "description": "Learn how teammates work together without overwriting code.",
            "skills": [("git", 1.4), ("communication", 1.0)],
        },
        {
            "id": "res-cloud-k8s",
            "title": "Scaling Apps with Cloud & Kubernetes Basics",
            "resource_type": "course",
            "provider": "Kubernetes Basics",
            "url": "https://kubernetes.io/docs/tutorials/kubernetes-basics/",
            "difficulty": "advanced",
            "estimated_hours": 10,
            "description": "Learn health checks, restarts, and scaling services smoothly.",
            "skills": [("cloud", 1.2), ("kubernetes", 1.8), ("docker", 0.8)],
        },
    ]


def _build_seed_courses() -> list[dict[str, Any]]:
    """Standard Computer Engineering syllabus subjects (pre-loaded for Teacher view)."""
    courses = [
        {"id": "c-dsa", "code": "CS201", "title": "Data Structures & Algorithms", "semester": 3, "outcomes": {"dsa": 4.0, "python": 2.5, "java": 2.5}},
        {"id": "c-dbms", "code": "CS204", "title": "Database Management Systems", "semester": 4, "outcomes": {"sql": 3.5, "db_design": 3.5, "postgresql": 1.8}},
        {"id": "c-os", "code": "CS205", "title": "Operating Systems", "semester": 4, "outcomes": {"os": 3.8, "linux": 2.0}},
        {"id": "c-cn", "code": "CS301", "title": "Computer Networks", "semester": 5, "outcomes": {"networking": 3.6, "rest_apis": 1.5}},
        {"id": "c-wt", "code": "CS302", "title": "Web Technologies", "semester": 5, "outcomes": {"html_css": 3.5, "javascript": 3.0, "react": 1.5, "rest_apis": 2.0}},
        {"id": "c-se", "code": "CS304", "title": "Software Engineering & Testing", "semester": 5, "outcomes": {"git": 2.5, "testing": 1.8, "communication": 2.8}},
        {"id": "c-aiml", "code": "CS306", "title": "Machine Learning Fundamentals", "semester": 6, "outcomes": {"statistics": 3.2, "pandas_numpy": 2.8, "ml_fundamentals": 3.0, "nlp_llm": 1.0}},
        {"id": "c-cloud", "code": "CS402", "title": "Cloud Computing Elective", "semester": 7, "outcomes": {"cloud": 2.0, "docker": 1.2, "cicd": 0.5, "auth_security": 1.5}},
    ]
    for course in courses:
        course.update({"department_id": DEFAULT_DEPT_ID, "is_reference": True})
    return courses


class LocalAppStore:
    """Clean local in-memory store with ZERO fake student data + standard syllabus."""

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self.reset()

    def reset(self) -> None:
        """Reset all user-entered student data while keeping reference catalog and syllabus."""
        with self._lock:
            self.skills = _build_seed_skills()
            self.relationships = _build_seed_relationships()
            self.roles, self.job_requirements = _build_seed_roles()
            self.resources = _build_seed_resources()
            self.courses = _build_seed_courses()

            # Student entries start 100% EMPTY — populated ONLY by real students!
            self.users: dict[str, dict[str, Any]] = {}
            self.evidence_items: list[dict[str, Any]] = []
            self.assessment_results: list[dict[str, Any]] = []
            self.assessments: dict[str, dict[str, Any]] = {}
            self.interviews: dict[str, dict[str, Any]] = {}
            # Keyed by student_id -> { skill_id: profile_dict }
            self._profiles_by_student: dict[str, dict[str, dict[str, Any]]] = {}
            self.readiness_snapshots: list[dict[str, Any]] = []

    def find_user_by_email(self, email: str) -> dict[str, Any] | None:
        clean = email.strip().lower()
        with self._lock:
            for u in self.users.values():
                if (u.get("email") or "").strip().lower() == clean:
                    return u
        return None

    def ensure_user(
        self,
        user_id: str,
        *,
        name: str | None = None,
        email: str | None = None,
        role: str = "student",
        department: str | None = None,
        roll_number: str | None = None,
    ) -> dict[str, Any]:
        with self._lock:
            existing = self.users.get(user_id)
            if existing:
                if name:
                    existing["name"] = name.strip()
                if email:
                    existing["email"] = email.strip()
                if role in {"student", "faculty"}:
                    existing["role"] = role
                if department is not None and department.strip():
                    existing["department"] = department.strip()
                if roll_number is not None and roll_number.strip():
                    existing["roll_number"] = roll_number.strip()
                return existing
            user = {
                "id": user_id,
                "name": (name or "Student").strip(),
                "email": (email or "").strip(),
                "role": role if role in {"student", "faculty"} else "student",
                "department": department.strip() if department and department.strip() else None,
                "roll_number": roll_number.strip() if roll_number and roll_number.strip() else None,
                "created_at": _now_iso(),
            }
            self.users[user_id] = user
            self._profiles_by_student.setdefault(user_id, {})
            return user

    def get_student_profiles(self, student_id: str) -> dict[str, dict[str, Any]]:
        with self._lock:
            return self._profiles_by_student.setdefault(student_id, {})

    @property
    def student_skill_profiles(self) -> dict[str, dict[str, Any]]:
        """Convenience view for default student (keeps existing tests simple)."""
        return self.get_student_profiles(DEMO_USER_ID)

    @property
    def cohort(self) -> list[dict[str, Any]]:
        """Return ONLY real students who have logged in or added skills."""
        with self._lock:
            real_student_ids = {
                uid for uid, u in self.users.items() if u.get("role") == "student"
            } | {
                e["student_id"] for e in self.evidence_items if e.get("student_id")
            } | {
                uid for uid, profs in self._profiles_by_student.items() if profs
            }
            rows: list[dict[str, Any]] = []
            for sid in sorted(real_student_ids):
                profs = self._profiles_by_student.get(sid, {})
                user = self.users.get(sid, {"name": sid})
                rows.append(
                    {
                        "student_id": sid,
                        "name": user.get("name", "Student"),
                        "email": user.get("email", ""),
                        "department_id": _department_id(user.get("department")),
                        "skills": {
                            skill_id: {
                                "proficiency_level": float(p.get("proficiency_level", 0.0)),
                                "confidence": float(p.get("confidence", 0.0)),
                            }
                            for skill_id, p in profs.items()
                        },
                    }
                )
            return rows

    def skills_by_id(self) -> dict[str, dict[str, Any]]:
        return {s["id"]: s for s in self.skills}

    def add_custom_skill(self, name: str, category: str = "technical", description: str = "") -> dict[str, Any]:
        with self._lock:
            clean_name = name.strip()
            slug = re.sub(r"[^a-z0-9]+", "_", clean_name.lower()).strip("_") or f"skill_{uuid.uuid4().hex[:6]}"
            existing = next(
                (s for s in self.skills if s["id"] == slug or s["normalized_name"] == clean_name.lower()),
                None,
            )
            if existing:
                return existing
            row = _skill(
                slug,
                clean_name,
                category.strip() or "technical",
                [clean_name.lower()],
                "Custom",
                "user-added",
                description.strip() or "Skill added by your team.",
            )
            self.skills.append(row)
            return row

    def get_role(self, role_id: str) -> dict[str, Any] | None:
        return next((r for r in self.roles if r["id"] == role_id), None)

    def get_role_requirements(self, role_id: str) -> list[dict[str, Any]]:
        return [copy.deepcopy(r) for r in self.job_requirements if r["job_role_id"] == role_id]

    def recalibrate_skill(self, student_id: str, skill_id: str) -> dict[str, Any]:
        from app.services.profile_recalibrator import aggregate_skill_evidence

        with self._lock:
            ev_items = [
                e for e in self.evidence_items if e["student_id"] == student_id and e.get("skill_id") == skill_id
            ]
            res_items = [
                r for r in self.assessment_results if r["student_id"] == student_id and r.get("skill_id") == skill_id
            ]
            student_map = self._profiles_by_student.setdefault(student_id, {})
            if not ev_items and not res_items:
                student_map.pop(skill_id, None)
                return {
                    "skill_id": skill_id,
                    "proficiency_level": 0.0,
                    "claimed_level": 0.0,
                    "confidence": 0.0,
                    "effective_level": 0.0,
                    "verification_status": "unverified",
                    "source_types": [],
                    "evidence_count": 0,
                    "discrepancy_flag": False,
                    "discrepancy_note": None,
                    "last_assessed_at": None,
                }
            profile = aggregate_skill_evidence(skill_id, ev_items, res_items)
            student_map[skill_id] = profile
            return profile

    def record_snapshot(self, student_id: str, role_id: str, trigger_event: str) -> dict[str, Any]:
        from app.services.gap_engine import analyze_student_role

        result = analyze_student_role(self, student_id, role_id)
        snap = {
            "id": f"snap-{uuid.uuid4().hex[:8]}",
            "student_id": student_id,
            "job_role_id": role_id,
            "claimed_readiness": result["claimed_readiness"],
            "verified_readiness": result["verified_readiness"],
            "learning_gap_total": result["total_learning_gap"],
            "trigger_event": trigger_event,
            "created_at": _now_iso(),
        }
        with self._lock:
            self.readiness_snapshots.append(snap)
        return snap

    def add_or_update_evidence(self, item: dict[str, Any]) -> dict[str, Any]:
        with self._lock:
            student_id = item.get("student_id") or DEMO_USER_ID
            self.ensure_user(student_id, role="student")
            key = (student_id, item.get("source_type"), item.get("source_reference"), item.get("skill_id"))
            existing = next(
                (
                    e
                    for e in self.evidence_items
                    if (e.get("student_id"), e.get("source_type"), e.get("source_reference"), e.get("skill_id")) == key
                ),
                None,
            )
            if existing:
                existing.update(item)
                return existing
            if "id" not in item:
                item["id"] = f"ev-{uuid.uuid4().hex[:8]}"
            if "created_at" not in item:
                item["created_at"] = _now_iso()
            self.evidence_items.insert(0, item)
            return item

    def delete_evidence(self, student_id: str, evidence_id: str) -> bool:
        with self._lock:
            target = next(
                (e for e in self.evidence_items if e["id"] == evidence_id and e["student_id"] == student_id),
                None,
            )
            if not target:
                return False
            skill_id = target.get("skill_id")
            self.evidence_items = [e for e in self.evidence_items if e["id"] != evidence_id]
            if skill_id:
                self.recalibrate_skill(student_id, skill_id)
            return True

    def clear_student_data(self, student_id: str) -> None:
        with self._lock:
            self.evidence_items = [e for e in self.evidence_items if e["student_id"] != student_id]
            self.assessment_results = [r for r in self.assessment_results if r["student_id"] != student_id]
            self.readiness_snapshots = [s for s in self.readiness_snapshots if s["student_id"] != student_id]
            self._profiles_by_student[student_id] = {}

    def add_course(
        self,
        code: str,
        title: str,
        semester: int,
        outcomes: dict[str, float],
        department_id: str = DEFAULT_DEPT_ID,
    ) -> dict[str, Any]:
        with self._lock:
            clean_code = code.strip().upper()
            clean_department_id = department_id.strip() or DEFAULT_DEPT_ID
            existing = next(
                (
                    c
                    for c in self.courses
                    if c["code"] == clean_code
                    and c.get("department_id", DEFAULT_DEPT_ID) == clean_department_id
                ),
                None,
            )
            if existing:
                existing.update(
                    {
                        "title": title.strip(),
                        "semester": semester,
                        "outcomes": outcomes,
                        "department_id": clean_department_id,
                        "is_reference": False,
                    }
                )
                return existing
            course = {
                "id": f"c-{uuid.uuid4().hex[:6]}",
                "code": clean_code,
                "title": title.strip(),
                "semester": semester,
                "outcomes": outcomes,
                "department_id": clean_department_id,
                "is_reference": False,
            }
            self.courses.append(course)
            return course

    def delete_course(self, course_id: str, department_id: str = DEFAULT_DEPT_ID) -> bool:
        with self._lock:
            course = next(
                (
                    c
                    for c in self.courses
                    if c["id"] == course_id
                    and c.get("department_id", DEFAULT_DEPT_ID) == department_id
                    and not c.get("is_reference", False)
                ),
                None,
            )
            if course is None:
                return False
            self.courses.remove(course)
            return True

    def create_custom_role(
        self,
        title: str,
        description: str,
        requirements: list[dict[str, Any]],
        source_name: str = "Your Pasted Job Posting",
        created_by_student_id: str = DEMO_USER_ID,
    ) -> dict[str, Any]:
        with self._lock:
            role_id = f"role-custom-{uuid.uuid4().hex[:6]}"
            role = {
                "id": role_id,
                "title": title.strip(),
                "normalized_title": title.strip().lower(),
                "department_id": DEFAULT_DEPT_ID,
                "description": description[:600],
                "source_name": source_name,
                "source_url": None,
            }
            self.roles.append(role)
            for req in requirements:
                self.job_requirements.append(
                    {
                        "id": f"req-{uuid.uuid4().hex[:8]}",
                        "job_role_id": role_id,
                        **req,
                    }
                )
            if self.get_student_profiles(created_by_student_id):
                self.record_snapshot(created_by_student_id, role_id, "new_job_posting")
            return role


# Singleton local store (clean, zero fake student/class data)
demo_store = LocalAppStore()
DemoPrototypeStore = LocalAppStore  # backwards-compatible alias for tests
