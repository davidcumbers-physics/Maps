from scan_renamer.names import load_expected_names, match_expected_name


def test_match_exact_name():
    matched, score, source = match_expected_name(
        "Jane Doe",
        "Name: Jane Doe",
        ["Jane Doe", "Alex Smith"],
    )
    assert matched == "Jane Doe"
    assert score >= 0.9
    assert source == "labeled"


def test_match_ocr_typo():
    matched, score, _source = match_expected_name(
        "Jone Doe",
        "Name: Jone Doe",
        ["Jane Doe", "Alex Smith"],
        threshold=0.7,
    )
    assert matched == "Jane Doe"
    assert score >= 0.7


def test_match_name_from_body_text():
    matched, score, source = match_expected_name(
        None,
        "Field trip notes\nAlex Smith\n12 March 2024",
        ["Jane Doe", "Alex Smith"],
        threshold=0.7,
    )
    assert matched == "Alex Smith"
    assert score >= 0.7
    assert source == "text"


def test_load_names_file(tmp_path):
    path = tmp_path / "names.txt"
    path.write_text("Jane Doe\n# comment\nAlex Smith\n", encoding="utf-8")
    names = load_expected_names(path)
    assert names == ["Jane Doe", "Alex Smith"]
