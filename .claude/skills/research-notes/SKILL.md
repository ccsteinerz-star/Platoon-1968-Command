---
name: research-notes
description: Read the Vietnam field manuals in docs/references and turn them into short notes the game can use.
---
# Research notes
- The PDFs are huge. Never read them directly (they are denied in settings). Extract text with `pdftotext -layout file.pdf out.txt` into the scratchpad, then read only the parts you need with offsets.
- Scans with no text layer cannot be read yet (no OCR installed); say so in `docs/references/NOTES.md` rather than guessing.
- Write findings to `docs/references/NOTES.md` (coverage table plus findings) and the game-facing summary to `docs/DOCTRINE_NOTES.md` (our side) or `docs/ENEMY_NOTES.md` (VC/NVA).
- Each finding: the fact, the source file and page, and how the game uses it. Mark anything not in a source as an ASSUMPTION.
- Real numbers beat invented ones (Dylan: "try to find sources"). If no source exists, say so.
