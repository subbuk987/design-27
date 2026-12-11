# Logo eval fixtures

- `latin-basic.ttf`: Inter Bold, subset to A-Z, a-z, 0-9 and space (no accents). Made with the Google Fonts `text=` parameter.
- `latin-accents.ttf`: Inter Bold, the same set plus é è É Ü ü ï ö Ö ä á ñ ç (composite accented glyphs).
- Both fonts: Copyright 2020 The Inter Project Authors, SIL Open Font License 1.1 (full text in `OFL.txt`).
- `bad-logo.svg`: fails the L10 hygiene lint on purpose (no viewBox, no title, live text, filter, non-uniform scale, off-grid coordinates).
