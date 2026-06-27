from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from dateutil import parser as date_parser

from scan_renamer.config import AppConfig
from scan_renamer.names import match_expected_name


@dataclass
class ExtractedFields:
    name: str | None = None
    date: datetime | None = None
    title: str | None = None
    raw_text: str = ""
    confidence: float = 0.0
    source: str = "heuristic"


LABEL_PATTERN = re.compile(
    r"^\s*(?P<label>[A-Za-z][A-Za-z .'/&-]{0,30})\s*[:.\-]\s*(?P<value>.+?)\s*$"
)
DATE_CANDIDATE = re.compile(
    r"\b(?:\d{1,2}[/\-.]\d{1,2}[/\-.]\d{2,4}|\d{4}[/\-.]\d{1,2}[/\-.]\d{1,2}|"
    r"\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{2,4})\b"
)


def _normalize_label(label: str) -> str:
    return re.sub(r"\s+", " ", label.strip().lower())


def _label_matches(label: str, aliases: list[str]) -> bool:
    normalized = _normalize_label(label)
    return any(alias in normalized for alias in aliases)


def _parse_date(value: str) -> datetime | None:
    value = value.strip()
    if not value:
        return None
    try:
        return date_parser.parse(value, dayfirst=True, fuzzy=True)
    except (ValueError, OverflowError, TypeError):
        return None


def _clean_value(value: str) -> str:
    return re.sub(r"\s+", " ", value.strip(" .,:;-"))


def extract_fields_heuristic(text: str, config: AppConfig) -> ExtractedFields:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    result = ExtractedFields(raw_text=text, source="heuristic")

    for line in lines:
        match = LABEL_PATTERN.match(line)
        if not match:
            continue
        label = match.group("label")
        value = _clean_value(match.group("value"))
        if not value:
            continue
        if result.name is None and _label_matches(label, config.field_labels["name"]):
            result.name = value
        elif result.date is None and _label_matches(label, config.field_labels["date"]):
            result.date = _parse_date(value)
        elif result.title is None and _label_matches(label, config.field_labels["title"]):
            result.title = value

    if result.date is None:
        for line in lines:
            date_match = DATE_CANDIDATE.search(line)
            if date_match:
                parsed = _parse_date(date_match.group(0))
                if parsed:
                    result.date = parsed
                    break

    if result.title is None and lines:
        for line in lines[:3]:
            if LABEL_PATTERN.match(line):
                continue
            if DATE_CANDIDATE.search(line):
                continue
            if len(line) >= 4:
                result.title = _clean_value(line)
                break

    result = _apply_expected_names(result, config)
    found = sum(1 for value in (result.name, result.date, result.title) if value)
    result.confidence = found / 3
    return result


def _apply_expected_names(result: ExtractedFields, config: AppConfig) -> ExtractedFields:
    if not config.expected_names:
        return result
    matched_name, score, _source = match_expected_name(
        result.name,
        result.raw_text,
        config.expected_names,
        threshold=config.name_match_threshold,
    )
    if matched_name:
        result.name = matched_name
        if score >= config.name_match_threshold:
            result.confidence = max(result.confidence, 0.5)
    return result


def extract_fields_vision(image_path: str, config: AppConfig) -> ExtractedFields:
    if not os.environ.get("OPENAI_API_KEY"):
        raise RuntimeError("OPENAI_API_KEY is required for vision field extraction.")

    from openai import OpenAI
    from scan_renamer.ocr import load_page_image

    image = load_page_image(Path(image_path), preprocess=config.preprocess)
    buffer = __import__("io").BytesIO()
    image.save(buffer, format="PNG")
    encoded = __import__("base64").b64encode(buffer.getvalue()).decode("ascii")

    names_hint = ""
    if config.expected_names:
        joined = ", ".join(config.expected_names)
        names_hint = (
            f" The writer's name is likely one of these known people: {joined}. "
            "Choose the closest match when handwriting is unclear."
        )
    prompt = (
        "Read this scanned handwritten page and return JSON with keys "
        '"name", "date", and "title". '
        "Use null when a field is missing. "
        'Date should be ISO format YYYY-MM-DD when possible.'
        f"{names_hint} "
        "Return only JSON."
    )
    client = OpenAI()
    response = client.chat.completions.create(
        model=config.vision_model,
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:image/png;base64,{encoded}"},
                    },
                ],
            }
        ],
        temperature=0,
        response_format={"type": "json_object"},
    )
    payload = json.loads(response.choices[0].message.content or "{}")
    parsed_date = _parse_date(payload.get("date") or "") if payload.get("date") else None
    result = ExtractedFields(
        name=_clean_value(payload["name"]) if payload.get("name") else None,
        date=parsed_date,
        title=_clean_value(payload["title"]) if payload.get("title") else None,
        raw_text=json.dumps(payload),
        confidence=0.9,
        source="vision",
    )
    return _apply_expected_names(result, config)


def extract_fields(
    text: str,
    config: AppConfig,
    image_path: str | None = None,
    prefer_vision: bool = False,
) -> ExtractedFields:
    if prefer_vision and image_path and os.environ.get("OPENAI_API_KEY"):
        return extract_fields_vision(image_path, config)
    return extract_fields_heuristic(text, config)
