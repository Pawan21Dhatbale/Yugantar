from __future__ import annotations

import base64
import csv
import io
import re
import tempfile
from functools import lru_cache
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import httpx

from app.core.config import settings
from app.services.document_parser import extract_pdf_text
from app.services.esco_loader import EscoDataset, get_esco_dataset
from app.services.skill_normalizer import _VERIFIED_SYNONYMS, clean_skill_text, normalize_skill

MAX_CSV_BYTES = 2 * 1024 * 1024
MAX_PDF_BYTES = 5 * 1024 * 1024
MAX_TEXT_CHARS = 10_000

_GITHUB_REPO_RE = re.compile(r"^/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?/?$")
_LIST_SPLIT_RE = re.compile(r"[,;\n\r|•·]+")
_SKIP_SHORT_WORDS = {
    "a", "an", "in", "on", "at", "to", "or", "as", "by", "it", "is", "be", "of",
    "go", "r", "c", "ui", "ux", "ai", "ml", "dl", "qa", "hr", "pr", "ip", "os",
}

_CSV_SKILL_HEADERS = {
    "skill", "skills", "skill_name", "skillname", "name",
    "preferredlabel", "preferred_label", "competence", "competency",
    "technology", "technologies", "tech", "tool", "tools",
}


@lru_cache(maxsize=1)
def _build_phrase_matcher() -> tuple[list[tuple[str, str, re.Pattern[str]]], list[tuple[str, str]]]:
    """Compile word-boundary patterns for high-value ESCO skills and verified synonyms.

    Includes all ESCO digital skills, programming/data/cloud knowledge labels (<= 4 words),
    and verified synonym phrases whose target URI exists in ESCO.
    """
    ds = get_esco_dataset()
    exact_by_clean: dict[str, str] = {
        clean_skill_text(s.preferred_label): s.uri for s in ds.skills_by_uri.values()
    }

    phrase_to_uri: dict[str, str] = {}

    for syn, target in _VERIFIED_SYNONYMS.items():
        target_clean = clean_skill_text(target)
        if target_clean in exact_by_clean:
            phrase_to_uri[syn] = exact_by_clean[target_clean]

    for skill in ds.skills_by_uri.values():
        label_clean = clean_skill_text(skill.preferred_label)
        if not label_clean or len(label_clean) < 3 or label_clean in _SKIP_SHORT_WORDS:
            continue
        word_count = len(label_clean.split())
        if (skill.is_digital or skill.skill_type == "knowledge") and 1 <= word_count <= 4:
            # Avoid noisy generic single-word English terms
            if word_count == 1 and len(label_clean) <= 3 and label_clean not in {"sql", "css", "php", "aws", "gcp", "xml", "api", "c++", "c#"}:
                continue
            phrase_to_uri.setdefault(label_clean, skill.uri)

    # Sort longest phrases first so "machine learning" matches before "learning"
    sorted_items = sorted(phrase_to_uri.items(), key=lambda kv: (-len(kv[0]), kv[0]))
    patterns: list[tuple[str, str, re.Pattern[str]]] = []
    for phrase, uri in sorted_items:
        # Handle special characters like C++ / C# safely without broken \b boundaries
        escaped = re.escape(phrase)
        pat = re.compile(rf"(?<![A-Za-z0-9+#]){escaped}(?![A-Za-z0-9+#])", re.IGNORECASE)
        patterns.append((phrase, uri, pat))

    return patterns, sorted_items


def _dedupe_extracted(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    seen: set[str] = set()
    out: list[dict[str, Any]] = []
    for item in items:
        key = item.get("esco_uri") or item["name"].strip().lower()
        if key in seen:
            continue
        seen.add(key)
        out.append(item)
    return out


def extract_skills_from_text(
    text: str,
    source: str = "text",
    dataset: EscoDataset | None = None,
) -> dict[str, Any]:
    """Extract validated ESCO skills from free text (resume summary, subjects, README, etc.)."""
    raw_text = (text or "").strip()
    if not raw_text:
        return {
            "source": source,
            "extracted_skills": [],
            "unmatched_terms": [],
            "message": "No readable text was provided.",
        }
    if len(raw_text) > MAX_TEXT_CHARS:
        raw_text = raw_text[:MAX_TEXT_CHARS]

    ds = dataset or get_esco_dataset()
    extracted: list[dict[str, Any]] = []
    unmatched_terms: list[str] = []
    seen_uris: set[str] = set()

    # Pass 1: Treat short delimited tokens as explicit skill phrases and validate with skill_normalizer.
    segments = [seg.strip() for seg in _LIST_SPLIT_RE.split(raw_text) if seg.strip()]
    for seg in segments:
        if len(seg) > 60 or len(seg.split()) > 6:
            continue
        norm = normalize_skill(seg, dataset=ds)
        if norm["validated"] and norm["esco_uri"]:
            if norm["esco_uri"] not in seen_uris:
                seen_uris.add(norm["esco_uri"])
                extracted.append(
                    {
                        "name": norm["preferred_label"],
                        "raw_term": seg,
                        "source": source,
                        "esco_uri": norm["esco_uri"],
                        "match_method": norm["match_method"],
                        "confidence": norm["confidence"],
                        "is_digital": norm["is_digital"],
                        "validated": True,
                    }
                )
        elif len(segments) >= 2 and 2 <= len(seg) <= 40 and len(seg.split()) <= 4:
            # Keep short unmatched list entries visible when user pasted a list (not full sentences)
            unmatched_terms.append(seg)

    # Pass 2: Scan full text against compiled ESCO phrase matcher (captures skills inside sentences).
    lowered_text = f" {raw_text.lower()} "
    patterns, _ = _build_phrase_matcher()
    for phrase, uri, pat in patterns:
        if uri in seen_uris:
            continue
        # Fast substring pre-check before running regex
        if phrase not in lowered_text:
            continue
        if pat.search(raw_text):
            sk = ds.skills_by_uri.get(uri)
            if not sk:
                continue
            seen_uris.add(uri)
            extracted.append(
                {
                    "name": sk.preferred_label,
                    "raw_term": phrase,
                    "source": source,
                    "esco_uri": uri,
                    "match_method": "text_phrase_match",
                    "confidence": 0.9,
                    "is_digital": sk.is_digital,
                    "validated": True,
                }
            )
            if len(extracted) >= 80:
                break

    deduped = _dedupe_extracted(extracted)
    deduped.sort(key=lambda x: (0 if x["is_digital"] else 1, x["name"].lower()))
    return {
        "source": source,
        "extracted_skills": deduped,
        "unmatched_terms": unmatched_terms[:20],
        "message": (
            f"Found {len(deduped)} validated ESCO skill(s) from {source}."
            if deduped
            else "No matching ESCO skills were confidently detected in this text."
        ),
    }


def extract_skills_from_csv(
    file_bytes: bytes,
    filename: str = "skills.csv",
    dataset: EscoDataset | None = None,
) -> dict[str, Any]:
    """Parse an uploaded CSV file and normalize skill names against ESCO."""
    if len(file_bytes) > MAX_CSV_BYTES:
        raise ValueError("CSV file exceeds the 2 MB upload limit.")

    try:
        decoded = file_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        decoded = file_bytes.decode("latin-1", errors="replace")

    reader = csv.reader(io.StringIO(decoded))
    rows = [r for r in reader if any(cell.strip() for cell in r)]
    if not rows:
        return {
            "source": "csv",
            "filename": filename,
            "extracted_skills": [],
            "unmatched_terms": [],
            "message": "The uploaded CSV file is empty.",
        }

    # Detect header column automatically if present
    header = [c.strip().lower() for c in rows[0]]
    skill_col_idx: int | None = None
    for idx, col in enumerate(header):
        if col in _CSV_SKILL_HEADERS:
            skill_col_idx = idx
            break

    data_rows = rows[1:] if skill_col_idx is not None else rows
    col_indices = [skill_col_idx] if skill_col_idx is not None else list(range(len(rows[0])))

    raw_terms: list[str] = []
    seen_raw: set[str] = set()
    for row in data_rows:
        for ci in col_indices:
            if ci >= len(row):
                continue
            cell = row[ci].strip()
            if not cell:
                continue
            for part in _LIST_SPLIT_RE.split(cell):
                cleaned = part.strip()
                if cleaned and cleaned.lower() not in seen_raw:
                    seen_raw.add(cleaned.lower())
                    raw_terms.append(cleaned)
        if len(raw_terms) >= 150:
            break

    ds = dataset or get_esco_dataset()
    extracted: list[dict[str, Any]] = []
    unmatched: list[str] = []

    for term in raw_terms:
        norm = normalize_skill(term, dataset=ds)
        if norm["validated"] and norm["esco_uri"]:
            extracted.append(
                {
                    "name": norm["preferred_label"],
                    "raw_term": term,
                    "source": "csv",
                    "esco_uri": norm["esco_uri"],
                    "match_method": norm["match_method"],
                    "confidence": norm["confidence"],
                    "is_digital": norm["is_digital"],
                    "validated": True,
                }
            )
        else:
            unmatched.append(term)

    deduped = _dedupe_extracted(extracted)
    return {
        "source": "csv",
        "filename": filename,
        "rows_parsed": len(data_rows),
        "extracted_skills": deduped,
        "unmatched_terms": unmatched[:30],
        "message": (
            f"Parsed {len(data_rows)} row(s) from {filename}: "
            f"{len(deduped)} validated ESCO skill(s), {len(unmatched)} unmatched."
        ),
    }


def extract_skills_from_pdf(
    file_bytes: bytes,
    filename: str = "resume.pdf",
    dataset: EscoDataset | None = None,
) -> dict[str, Any]:
    """Extract text from an uploaded PDF using PyMuPDF/pdfplumber and match ESCO skills."""
    if len(file_bytes) > MAX_PDF_BYTES:
        raise ValueError("PDF file exceeds the 5 MB upload limit.")
    if not filename.lower().endswith(".pdf"):
        raise ValueError("Only .pdf files are supported.")

    tmp_path: str | None = None
    try:
        with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
            tmp.write(file_bytes)
            tmp_path = tmp.name
        text = extract_pdf_text(tmp_path)
    finally:
        if tmp_path:
            Path(tmp_path).unlink(missing_ok=True)

    if not text.strip():
        return {
            "source": "pdf_resume",
            "filename": filename,
            "extracted_skills": [],
            "unmatched_terms": [],
            "characters_read": 0,
            "message": (
                f"No selectable text was found in {filename}. "
                "If it is a scanned image PDF, please paste your skills using the Text tab."
            ),
        }

    result = extract_skills_from_text(text, source="pdf_resume", dataset=dataset)
    result["filename"] = filename
    result["characters_read"] = len(text)
    result["message"] = (
        f"Read {len(text):,} characters from {filename} and matched "
        f"{len(result['extracted_skills'])} validated ESCO skill(s)."
    )
    return result


async def extract_skills_from_project_link(
    url: str,
    dataset: EscoDataset | None = None,
) -> dict[str, Any]:
    """Extract verified skills from a public GitHub repository URL via the GitHub REST API."""
    cleaned_url = (url or "").strip()
    parsed = urlparse(cleaned_url)
    if parsed.scheme not in {"http", "https"} or not parsed.netloc:
        raise ValueError("Please enter a valid http:// or https:// project URL.")

    host = parsed.netloc.lower()
    if host not in {"github.com", "www.github.com"}:
        return {
            "source": "project_link",
            "url": cleaned_url,
            "extracted_skills": [],
            "unmatched_terms": [],
            "repo_metadata": None,
            "message": (
                "Automated skill extraction currently supports public GitHub repository URLs "
                "(e.g. https://github.com/owner/repo). For non-GitHub project links, paste your "
                "project tech stack using the Text tab."
            ),
        }

    match = _GITHUB_REPO_RE.match(parsed.path)
    if not match:
        raise ValueError("Expected a GitHub repository URL like https://github.com/owner/repo.")

    owner, repo = match.group(1), match.group(2)
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "DnyanSetu-AI"}
    if settings.github_token:
        headers["Authorization"] = f"Bearer {settings.github_token}"

    async with httpx.AsyncClient(timeout=12.0, headers=headers) as client:
        repo_resp = await client.get(f"https://api.github.com/repos/{owner}/{repo}")
        if repo_resp.status_code == 404:
            raise ValueError(f"GitHub repository '{owner}/{repo}' was not found or is private.")
        if repo_resp.status_code == 403:
            raise ValueError("GitHub API rate limit reached. Add GITHUB_TOKEN in backend/.env and retry.")
        repo_resp.raise_for_status()
        repo_data = repo_resp.json()

        langs_resp = await client.get(f"https://api.github.com/repos/{owner}/{repo}/languages")
        languages = list((langs_resp.json() or {}).keys()) if langs_resp.status_code == 200 else []

        readme_text = ""
        readme_resp = await client.get(f"https://api.github.com/repos/{owner}/{repo}/readme")
        if readme_resp.status_code == 200:
            readme_json = readme_resp.json()
            encoded = readme_json.get("content") or ""
            if encoded:
                try:
                    readme_text = base64.b64decode(encoded).decode("utf-8", errors="replace")[:6000]
                except Exception:
                    readme_text = ""

    topics = repo_data.get("topics") or []
    description = repo_data.get("description") or ""
    combined_parts = [
        ", ".join(languages),
        ", ".join(topics),
        description,
        readme_text,
    ]
    combined_text = "\n".join(part for part in combined_parts if part.strip())

    result = extract_skills_from_text(combined_text, source="github", dataset=dataset)
    result["url"] = cleaned_url
    result["repo_metadata"] = {
        "full_name": repo_data.get("full_name") or f"{owner}/{repo}",
        "description": description,
        "languages": languages,
        "topics": topics,
        "stars": repo_data.get("stargazers_count", 0),
    }
    result["message"] = (
        f"Analyzed GitHub repo '{owner}/{repo}' "
        f"({', '.join(languages[:5]) or 'no language breakdown'}) and found "
        f"{len(result['extracted_skills'])} validated ESCO skill(s)."
    )
    return result
