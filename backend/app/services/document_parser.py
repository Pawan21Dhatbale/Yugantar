from pathlib import Path

def extract_pdf_text(file_path: str) -> str:
    """Extract text using PyMuPDF first, then pdfplumber as fallback."""
    path = Path(file_path)
    if path.suffix.lower() != ".pdf":
        raise ValueError("Only PDF files are supported.")
    try:
        import fitz
        with fitz.open(path) as doc:
            text = "\n".join(page.get_text("text") for page in doc)
        if text.strip():
            return text
    except Exception:
        pass
    import pdfplumber
    with pdfplumber.open(path) as pdf:
        return "\n".join(page.extract_text() or "" for page in pdf.pages)
