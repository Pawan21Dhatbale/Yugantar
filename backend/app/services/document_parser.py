"""PDF upload validation and text extraction (PyMuPDF primary, pdfplumber fallback).

Security checks before parsing:
1. Non-empty file.
2. Max file size limit (default 5 MB from settings.max_upload_mb).
3. Optional MIME type allow-list (`application/pdf` or `application/octet-stream`).
4. `%PDF-` magic bytes check so renamed executables/images are rejected immediately.
"""

import io
import logging
from pathlib import Path

from app.core.config import settings

logger = logging.getLogger(__name__)

PDF_MAGIC_BYTES = b"%PDF-"
ALLOWED_PDF_MIME_TYPES = {"application/pdf", "application/x-pdf", "application/octet-stream"}


class DocumentValidationError(ValueError):
    """Raised when an uploaded file fails size, MIME, or magic-byte checks."""


class ScannedPDFError(ValueError):
    """Raised when a PDF contains no selectable text (e.g., scanned image-only PDF)."""


def validate_pdf_upload(
    data: bytes,
    *,
    filename: str = "upload.pdf",
    content_type: str | None = "application/pdf",
    max_bytes: int | None = None,
) -> None:
    """Validate raw PDF upload bytes before handing them to a parser."""
    limit = max_bytes if max_bytes is not None else settings.max_upload_bytes

    if not data:
        raise DocumentValidationError("Uploaded PDF file is empty.")

    if len(data) > limit:
        max_mb = round(limit / (1024 * 1024), 2)
        raise DocumentValidationError(f"PDF exceeds the maximum allowed size of {max_mb:g} MB.")

    if filename and not filename.lower().endswith(".pdf"):
        raise DocumentValidationError("Only .pdf files are supported.")

    if content_type:
        normalized_mime = content_type.split(";", 1)[0].strip().lower()
        if normalized_mime not in ALLOWED_PDF_MIME_TYPES:
            raise DocumentValidationError(
                f"Unsupported MIME type '{normalized_mime}'. Expected 'application/pdf'."
            )

    if not data.startswith(PDF_MAGIC_BYTES):
        raise DocumentValidationError("File content is not a valid PDF (missing %PDF- header).")


def extract_pdf_text_from_bytes(
    data: bytes,
    *,
    filename: str = "upload.pdf",
    content_type: str | None = "application/pdf",
    max_bytes: int | None = None,
) -> str:
    """Validate PDF bytes and extract text using PyMuPDF first, then pdfplumber."""
    validate_pdf_upload(data, filename=filename, content_type=content_type, max_bytes=max_bytes)

    text = ""
    pymupdf_error: Exception | None = None
    pdfplumber_error: Exception | None = None

    # Primary parser: PyMuPDF (fast, handles multi-column layouts well)
    try:
        import fitz

        with fitz.open(stream=data, filetype="pdf") as doc:
            text = "\n".join(page.get_text("text") for page in doc).strip()
    except Exception as exc:
        pymupdf_error = exc
        logger.warning("PyMuPDF failed to parse '%s': %s", filename, exc)

    if text:
        return text

    # Fallback parser: pdfplumber
    try:
        import pdfplumber

        with pdfplumber.open(io.BytesIO(data)) as pdf:
            text = "\n".join(page.extract_text() or "" for page in pdf.pages).strip()
    except Exception as exc:
        pdfplumber_error = exc
        logger.warning("pdfplumber failed to parse '%s': %s", filename, exc)

    if text:
        return text

    if pymupdf_error and pdfplumber_error:
        raise DocumentValidationError(
            f"Could not parse '{filename}'. The PDF may be corrupted or encrypted."
        )

    raise ScannedPDFError(
        f"No readable text found in '{filename}'. If this is a scanned/image-only PDF, "
        "please upload a text-selectable PDF or paste the text directly."
    )


def extract_pdf_text(file_path: str) -> str:
    """Convenience wrapper to extract PDF text from a local file path."""
    path = Path(file_path)
    if not path.exists():
        raise FileNotFoundError(f"PDF file not found: {file_path}")
    return extract_pdf_text_from_bytes(
        path.read_bytes(),
        filename=path.name,
        content_type="application/pdf",
    )
