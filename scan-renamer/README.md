# Scan Renamer

A small Python app that reads scanned handwritten pages, extracts **name**, **date**, and **title**, then saves copies with those values in the filename.

Example output:

```text
Jane Doe_2024-03-12_Field Trip Notes.pdf
```

## How it works

1. Load a scan (image or first page of a PDF).
2. Run OCR on the page.
3. Extract `name`, `date`, and `title` from labels like `Name:`, `Date:`, and `Title:`.
4. Build a safe filename from a template.
5. Copy or move the file to the output folder.

Handwriting is harder than printed text. This app supports three OCR backends:

| Backend | Best for | Notes |
| --- | --- | --- |
| `tesseract` | Printed or neat handwriting | Fast, local, needs Tesseract installed |
| `easyocr` | General handwriting | Better on messy handwriting, heavier install |
| `vision` | Difficult handwriting | Uses OpenAI vision, needs `OPENAI_API_KEY` |

For the best results on cursive or messy notes, use:

```bash
export OPENAI_API_KEY=sk-...
scan-renamer process ./scans --ocr vision --vision-fields
```

### Matching against a known name list

If you already know who might appear on the scans (for example a class roster), provide a list of expected names. The app will fuzzy-match OCR output to the closest name, which helps when handwriting is misread (`Jone Doe` → `Jane Doe`) or when the name appears without a clear `Name:` label.

```bash
scan-renamer process ./scans --names-file names.txt
```

Or in config:

```yaml
expected_names_file: names.txt
name_match_threshold: 0.72
```

Names file format: one name per line, `#` for comments.

## Install

```bash
cd scan-renamer
python -m venv .venv
source .venv/bin/activate
pip install -e .

# Optional extras
pip install -e ".[tesseract]"   # local OCR
pip install -e ".[easyocr]"     # better handwriting OCR
pip install -e ".[vision]"      # OpenAI vision OCR
pip install -e ".[pdf]"           # PDF input via poppler
pip install -e ".[all]"           # everything
```

System packages for PDF and Tesseract:

```bash
# Debian/Ubuntu
sudo apt-get install tesseract-ocr poppler-utils
```

## Usage

Process a folder of scans:

```bash
scan-renamer process ./incoming-scans --output ./renamed --dry-run
```

Preview OCR text from one file:

```bash
scan-renamer transcribe ./incoming-scans/page1.jpg
```

Use a config file to customize labels and filename format:

```bash
scan-renamer process ./incoming-scans -c config.example.yaml
```

### Typical workflow

1. Drop scans into an input folder.
2. Run with `--dry-run` and check the planned names.
3. Re-run without `--dry-run` to write renamed copies.
4. If names are wrong, adjust `field_labels` in your config or switch OCR backend.

## Configuration

Copy `config.example.yaml` and edit:

- `field_labels`: words to match near each field (`Name`, `Student`, etc.)
- `filename_template`: e.g. `{date}_{name}_{title}`
- `date_format`: e.g. `%d-%m-%Y`
- `copy_instead_of_move`: keep originals when `true`

## Limitations

- Accuracy depends on scan quality, handwriting legibility, and whether fields are labeled clearly.
- Unlabeled pages may guess title from the first line and date from the first date-like text.
- PDF support reads only the first page unless you split multi-page documents first.
- Very large batches with `easyocr` or `vision` can be slow.

## Development

```bash
pip install -e ".[dev]"
pytest
```
