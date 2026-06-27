from __future__ import annotations

import re
from difflib import SequenceMatcher
from pathlib import Path


def _normalize_name(value: str) -> str:
    cleaned = re.sub(r"[^a-z0-9\s]", "", value.lower())
    return re.sub(r"\s+", " ", cleaned).strip()


def load_expected_names(path: Path | None, inline: list[str] | None = None) -> list[str]:
    names: list[str] = []
    if inline:
        names.extend(inline)
    if path is not None:
        with path.open(encoding="utf-8") as handle:
            for line in handle:
                candidate = line.strip()
                if candidate and not candidate.startswith("#"):
                    names.append(candidate)
    seen: set[str] = set()
    unique: list[str] = []
    for name in names:
        key = _normalize_name(name)
        if key and key not in seen:
            seen.add(key)
            unique.append(name.strip())
    return unique


def _similarity(left: str, right: str) -> float:
    if not left or not right:
        return 0.0
    return SequenceMatcher(None, left, right).ratio()


def _best_match(candidate: str, expected_names: list[str]) -> tuple[str | None, float]:
    normalized = _normalize_name(candidate)
    if not normalized:
        return None, 0.0

    best_name: str | None = None
    best_score = 0.0
    for expected in expected_names:
        expected_norm = _normalize_name(expected)
        if not expected_norm:
            continue
        if expected_norm in normalized or normalized in expected_norm:
            score = 0.95
        else:
            score = _similarity(normalized, expected_norm)
        if score > best_score:
            best_name = expected
            best_score = score
    return best_name, best_score


def match_expected_name(
    raw_name: str | None,
    ocr_text: str,
    expected_names: list[str],
    threshold: float = 0.72,
) -> tuple[str | None, float, str]:
    """Return canonical name, score, and how it was matched."""
    if not expected_names:
        return raw_name, 1.0 if raw_name else 0.0, "none"

    candidates: list[str] = []
    if raw_name:
        candidates.append(raw_name)
    candidates.extend(line.strip() for line in ocr_text.splitlines() if line.strip())

    best_name: str | None = None
    best_score = 0.0
    best_source = "none"
    for candidate in candidates:
        matched, score = _best_match(candidate, expected_names)
        if matched and score > best_score:
            best_name = matched
            best_score = score
            best_source = "labeled" if candidate == raw_name else "text"

    if best_name and best_score >= threshold:
        return best_name, best_score, best_source
    return raw_name, best_score, "unmatched"
