from app.services.skill_extractor import (
    extract_skills_from_csv,
    extract_skills_from_pdf,
    extract_skills_from_text,
)


def test_extract_skills_from_free_text():
    text = (
        "I have experience in Python Programming, SQL, Database Management, "
        "Machine Learning, HTML, CSS and JavaScript."
    )
    res = extract_skills_from_text(text, source="text")
    names = {s["name"].lower() for s in res["extracted_skills"]}
    assert "python (computer programming)" in names
    assert "sql" in names
    assert "database management systems" in names
    assert "machine learning" in names
    assert "use markup languages" in names
    assert "css" in names
    assert "javascript" in names


def test_extract_skills_from_csv_with_header():
    csv_bytes = (
        "skill,level\n"
        "Python Programming,4\n"
        "SQL,3\n"
        "Machine Learning,3\n"
        "UnknownCustomXYZ,1\n"
    ).encode("utf-8")
    res = extract_skills_from_csv(csv_bytes, filename="my_skills.csv")
    names = {s["name"].lower() for s in res["extracted_skills"]}
    assert "python (computer programming)" in names
    assert "sql" in names
    assert "machine learning" in names
    assert "UnknownCustomXYZ" in res["unmatched_terms"]


def test_extract_skills_from_csv_without_header_comma_list():
    csv_bytes = b"HTML, CSS, JavaScript, PostgreSQL"
    res = extract_skills_from_csv(csv_bytes, filename="list.csv")
    names = {s["name"].lower() for s in res["extracted_skills"]}
    assert "use markup languages" in names
    assert "css" in names
    assert "javascript" in names
    assert "postgresql" in names


def test_extract_skills_from_pdf_validates_extension():
    try:
        extract_skills_from_pdf(b"not a pdf", filename="notes.txt")
        assert False, "Expected ValueError for non-PDF filename"
    except ValueError as exc:
        assert ".pdf" in str(exc).lower()
