# Pamphlets

Print pieces for spreading the word: the owner hands the A4 to lawyers in person, and puts the pole poster and the A5 flyer up for the public, rural and low-income readers above all, so they can read their law before they go to a lawyer. Red and black, in Hindi, with a QR code to https://advocate.manzill.com/ and NALSA's free legal aid helpline, 15100 (checked on nalsa.gov.in). Every piece says what the number is: "मुफ़्त वकील और कानूनी सहायता, फ़ोन करें", NALSA's helpline (the user asked "what is 15100" on seeing the poster, 2026-12-11).

The PDFs are committed: on GitHub, Code → `print` → `out` → a file → "Download raw file".

| File | Size (trimmed) | For | What |
|---|---|---|---|
| `print/out/advocate-a4.pdf` | A4, 210 × 297 mm, 2 pages | Lawyers | Front: what the site has (40 Acts, new ↔ old with "क्या बदला", search in Hindi/Hinglish/English, linked words and sections, the AI सहायक, the official PDF's page, the connector), a QR code. Back: 17 everyday old → new sections, three steps, the helpline. |
| `print/out/advocate-pole-12x36.pdf` | 12 × 36 inches (304.8 × 914.4 mm) | The public, on a pole | "अपनी धारा समझें": three steps (scan, write or speak, read or listen), "वकील के पास जाने से पहले", a 22 cm QR code, the helpline. |
| `print/out/advocate-a5.pdf` | A5, 148 × 210 mm | The public, by hand | The poster's message on half a page. |

- **Bleed:** every page is 3 mm larger on each side than its trimmed size, with the black and the red bands running into it; type stays at least 8 mm inside the trim. Tell the printer: "3 mm bleed, trim to size".
- **Colour:** the PDFs are RGB (red `#d7192a`, black `#0b0b0b`). A press shop converts to CMYK; for a deep black ask for rich black, and for the red a proof first.
- **Type:** Noto Sans Devanagari, the site's own, embedded as TrueType (from `@fontsource`, not Google Fonts' variable font, which prints as Type 3 glyphs).
- **The pairs on the A4's back** come from the site's own pairing (`content/mapping/*.csv`): each old section is given with its main new section (IPC 498क → BNS 85, 86; IPC 376 → BNS 64, also 65 on the site). The sheet says the full pairing and changes are on the site.

## Building them

```sh
cd print && npm ci && npm run build   # print/out/*.pdf, with Chromium through the container's Playwright
npm run check                          # page sizes with bleed, and every QR code read back from a rendering
```

`print/` is outside the site's build; nothing in it is published on the site.
