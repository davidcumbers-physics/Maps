from __future__ import annotations

import re
import shutil
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

from scan_renamer.config import AppConfig
from scan_renamer.extractor import ExtractedFields


INVALID_FILENAME_CHARS = re.compile(r'[<>:"/\\|?*\x00-\x1f]')
WHITESPACE = re.compile(r"\s+")


@dataclass
class RenamePlan:
    source: Path
    destination: Path
    fields: ExtractedFields


def sanitize_component(value: str, fallback: str) -> str:
    cleaned = INVALID_FILENAME_CHARS.sub("", value)
    cleaned = WHITESPACE.sub(" ", cleaned).strip(" .")
    return cleaned or fallback


def format_date(value: datetime | None, date_format: str, fallback: str) -> str:
    if value is None:
        return fallback
    return value.strftime(date_format)


def build_filename(fields: ExtractedFields, config: AppConfig, extension: str) -> str:
    name = sanitize_component(fields.name or "", config.unknown_token)
    title = sanitize_component(fields.title or "", config.unknown_token)
    date_value = format_date(fields.date, config.date_format, config.unknown_token)
    stem = config.filename_template.format(
        name=name,
        date=date_value,
        title=title,
    )
    stem = sanitize_component(stem, config.unknown_token)
    return f"{stem}{extension}"


def unique_destination(path: Path) -> Path:
    if not path.exists():
        return path
    stem = path.stem
    suffix = path.suffix
    counter = 2
    while True:
        candidate = path.with_name(f"{stem}_{counter}{suffix}")
        if not candidate.exists():
            return candidate
        counter += 1


def plan_rename(source: Path, fields: ExtractedFields, output_dir: Path, config: AppConfig) -> RenamePlan:
    filename = build_filename(fields, config, source.suffix.lower())
    destination = unique_destination(output_dir / filename)
    return RenamePlan(source=source, destination=destination, fields=fields)


def apply_rename(plan: RenamePlan, copy_instead_of_move: bool) -> None:
    plan.destination.parent.mkdir(parents=True, exist_ok=True)
    if copy_instead_of_move:
        shutil.copy2(plan.source, plan.destination)
    else:
        shutil.move(str(plan.source), str(plan.destination))
