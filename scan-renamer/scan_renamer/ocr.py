from __future__ import annotations

import base64
import io
import os
from abc import ABC, abstractmethod
from pathlib import Path

from PIL import Image

from scan_renamer.preprocess import preprocess_for_ocr


class OcrBackend(ABC):
    @abstractmethod
    def read_text(self, image: Image.Image) -> str:
        raise NotImplementedError


class TesseractBackend(OcrBackend):
    def __init__(self) -> None:
        try:
            import pytesseract
        except ImportError as exc:
            raise RuntimeError(
                "pytesseract is not installed. Run: pip install 'scan-renamer[tesseract]'"
            ) from exc
        self._pytesseract = pytesseract

    def read_text(self, image: Image.Image) -> str:
        return self._pytesseract.image_to_string(image).strip()


class EasyOcrBackend(OcrBackend):
    def __init__(self) -> None:
        try:
            import easyocr
        except ImportError as exc:
            raise RuntimeError(
                "easyocr is not installed. Run: pip install 'scan-renamer[easyocr]'"
            ) from exc
        self._reader = easyocr.Reader(["en"], gpu=False)

    def read_text(self, image: Image.Image) -> str:
        import numpy as np

        array = np.array(image)
        lines = self._reader.readtext(array, detail=0, paragraph=True)
        if isinstance(lines, list):
            return "\n".join(str(line) for line in lines).strip()
        return str(lines).strip()


class VisionBackend(OcrBackend):
    def __init__(self, model: str = "gpt-4o-mini") -> None:
        if not os.environ.get("OPENAI_API_KEY"):
            raise RuntimeError(
                "OPENAI_API_KEY is required for the vision backend."
            )
        try:
            from openai import OpenAI
        except ImportError as exc:
            raise RuntimeError(
                "openai is not installed. Run: pip install 'scan-renamer[vision]'"
            ) from exc
        self._client = OpenAI()
        self._model = model

    def read_text(self, image: Image.Image) -> str:
        buffer = io.BytesIO()
        image.save(buffer, format="PNG")
        encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
        response = self._client.chat.completions.create(
            model=self._model,
            messages=[
                {
                    "role": "user",
                    "content": [
                        {
                            "type": "text",
                            "text": (
                                "Transcribe all handwritten and printed text on this scanned page. "
                                "Preserve line breaks. Return only the transcription."
                            ),
                        },
                        {
                            "type": "image_url",
                            "image_url": {"url": f"data:image/png;base64,{encoded}"},
                        },
                    ],
                }
            ],
            temperature=0,
        )
        return (response.choices[0].message.content or "").strip()


def resolve_backend(name: str, vision_model: str = "gpt-4o-mini") -> OcrBackend:
    normalized = name.lower()
    if normalized == "auto":
        if os.environ.get("OPENAI_API_KEY"):
            return VisionBackend(model=vision_model)
        try:
            import easyocr  # noqa: F401

            return EasyOcrBackend()
        except ImportError:
            return TesseractBackend()
    if normalized == "vision":
        return VisionBackend(model=vision_model)
    if normalized == "easyocr":
        return EasyOcrBackend()
    if normalized == "tesseract":
        return TesseractBackend()
    raise ValueError(f"Unknown OCR backend: {name}")


def load_page_image(path: Path, preprocess: bool = True) -> Image.Image:
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        try:
            from pdf2image import convert_from_path
        except ImportError as exc:
            raise RuntimeError(
                "pdf2image is required for PDF input. Run: pip install 'scan-renamer[pdf]'"
            ) from exc
        pages = convert_from_path(str(path), first_page=1, last_page=1)
        if not pages:
            raise ValueError(f"No pages found in PDF: {path}")
        image = pages[0]
    else:
        image = Image.open(path)
    image = image.convert("RGB")
    if preprocess:
        image = preprocess_for_ocr(image)
    return image


def extract_text(path: Path, backend_name: str, preprocess: bool, vision_model: str) -> str:
    backend = resolve_backend(backend_name, vision_model=vision_model)
    image = load_page_image(path, preprocess=preprocess)
    return backend.read_text(image)
