from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import yaml


DEFAULT_FIELD_LABELS = {
    "name": ["name", "student", "author", "signed"],
    "date": ["date", "dated", "submitted"],
    "title": ["title", "subject", "topic", "re", "heading"],
}


@dataclass
class AppConfig:
    """Runtime configuration for field extraction and renaming."""

    field_labels: dict[str, list[str]] = field(default_factory=lambda: dict(DEFAULT_FIELD_LABELS))
    filename_template: str = "{name}_{date}_{title}"
    date_format: str = "%Y-%m-%d"
    ocr_backend: str = "auto"
    vision_model: str = "gpt-4o-mini"
    min_confidence: float = 0.35
    preprocess: bool = True
    copy_instead_of_move: bool = True
    unknown_token: str = "unknown"

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "AppConfig":
        labels = dict(DEFAULT_FIELD_LABELS)
        if "field_labels" in data:
            labels.update(data["field_labels"])
        return cls(
            field_labels=labels,
            filename_template=data.get("filename_template", "{name}_{date}_{title}"),
            date_format=data.get("date_format", "%Y-%m-%d"),
            ocr_backend=data.get("ocr_backend", "auto"),
            vision_model=data.get("vision_model", "gpt-4o-mini"),
            min_confidence=float(data.get("min_confidence", 0.35)),
            preprocess=bool(data.get("preprocess", True)),
            copy_instead_of_move=bool(data.get("copy_instead_of_move", True)),
            unknown_token=data.get("unknown_token", "unknown"),
        )


def load_config(path: Path | None) -> AppConfig:
    if path is None:
        return AppConfig()
    with path.open(encoding="utf-8") as handle:
        data = yaml.safe_load(handle) or {}
    return AppConfig.from_dict(data)
