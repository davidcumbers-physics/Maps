from datetime import datetime

from scan_renamer.config import AppConfig
from scan_renamer.extractor import ExtractedFields, extract_fields_heuristic
from scan_renamer.renamer import build_filename, sanitize_component


def test_extract_labeled_fields():
    text = """
    Title: Field Trip Notes
    Name: Jane Doe
    Date: 12 March 2024
    """
    fields = extract_fields_heuristic(text, AppConfig())
    assert fields.name == "Jane Doe"
    assert fields.title == "Field Trip Notes"
    assert fields.date == datetime(2024, 3, 12)


def test_extract_unlabeled_date_and_title():
    text = """
    My Homework
    27/06/2025
    Name: Alex Smith
    """
    fields = extract_fields_heuristic(text, AppConfig())
    assert fields.name == "Alex Smith"
    assert fields.title == "My Homework"
    assert fields.date == datetime(2025, 6, 27)


def test_build_filename():
    fields = ExtractedFields(
        name="Jane Doe",
        title="Essay One",
        date=datetime(2024, 3, 12),
    )
    filename = build_filename(fields, AppConfig(), ".pdf")
    assert filename == "Jane Doe_2024-03-12_Essay One.pdf"


def test_sanitize_component():
    assert sanitize_component('John/Doe: test', "unknown") == "JohnDoe test"
