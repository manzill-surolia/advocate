# source/: original files

Put the **original, official** files here. Never edit them. The site's text in `content/` is extracted from these, so they are also the proof of where every word came from.

| Folder | What goes in it | Where to get it |
|---|---|---|
| `bnss/` | Bharatiya Nagarik Suraksha Sanhita, 2023 (Act 46 of 2023), **Hindi** text | BPRD (bprd.mha.gov.in), Gazette of India (egazette.gov.in) or India Code (indiacode.nic.in) |
| `crpc/` | Code of Criminal Procedure, 1973 (Act 2 of 1974), **Hindi** text, latest amended version | India Code, or Legislative Department (legislative.gov.in) Hindi publications |
| `mapping/` | BNSS ↔ CrPC correspondence table | BPRD "Comparison summary BNSS to CrPC" PDF (bprd.nic.in), or the MHA/NCRB tables |
| `bns/` | Bharatiya Nyaya Sanhita, 2023 (Act 45 of 2023), Hindi text. Kept for later (BNS ↔ IPC). | BPRD |
| `bsa/` | Bharatiya Sakshya Adhiniyam, 2023 (Act 47 of 2023), Hindi text. Kept for later (BSA ↔ Evidence Act). | BPRD |

## Rules

- **Official sources only.** Do not upload text from private publishers (Taxmann, Universal, etc.). Their Hindi translations are copyrighted.
- **Keep the original filename**, or name it like `bnss-2023-hindi-gazette.pdf`. For a file made of several parts, add `-part1`, `-part2`.
- **Note the source URL.** Add a line to the table below so each page on the site can link back to it.
- English versions are welcome too (`bnss-2023-english.pdf`). They help check the Hindi text but are not shown on the site.
- **File size:** GitHub's website upload (Add file → Upload files) takes files up to **25 MB**. Bigger files, like the 76 MB BNSS PDF, must be pushed with git (VS Code or GitHub Desktop), which allows up to 100 MB per file.

## Files uploaded

| File | Act | Source URL | Date downloaded | Text layer |
|---|---|---|---|---|
| `bnss/H2023-46.pdf` | भारतीय नागरिक सुरक्षा संहिता, 2023 (319 pages, Gazette pp. 155–473) | https://bprd.mha.gov.in/page/new_criminal_laws | 2026-10-19 | None. Needs OCR, see [docs/OCR-TEST.md](../docs/OCR-TEST.md) |
| `bns/H2023-45.pdf` | भारतीय न्याय संहिता, 2023 (145 pages) | https://bprd.mha.gov.in/page/new_criminal_laws | 2026-10-19 | None. Needs OCR |
| `bsa/H2023-47.pdf` | भारतीय साक्ष्य अधिनियम, 2023 (61 pages) | https://bprd.mha.gov.in/page/new_criminal_laws | 2026-10-19 | None. Needs OCR |

**Still needed:** the Hindi CrPC 1973 PDF (`crpc/`) and the BNSS ↔ CrPC correspondence table (`mapping/`).

**About these PDFs:** all three were made with "Microsoft Print to PDF", so their Hindi letters can't be copied or searched (only some digits survive). The searchable text is rebuilt with OCR. When you find an official copy whose Hindi text *can* be selected and copied in a PDF viewer, upload it too. It would save the OCR step.
