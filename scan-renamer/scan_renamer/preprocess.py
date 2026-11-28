from __future__ import annotations

from PIL import Image, ImageEnhance, ImageFilter, ImageOps


def preprocess_for_ocr(image: Image.Image) -> Image.Image:
    """Improve scan contrast for OCR without OpenCV."""
    gray = ImageOps.grayscale(image)
    enhanced = ImageEnhance.Contrast(gray).enhance(1.8)
    sharpened = enhanced.filter(ImageFilter.SHARPEN)
    return sharpened.convert("RGB")
