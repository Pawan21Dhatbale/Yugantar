"""Adaptive 15-question MCQ assessment engine with server-side answer keys.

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

QUIZ_QUESTION_COUNT = 15


class GeneratedMCQ(BaseModel):
    prompt: str
    options: list[str] = Field(min_length=4, max_length=4)
    correct_index: int = Field(ge=0, le=3)
    difficulty: int = Field(default=2, ge=1, le=5)
    explanation: str


class GeneratedMCQSet(BaseModel):
    questions: list[GeneratedMCQ] = Field(min_length=QUIZ_QUESTION_COUNT, max_length=QUIZ_QUESTION_COUNT)


# Curated local prototype question bank (15 distinct questions per core skill; works with zero API keys!)
_LOCAL_QUESTION_BANK: dict[str, list[dict[str, Any]]] = {
    "rest_apis": [
        {"prompt": "Which HTTP status code best represents a newly created resource after a POST request?", "options": ["200 OK", "201 Created", "204 No Content", "302 Found"], "correct_index": 1, "difficulty": 1, "explanation": "201 Created explicitly signals a new resource was created."},
        {"prompt": "Which HTTP method is defined as idempotent and typically replaces an entire resource?", "options": ["POST", "PUT", "CONNECT", "TRACE"], "correct_index": 1, "difficulty": 2, "explanation": "Repeating the same PUT leaves the server state identical."},
        {"prompt": "Why should API pagination use a cursor or limit/offset instead of returning all rows?", "options": ["To hide database errors", "To reduce latency, memory, and payload size", "Because JSON forbids arrays over 100 items", "To avoid HTTP headers"], "correct_index": 1, "difficulty": 2, "explanation": "Bounded responses protect server RAM and network performance."},
        {"prompt": "What is the proper HTTP status code when a request has valid JSON syntax but fails business validation?", "options": ["401 Unauthorized", "403 Forbidden", "422 Unprocessable Entity", "500 Internal Server Error"], "correct_index": 2, "difficulty": 3, "explanation": "422 signals semantic validation failure on otherwise well-formed input."},
        {"prompt": "Which header carries a Bearer JWT token for API authentication?", "options": ["X-Token-Id", "Authorization", "Accept-Auth", "Cache-Control"], "correct_index": 1, "difficulty": 1, "explanation": "Standard OAuth/JWT uses `Authorization: Bearer <token>`."},
        {"prompt": "What is the key difference between 401 Unauthorized and 403 Forbidden?", "options": ["They mean the exact same thing", "401 means unauthenticated; 403 means authenticated but lacking permission", "403 means server crashed; 401 means missing URL", "401 is only for GET requests"], "correct_index": 1, "difficulty": 2, "explanation": "401 asks you to log in; 403 denies access even when logged in."},
        {"prompt": "Which HTTP method is designed for partial updates to an existing resource?", "options": ["GET", "PATCH", "DELETE", "HEAD"], "correct_index": 1, "difficulty": 1, "explanation": "PATCH modifies only the provided fields rather than replacing the whole resource."},
        {"prompt": "Which status code is ideal after successfully deleting a resource with no response body?", "options": ["204 No Content", "201 Created", "301 Moved Permanently", "409 Conflict"], "correct_index": 0, "difficulty": 2, "explanation": "204 confirms success cleanly without sending an unnecessary body."},
        {"prompt": "Why should REST APIs apply rate limiting?", "options": ["To slow down normal users", "To prevent abuse, DDoS spikes, and runaway client loops", "To encrypt JSON payloads", "To replace authentication"], "correct_index": 1, "difficulty": 2, "explanation": "Rate limits keep APIs available and protect upstream databases and quotas."},
        {"prompt": "What does an `Idempotency-Key` header prevent on payment or order POST endpoints?", "options": ["Slow queries", "Duplicate side effects when a client retries a timed-out request", "Invalid JSON syntax", "CORS errors"], "correct_index": 1, "difficulty": 4, "explanation": "Retries carrying the same key return the original result without double-charging."},
        {"prompt": "Which HTTP status code indicates a resource state conflict such as a duplicate unique email?", "options": ["400 Bad Request", "404 Not Found", "409 Conflict", "429 Too Many Requests"], "correct_index": 2, "difficulty": 2, "explanation": "409 Conflict signals the request clashes with current server state."},
        {"prompt": "Which REST principle requires each request to carry all information needed to understand it?", "options": ["Caching", "Statelessness", "Layered system", "Uniform URLs"], "correct_index": 1, "difficulty": 1, "explanation": "Stateless APIs scale horizontally because servers don't store session state in RAM."},
        {"prompt": "What is the main advantage of cursor-based pagination over offset pagination on large tables?", "options": ["It allows skipping to page 10,000 faster", "Consistent performance and no skipped/duplicated rows during live inserts", "It compresses strings automatically", "It removes the need for ORDER BY"], "correct_index": 1, "difficulty": 3, "explanation": "Offsets scan skipped rows; keyset cursors jump straight using an index."},
        {"prompt": "What HTTP header lets clients cache unchanged responses using a hash identifier?", "options": ["ETag", "User-Agent", "Host", "Origin"], "correct_index": 0, "difficulty": 3, "explanation": "Clients send `If-None-Match` with the ETag to receive fast `304 Not Modified` responses."},
        {"prompt": "Why is versioning an API (for example `/api/v1/...`) a good practice?", "options": ["It makes URLs longer", "It allows introducing breaking changes without breaking existing clients", "It improves SQL query speed", "It removes the need for tests"], "correct_index": 1, "difficulty": 2, "explanation": "Versioning gives consumers time to migrate smoothly between contracts."},
    ],
    "docker": [
        {"prompt": "What is the main difference between a Docker image and a Docker container?", "options": ["They are identical", "An image is a read-only template; a container is a running instance", "A container builds an image on shutdown", "Images only work on Linux servers"], "correct_index": 1, "difficulty": 1, "explanation": "Multiple isolated containers can run from one immutable image."},
        {"prompt": "Why are multi-stage Dockerfile builds recommended for production?", "options": ["They keep compiler tools in the final image", "They drastically shrink final image size and attack surface", "They bypass container networking", "They remove the need for environment variables"], "correct_index": 1, "difficulty": 2, "explanation": "Copying only built artifacts keeps production images lean and secure."},
        {"prompt": "Which instruction defines the command run when a container starts unless overridden?", "options": ["RUN", "COPY", "CMD", "FROM"], "correct_index": 2, "difficulty": 2, "explanation": "RUN executes at build time; CMD sets default startup execution."},
        {"prompt": "Why should you copy `requirements.txt` and install deps BEFORE copying all source code?", "options": ["Docker requires alphabetical ordering", "To reuse Docker's build cache when only code changes", "It reduces container CPU usage", "Python fails otherwise"], "correct_index": 1, "difficulty": 3, "explanation": "Layer caching skips reinstalling packages when dependencies haven't changed."},
        {"prompt": "Where should secrets like API keys be passed to a container in production?", "options": ["Hardcoded in ENV inside Dockerfile", "Committed in git", "Injected at runtime via secret manager / env vars", "Inside README.md"], "correct_index": 2, "difficulty": 2, "explanation": "Secrets baked into image layers can be extracted from history."},
        {"prompt": "What is the purpose of a `.dockerignore` file?", "options": ["To disable container logs", "To exclude unnecessary files like `.git` and `node_modules` from build context", "To stop containers from restarting", "To encrypt volumes"], "correct_index": 1, "difficulty": 1, "explanation": "Smaller build context speeds up builds and prevents leaking local secrets."},
        {"prompt": "How do you persist database files beyond the lifetime of a container?", "options": ["Store them inside `/tmp`", "Use a Docker volume or bind mount", "Save them in `CMD`", "Rebuild the image every hour"], "correct_index": 1, "difficulty": 2, "explanation": "A container's writable layer is ephemeral; volumes survive container replacement."},
        {"prompt": "Why is running containers as a non-root user a security best practice?", "options": ["It speeds up builds", "It reduces blast radius if the application process is compromised", "Root cannot read JSON files", "Docker forbids root"], "correct_index": 1, "difficulty": 3, "explanation": "Least privilege limits damage from container escape or RCE vulnerabilities."},
        {"prompt": "Which command lists all containers including stopped ones?", "options": ["docker ps", "docker ps -a", "docker images", "docker stop --list"], "correct_index": 1, "difficulty": 1, "explanation": "`-a` shows exited containers alongside currently running ones."},
        {"prompt": "What does `-p 8080:8000` mean in `docker run`?", "options": ["Map container port 8080 to host port 8000", "Map host port 8080 to container port 8000", "Limit CPU to 80%", "Open 8080 UDP ports"], "correct_index": 1, "difficulty": 2, "explanation": "The format is always `HOST_PORT:CONTAINER_PORT`."},
        {"prompt": "Which Docker Compose feature connects multiple services by their service name?", "options": ["A shared user-defined bridge network with built-in DNS", "Hardcoded host IP addresses", "Shared `/etc/passwd`", "Public internet routing"], "correct_index": 0, "difficulty": 2, "explanation": "Compose services resolve each other automatically by service name (e.g., `db`)."},
        {"prompt": "Why prefer `HEALTHCHECK` in production containers?", "options": ["To speed up image pulls", "To let orchestrators detect stuck apps even if the process is still alive", "To delete old logs", "To update Python versions"], "correct_index": 1, "difficulty": 3, "explanation": "Health checks verify real readiness rather than just PID existence."},
        {"prompt": "What is the main difference between `ENTRYPOINT` and `CMD`?", "options": ["No difference", "`ENTRYPOINT` sets the fixed executable; `CMD` provides default arguments", "`CMD` runs at build time", "`ENTRYPOINT` only works on Windows"], "correct_index": 1, "difficulty": 3, "explanation": "Combining both makes containers behave cleanly like configurable CLI tools."},
        {"prompt": "Why should production Dockerfiles pin base image tags (e.g., `python:3.12-slim`) instead of `latest`?", "options": ["`latest` never downloads", "For reproducible builds and avoiding surprise breaking upgrades", "Slim images disable networking", "Tags control RAM limits"], "correct_index": 1, "difficulty": 2, "explanation": "Mutable `latest` tags can silently change underneath a deployment."},
        {"prompt": "Which command removes unused stopped containers, dangling images, and unused networks safely?", "options": ["docker system prune", "docker rm -rf /", "docker build --clean", "docker kill --all"], "correct_index": 0, "difficulty": 2, "explanation": "`docker system prune` reclaims disk space from unused Docker artifacts."},
    ],
    "sql": [
        {"prompt": "Which SQL clause filters rows AFTER a GROUP BY aggregation?", "options": ["WHERE", "HAVING", "ORDER BY", "DISTINCT"], "correct_index": 1, "difficulty": 2, "explanation": "WHERE filters rows before grouping; HAVING filters aggregated groups."},
        {"prompt": "What does an INNER JOIN return?", "options": ["All rows from both tables", "Only rows matching the join condition in both tables", "All rows from the left table only", "Unmatched rows only"], "correct_index": 1, "difficulty": 1, "explanation": "INNER JOIN keeps strictly matched pairs."},
        {"prompt": "What is the primary trade-off of adding too many database indexes?", "options": ["Reads become slower", "Writes (INSERT/UPDATE/DELETE) slow down and storage grows", "Foreign keys stop working", "SQL syntax changes"], "correct_index": 1, "difficulty": 3, "explanation": "Every index must be maintained on writes."},
        {"prompt": "Which SQL feature prevents duplicate values across a column combination?", "options": ["DEFAULT", "UNIQUE constraint", "GROUP BY", "LIKE"], "correct_index": 1, "difficulty": 2, "explanation": "UNIQUE guarantees relational uniqueness at the DB level."},
        {"prompt": "Why should queries always use parameterized placeholders instead of string concatenation?", "options": ["Shorter code only", "To prevent SQL injection vulnerabilities", "To bypass indexes", "To allow NULL values"], "correct_index": 1, "difficulty": 2, "explanation": "Parameterized queries safely separate SQL code from user data."},
        {"prompt": "What does a LEFT JOIN return when a right-table row has no match?", "options": ["It drops the left row", "The left row with NULL values for the right table's columns", "An SQL syntax error", "Zero values for every column"], "correct_index": 1, "difficulty": 1, "explanation": "LEFT JOIN always preserves every row from the left table."},
        {"prompt": "How do you properly check for missing values in SQL?", "options": ["col = NULL", "col == NULL", "col IS NULL", "col IN (NULL)"], "correct_index": 2, "difficulty": 1, "explanation": "In SQL three-valued logic, `= NULL` evaluates to UNKNOWN, never TRUE."},
        {"prompt": "What is the key advantage of SQL window functions (`OVER (...)`) over `GROUP BY`?", "options": ["They delete duplicate rows", "They compute aggregates across related rows without collapsing individual rows", "They ignore WHERE filters", "They require no table name"], "correct_index": 1, "difficulty": 3, "explanation": "Window functions keep full row detail alongside rankings or running totals."},
        {"prompt": "What does a database transaction guarantee under ACID?", "options": ["Queries always run faster", "Multiple statements succeed or roll back together atomically", "Tables never need indexes", "Automatic backups every second"], "correct_index": 1, "difficulty": 2, "explanation": "Atomicity prevents half-completed writes during failures."},
        {"prompt": "What is the difference between `UNION` and `UNION ALL`?", "options": ["No difference", "`UNION` removes duplicates (extra sort/hash cost); `UNION ALL` keeps all rows", "`UNION ALL` only works on integers", "`UNION` drops the first table"], "correct_index": 1, "difficulty": 2, "explanation": "Prefer `UNION ALL` when duplicates are impossible or desired."},
        {"prompt": "What does `EXPLAIN ANALYZE` help you diagnose in PostgreSQL?", "options": ["Frontend rendering speed", "Actual query execution plan, index usage, and slow sequential scans", "Git merge conflicts", "JSON syntax errors"], "correct_index": 1, "difficulty": 3, "explanation": "It measures real runtime and row counts for every operator."},
        {"prompt": "Which constraint ensures a child table's reference ID must exist in a parent table?", "options": ["CHECK", "FOREIGN KEY", "NOT NULL", "DEFAULT"], "correct_index": 1, "difficulty": 1, "explanation": "Foreign keys enforce referential integrity between related tables."},
        {"prompt": "Why does wrapping an indexed column in `LOWER(email)` often skip a standard B-tree index?", "options": ["B-tree indexes forbid strings", "The index stores raw values, not the transformed expression", "LOWER only works on integers", "PostgreSQL ignores WHERE clauses"], "correct_index": 1, "difficulty": 4, "explanation": "Use a functional/expression index on `LOWER(email)` or `citext` to match it."},
        {"prompt": "What is the difference between `DELETE` and `TRUNCATE`?", "options": ["`DELETE` deletes only indexes", "`DELETE` removes rows (supports WHERE); `TRUNCATE` quickly clears the entire table", "`TRUNCATE` drops the table schema", "They are identical"], "correct_index": 1, "difficulty": 2, "explanation": "`TRUNCATE` deallocates table data pages much faster when emptying everything."},
        {"prompt": "What does a CTE (`WITH cte AS (...)`) primarily improve?", "options": ["Network bandwidth", "Readability and modularity of complex multi-step queries", "Password hashing", "Table compression"], "correct_index": 1, "difficulty": 2, "explanation": "CTEs break intricate subqueries into clearly named steps."},
    ],
    "python": [
        {"prompt": "Which Python data structure gives average O(1) key lookup?", "options": ["list", "tuple", "dict", "str"], "correct_index": 2, "difficulty": 1, "explanation": "Dictionaries use hash tables for O(1) average lookup."},
        {"prompt": "What happens if you call a blocking synchronous HTTP call directly inside an `async def` FastAPI endpoint?", "options": ["FastAPI automatically speeds it up", "It blocks the event loop and stalls other concurrent requests", "It raises a SyntaxError", "It caches the response"], "correct_index": 1, "difficulty": 3, "explanation": "Use async clients (like httpx.AsyncClient) or `def` threadpool routes."},
        {"prompt": "What is the purpose of a Python virtual environment (`.venv`)?", "options": ["To encrypt Python source code", "To isolate project package versions from the system Python", "To double CPU speed", "To replace Git"], "correct_index": 1, "difficulty": 1, "explanation": "Virtual environments prevent dependency conflicts across projects."},
        {"prompt": "Which Pydantic feature protects your API from bad Gemini/LLM JSON output?", "options": ["Random sampling", "Strict runtime schema validation & typing", "HTML escaping", "File compression"], "correct_index": 1, "difficulty": 2, "explanation": "Pydantic validates field types, ranges, and required keys immediately."},
        {"prompt": "What does `pytest` fixture scope help avoid?", "options": ["Writing assertions", "Repeating setup/teardown code across tests", "Running tests locally", "Using git branches"], "correct_index": 1, "difficulty": 2, "explanation": "Fixtures cleanly share reusable test setup."},
        {"prompt": "What is the subtle bug with using a mutable default argument like `def add(x, items=[])`?", "options": ["It causes a SyntaxError", "The same list object is shared across every call that omits `items`", "Python refuses to append", "It runs twice as slowly"], "correct_index": 1, "difficulty": 2, "explanation": "Default values are evaluated once at function definition time; default to `None`."},
        {"prompt": "What is the key difference between a list comprehension and a generator expression?", "options": ["Generators are immutable dicts", "Generators produce items lazily without allocating the entire list in memory", "List comprehensions only work with ints", "No difference"], "correct_index": 1, "difficulty": 2, "explanation": "Generators save memory when streaming or processing large datasets."},
        {"prompt": "What does the `with` statement (context manager) guarantee?", "options": ["Faster loops", "Cleanup actions like closing files or connections run even if an exception occurs", "Multi-threaded execution", "Automatic type casting"], "correct_index": 1, "difficulty": 1, "explanation": "`__exit__` always runs when leaving the `with` block."},
        {"prompt": "What is the difference between `is` and `==` in Python?", "options": ["`is` compares values; `==` compares memory", "`is` checks object identity; `==` checks value equality", "They are identical", "`==` only works for strings"], "correct_index": 1, "difficulty": 2, "explanation": "Use `is` for singletons like `None`, and `==` for value comparisons."},
        {"prompt": "Which built-in type stores only unique hashable items and supports fast membership checks?", "options": ["list", "tuple", "set", "bytes"], "correct_index": 2, "difficulty": 1, "explanation": "Sets use hash tables for O(1) average `in` checks and deduplication."},
        {"prompt": "Why is catching bare `except:` discouraged in Python?", "options": ["It fails in Python 3", "It hides bugs and even swallows `KeyboardInterrupt` and `SystemExit`", "It slows down imports", "It disables logging"], "correct_index": 1, "difficulty": 2, "explanation": "Always catch specific exception classes you actually know how to handle."},
        {"prompt": "What does `asyncio.gather(a(), b())` accomplish?", "options": ["Runs coroutines strictly one after another", "Schedules awaitables to run concurrently on the event loop", "Compiles Python to C", "Creates two separate Docker containers"], "correct_index": 1, "difficulty": 3, "explanation": "I/O-bound coroutines overlap their waiting time instead of blocking sequentially."},
        {"prompt": "What is the purpose of Python type hints (e.g., `def score(x: float) -> int:`)?", "options": ["Python strictly enforces them at runtime by default", "They improve readability, editor autocomplete, and static checking (mypy/ruff)", "They double execution speed", "They encrypt function args"], "correct_index": 1, "difficulty": 2, "explanation": "Type annotations enable static analysis and power tools like FastAPI/Pydantic."},
        {"prompt": "What does `*args` and `**kwargs` allow a function to accept?", "options": ["Only integers", "A variable number of positional and keyword arguments", "Asynchronous callbacks only", "Immutable globals"], "correct_index": 1, "difficulty": 2, "explanation": "`args` is a tuple of positional arguments; `kwargs` is a dict of keyword arguments."},
        {"prompt": "Which standard library module provides clean object-oriented filesystem paths across OSes?", "options": ["pathlib", "math", "random", "json"], "correct_index": 0, "difficulty": 1, "explanation": "`pathlib.Path` handles Windows and POSIX separators safely."},
    ],
    "fastapi": [
        {"prompt": "Which library powers request/response validation and OpenAPI schemas inside FastAPI?", "options": ["Flask-WTF", "Pydantic", "Matplotlib", "BeautifulSoup"], "correct_index": 1, "difficulty": 1, "explanation": "FastAPI relies on Pydantic models for validation and docs."},
        {"prompt": "What is the best place to put `Depends(require_role('faculty', 'admin'))`?", "options": ["Inside frontend CSS", "On protected FastAPI route handlers", "Inside README.md", "In browser localStorage"], "correct_index": 1, "difficulty": 2, "explanation": "Authorization must ALWAYS be enforced server-side."},
        {"prompt": "What HTTP status code should your API return when an optional external service (like Judge0) is missing its API key?", "options": ["200 OK with fake data", "404 Not Found", "503 Service Unavailable with an honest error message", "301 Moved Permanently"], "correct_index": 2, "difficulty": 2, "explanation": "503 communicates the dependency is temporarily unavailable/unconfigured."},
        {"prompt": "Why does FastAPI provide `BackgroundTasks`?", "options": ["To replace PostgreSQL", "To run light follow-up work after returning an API response", "To train large deep learning models", "To style React charts"], "correct_index": 1, "difficulty": 2, "explanation": "Ideal for small post-response tasks like recalibration or notifications."},
        {"prompt": "Which file automatically documents all FastAPI routes interactively?", "options": ["/docs (Swagger UI)", "/robots.txt", "/favicon.ico", "/env"], "correct_index": 0, "difficulty": 1, "explanation": "FastAPI auto-generates OpenAPI docs at `/docs`."},
        {"prompt": "What does setting `response_model=UserPublic` on a FastAPI endpoint protect against?", "options": ["SQL syntax errors", "Accidentally leaking sensitive internal fields like password hashes", "Slow network speeds", "Missing CORS headers"], "correct_index": 1, "difficulty": 2, "explanation": "Response models filter and validate outgoing payloads strictly."},
        {"prompt": "How does FastAPI execute a regular synchronous `def` endpoint compared to `async def`?", "options": ["It refuses to run `def`", "`def` routes run in an external threadpool so blocking I/O doesn't stall the event loop", "`async def` always runs on multiple servers", "They execute identically"], "correct_index": 1, "difficulty": 3, "explanation": "Use `def` for blocking libraries and `async def` for async-native clients."},
        {"prompt": "What is the role of `APIRouter` in a FastAPI codebase?", "options": ["To replace Uvicorn", "To split endpoints cleanly into modular domain files", "To connect directly to React DOM", "To compress static images"], "correct_index": 1, "difficulty": 1, "explanation": "Routers keep routes organized as an application grows."},
        {"prompt": "Which exception should you raise inside a FastAPI route to send a clean `404` JSON error?", "options": ["SystemExit(404)", "HTTPException(status_code=404, detail='...')", "KeyError(404)", "return 404"], "correct_index": 1, "difficulty": 1, "explanation": "`HTTPException` integrates directly with FastAPI's JSON error handling."},
        {"prompt": "What is the purpose of FastAPI's `Depends()` dependency injection?", "options": ["Downloading npm packages", "Sharing reusable auth checks, DB sessions, or config cleanly across routes", "Compiling TypeScript", "Encrypting `.env` files"], "correct_index": 1, "difficulty": 2, "explanation": "Dependencies keep routes DRY and make overriding them in tests trivial."},
        {"prompt": "Which ASGI server is commonly used to run FastAPI apps?", "options": ["Uvicorn", "Webpack", "Vite", "Apache Tomcat"], "correct_index": 0, "difficulty": 1, "explanation": "Uvicorn serves ASGI Python apps like FastAPI with high concurrency."},
        {"prompt": "What should `allow_origins` in `CORSMiddleware` be set to in production?", "options": ["Always `['*']` with credentials enabled", "Explicitly trusted frontend origin URL(s)", "Database password", "Your local C: drive path"], "correct_index": 1, "difficulty": 2, "explanation": "Restricting origins prevents unauthorized cross-origin browser requests."},
        {"prompt": "Why does `pydantic-settings` (`BaseSettings`) help manage configuration?", "options": ["It commits secrets to git", "It loads and validates typed environment variables automatically at startup", "It disables CORS", "It generates SQL joins"], "correct_index": 1, "difficulty": 2, "explanation": "Missing or malformed config values fail cleanly with clear types."},
        {"prompt": "How do you accept uploaded files like PDFs in FastAPI?", "options": ["`UploadFile = File(...)` with `python-multipart` installed", "`dict = Header(...)`", "`str = Cookie(...)`", "`int = Query(...)`"], "correct_index": 0, "difficulty": 2, "explanation": "`UploadFile` streams multipart file uploads efficiently without huge RAM spikes."},
        {"prompt": "What tool lets you test FastAPI endpoints in `pytest` without starting a separate server process?", "options": ["TestClient (or httpx.AsyncClient)", "Docker Compose", "Tailwind CSS", "npm run build"], "correct_index": 0, "difficulty": 2, "explanation": "`TestClient` exercises the full routing, validation, and middleware stack in-process."},
    ],
    "cloud": [
        {"prompt": "Why is Render free tier (512 MB RAM) likely to crash if you install PyTorch `sentence-transformers`?", "options": ["Render forbids Python", "PyTorch + model weights exceed the available RAM (OOM crash)", "HTTP doesn't work with vectors", "Free tier disables JSON"], "correct_index": 1, "difficulty": 2, "explanation": "Using an embedding API (like Gemini Embeddings) keeps RAM tiny."},
        {"prompt": "Where should `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` be stored in deployment?", "options": ["Frontend Vite `.env`", "Public GitHub repo", "Backend environment variables only", "Inside browser cookies"], "correct_index": 2, "difficulty": 1, "explanation": "Any secret sent to the browser is exposed to every user."},
        {"prompt": "What is the purpose of a `/health` endpoint in cloud hosting?", "options": ["To delete old users", "To let orchestrators verify the service is alive and ready", "To upload PDFs", "To generate embeddings"], "correct_index": 1, "difficulty": 1, "explanation": "Load balancers and monitors probe `/health` continuously."},
        {"prompt": "What does CORS control?", "options": ["SQL indexing", "Which browser origins are allowed to call your backend API", "Python syntax formatting", "Docker image compression"], "correct_index": 1, "difficulty": 2, "explanation": "Restrict CORS origins to your known frontend domain(s)."},
        {"prompt": "What is the safest way to handle missing env configuration on startup?", "options": ["Crash silently", "Print all API keys to logs", "Fail fast or return explicit unconfigured status without leaking secrets", "Hardcode personal tokens"], "correct_index": 2, "difficulty": 2, "explanation": "Explicit config flags keep demos honest and secure."},
        {"prompt": "What does horizontal scaling mean in cloud architecture?", "options": ["Buying a bigger single machine", "Adding more server instances behind a load balancer", "Increasing font size", "Deleting database indexes"], "correct_index": 1, "difficulty": 1, "explanation": "Stateless services scale horizontally by running multiple replicas."},
        {"prompt": "What is a CDN (Content Delivery Network) primarily used for?", "options": ["Running SQL migrations", "Caching and serving static assets close to users for lower latency", "Storing plaintext passwords", "Compiling Python"], "correct_index": 1, "difficulty": 1, "explanation": "Edge servers serve HTML/JS/CSS/images much faster worldwide."},
        {"prompt": "What is a key characteristic of serverless functions compared to always-on servers?", "options": ["They never time out", "They scale down to zero when idle and may have cold starts", "They require manual rack wiring", "They cannot return JSON"], "correct_index": 1, "difficulty": 2, "explanation": "Lightweight dependencies keep serverless cold starts and bundle sizes small."},
        {"prompt": "Why should HTTPS (TLS) be enforced on every production endpoint?", "options": ["To make URLs shorter", "To encrypt data in transit and prevent eavesdropping/tampering", "To disable browser caching", "To remove the need for login"], "correct_index": 1, "difficulty": 1, "explanation": "TLS protects tokens, credentials, and user records over public networks."},
        {"prompt": "What is the difference between a liveness probe and a readiness probe?", "options": ["No difference", "Liveness checks if the process needs a restart; readiness checks if it can accept traffic", "Readiness deletes logs", "Liveness builds Docker images"], "correct_index": 1, "difficulty": 3, "explanation": "Readiness prevents routing requests while dependencies are still warming up."},
        {"prompt": "Why should application logs use structured JSON format in cloud services?", "options": ["JSON looks pretty in Notepad", "Log aggregators can filter, search, and alert on fields reliably", "Text logs fail over HTTPS", "It shrinks database tables"], "correct_index": 1, "difficulty": 2, "explanation": "Structured fields like `request_id` and `status` speed up incident debugging."},
        {"prompt": "What is the Principle of Least Privilege in IAM / cloud roles?", "options": ["Give every service admin access", "Grant each user or service only the minimum permissions needed", "Disable authentication internally", "Share one API key across teams"], "correct_index": 1, "difficulty": 2, "explanation": "Minimal permissions limit blast radius if a credential is leaked."},
        {"prompt": "Why is an SPA fallback rewrite (`/* -> /index.html`) needed on Vercel/Netlify?", "options": ["To speed up Python imports", "So direct visits or refreshes on client routes like `/roadmap` don't return 404", "To block search engines", "To run SQL queries"], "correct_index": 1, "difficulty": 2, "explanation": "Client-side routers handle URLs inside the browser after `index.html` loads."},
        {"prompt": "What is the main risk of committing a `.env` file to GitHub?", "options": ["Git becomes slightly slower", "Anyone can harvest leaked API keys and abuse or bill your accounts", "CSS fails to compile", "Nothing happens if you delete it later"], "correct_index": 1, "difficulty": 1, "explanation": "Leaked keys remain in git history and must be rotated immediately."},
        {"prompt": "Why add exponential backoff + jitter when retrying failed cloud API calls?", "options": ["To use more bandwidth", "To avoid hammering a struggling service with synchronized retry storms", "To skip JSON validation", "To disable timeouts"], "correct_index": 1, "difficulty": 3, "explanation": "Spacing retries randomly lets overloaded dependencies recover cleanly."},
    ],
}


def _generic_questions_for_skill(skill_name: str) -> list[dict[str, Any]]:
    return [
        {"prompt": f"When claiming {skill_name} on an engineering resume, what provides the strongest proof?", "options": ["Listing it twice in the Skills section", "A working project, tests, or verified practical assessment", "A screenshot of a blog post", "Adding buzzwords in white text"], "correct_index": 1, "difficulty": 1, "explanation": "Working evidence and practical checks distinguish real ability from keyword stuffing."},
        {"prompt": f"Which approach helps you debug an issue while working with {skill_name}?", "options": ["Guess randomly and push to main", "Reproduce with a minimal example, inspect logs/errors, and verify with a test", "Ignore the error message", "Delete the repository"], "correct_index": 1, "difficulty": 2, "explanation": "Systematic reproduction and verification isolate root causes quickly."},
        {"prompt": f"What matters most when using {skill_name} in a team codebase?", "options": ["Zero documentation", "Clear interfaces, version control, and reproducible setup", "Hardcoding credentials", "Avoiding code reviews"], "correct_index": 1, "difficulty": 2, "explanation": "Maintainability and clear contracts help teams ship safely."},
        {"prompt": f"Why should automated checks cover core logic built with {skill_name}?", "options": ["To make files longer", "To catch regressions early before production", "To replace Git", "To skip understanding requirements"], "correct_index": 1, "difficulty": 2, "explanation": "Fast tests protect team changes from silent breakage."},
        {"prompt": f"Which trade-off best reflects senior-level judgment in {skill_name}?", "options": ["Always pick the newest hype tool", "Balance simplicity, reliability, security, and maintainability for the task", "Copy entire repos without reading", "Never measure performance"], "correct_index": 1, "difficulty": 3, "explanation": "Engineering decisions weigh real constraints rather than hype."},
        {"prompt": f"What is the best first step before introducing {skill_name} into an existing system?", "options": ["Rewrite everything overnight", "Verify prerequisites, constraints, and define measurable success criteria", "Skip asking teammates", "Remove existing monitoring"], "correct_index": 1, "difficulty": 2, "explanation": "Understanding requirements prevents costly rework later."},
        {"prompt": f"How should you handle sensitive configuration when deploying {skill_name}?", "options": ["Commit keys inside source code", "Store secrets in environment variables or a secret manager", "Share passwords in chat groups", "Log keys on startup"], "correct_index": 1, "difficulty": 1, "explanation": "Keeping secrets out of source control protects users and infrastructure."},
        {"prompt": f"Which documentation artifact helps teammates adopt your {skill_name} work fastest?", "options": ["A 400-line uncommented file", "A concise README explaining purpose, inputs, outputs, and common edge cases", "No README at all", "Screenshots of terminal history only"], "correct_index": 1, "difficulty": 1, "explanation": "Clear written contracts cut onboarding time dramatically."},
        {"prompt": f"When optimizing something built with {skill_name}, what should you do first?", "options": ["Refactor randomly", "Measure and profile to locate the real bottleneck", "Double server count immediately", "Remove error handling"], "correct_index": 1, "difficulty": 2, "explanation": "Profiling keeps optimization targeted and effective."},
        {"prompt": f"Why is code review valuable for changes involving {skill_name}?", "options": ["To slow down delivery", "To catch subtle bugs, share knowledge, and maintain consistent quality", "To replace automated tests", "To avoid reading logs"], "correct_index": 1, "difficulty": 2, "explanation": "Peer review surfaces blind spots before they hit users."},
        {"prompt": f"What is a reliable sign that a student understands {skill_name} beyond memorizing definitions?", "options": ["Repeating a glossary word-for-word", "Explaining trade-offs and building a small working solution from scratch", "Listing 15 synonyms on a resume", "Completing a slide deck"], "correct_index": 1, "difficulty": 2, "explanation": "Applied problem solving demonstrates true conceptual mastery."},
        {"prompt": f"How should errors and invalid inputs be handled in {skill_name}?", "options": ["Silently swallow every exception", "Validate early, fail cleanly with actionable messages, and log context", "Crash with raw stack traces shown to end users", "Return empty strings always"], "correct_index": 1, "difficulty": 2, "explanation": "Predictable error handling improves both security and debuggability."},
        {"prompt": f"What helps keep a {skill_name} project reproducible across different machines?", "options": ["Relying on global unversioned installs", "Pinning dependency versions and documenting environment setup", "Copying folders via USB", "Editing production files directly"], "correct_index": 1, "difficulty": 2, "explanation": "Pinned dependencies eliminate 'works on my machine' issues."},
        {"prompt": f"When a prerequisite concept behind {skill_name} is weak, what is the smartest learning strategy?", "options": ["Skip straight to advanced frameworks", "Strengthen the prerequisite fundamentals first, then build incrementally", "Memorize interview answers only", "Ignore practice tasks"], "correct_index": 1, "difficulty": 1, "explanation": "Strong foundations make advanced topics much faster to master."},
        {"prompt": f"Which metric matters most after shipping a change powered by {skill_name}?", "options": ["Lines of code written", "Real correctness, reliability, and observable behavior against requirements", "Number of folders created", "Hours spent online"], "correct_index": 1, "difficulty": 2, "explanation": "Engineering impact is measured by verified outcomes, not volume of code."},
    ]


async def start_mcq_assessment(
    store: Any,
    student_id: str,
    skill_id: str,
) -> dict[str, Any]:
    """Create a 15-question MCQ session and return questions WITHOUT answer keys."""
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
                f"Generate exactly {QUIZ_QUESTION_COUNT} technical multiple-choice questions to verify an engineering "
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
        raw_questions = (_LOCAL_QUESTION_BANK.get(skill_id) or _generic_questions_for_skill(skill_name))[:QUIZ_QUESTION_COUNT]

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
