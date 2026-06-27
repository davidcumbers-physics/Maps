from __future__ import annotations

from pathlib import Path

from rich.console import Console
from rich.table import Table
import typer

from scan_renamer.config import AppConfig, load_config
from scan_renamer.names import load_expected_names
from scan_renamer.extractor import extract_fields
from scan_renamer.ocr import extract_text
from scan_renamer.renamer import apply_rename, plan_rename

app = typer.Typer(
    help="Read handwritten scans, extract name/date/title, and rename files.",
    no_args_is_help=True,
)
console = Console()

SUPPORTED_SUFFIXES = {".png", ".jpg", ".jpeg", ".tif", ".tiff", ".bmp", ".webp", ".pdf"}


def _iter_inputs(path: Path) -> list[Path]:
    if path.is_file():
        return [path]
    return sorted(
        candidate
        for candidate in path.iterdir()
        if candidate.is_file() and candidate.suffix.lower() in SUPPORTED_SUFFIXES
    )


def _process_file(
    source: Path,
    output_dir: Path,
    config: AppConfig,
    dry_run: bool,
    use_vision_fields: bool,
) -> tuple[str, str]:
    text = extract_text(
        source,
        backend_name=config.ocr_backend,
        preprocess=config.preprocess,
        vision_model=config.vision_model,
    )
    fields = extract_fields(
        text,
        config,
        image_path=str(source),
        prefer_vision=use_vision_fields,
    )
    if fields.confidence < config.min_confidence:
        return "skipped", f"low confidence ({fields.confidence:.0%})"

    plan = plan_rename(source, fields, output_dir, config)
    if dry_run:
        return "planned", str(plan.destination.name)

    apply_rename(plan, copy_instead_of_move=config.copy_instead_of_move)
    return "renamed", str(plan.destination.name)


@app.command()
def process(
    input_path: Path = typer.Argument(..., exists=True, help="Scan file or folder."),
    output: Path | None = typer.Option(
        None,
        "--output",
        "-o",
        help="Destination folder. Defaults to input folder.",
    ),
    config_path: Path | None = typer.Option(
        None,
        "--config",
        "-c",
        help="YAML config file for labels and filename template.",
    ),
    dry_run: bool = typer.Option(
        False,
        "--dry-run",
        help="Show planned filenames without writing files.",
    ),
    ocr: str | None = typer.Option(
        None,
        "--ocr",
        help="OCR backend: auto, tesseract, easyocr, or vision.",
    ),
    vision_fields: bool = typer.Option(
        False,
        "--vision-fields",
        help="Use OpenAI vision to extract name/date/title directly.",
    ),
    names_file: Path | None = typer.Option(
        None,
        "--names-file",
        help="Text file with one expected name per line for fuzzy matching.",
    ),
) -> None:
    """Process one or more scanned pages and rename them."""
    config = load_config(config_path)
    if ocr:
        config.ocr_backend = ocr
    if names_file:
        config.expected_names = load_expected_names(names_file, inline=config.expected_names)

    output_dir = output or (input_path if input_path.is_dir() else input_path.parent)
    files = _iter_inputs(input_path)
    if not files:
        console.print("[yellow]No supported scan files found.[/yellow]")
        raise typer.Exit(code=1)

    table = Table(title="Scan Renamer Results")
    table.add_column("Source")
    table.add_column("Status")
    table.add_column("Output")

    for source in files:
        try:
            status, detail = _process_file(
                source,
                output_dir,
                config,
                dry_run=dry_run,
                use_vision_fields=vision_fields,
            )
            table.add_row(source.name, status, detail)
        except Exception as exc:  # noqa: BLE001 - surface per-file failures in CLI
            table.add_row(source.name, "error", str(exc))

    console.print(table)


@app.command()
def transcribe(
    input_path: Path = typer.Argument(..., exists=True, help="Scan file."),
    config_path: Path | None = typer.Option(None, "--config", "-c"),
    ocr: str | None = typer.Option(None, "--ocr"),
) -> None:
    """Print OCR text for debugging."""
    config = load_config(config_path)
    if ocr:
        config.ocr_backend = ocr
    text = extract_text(
        input_path,
        backend_name=config.ocr_backend,
        preprocess=config.preprocess,
        vision_model=config.vision_model,
    )
    console.print(text)


if __name__ == "__main__":
    app()
