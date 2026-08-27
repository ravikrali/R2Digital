# R2 Digital — Brand Kit

Single source of truth for the R2 identity and design system. Start here.

## What's here

- **`tokens.css`** — import first. All colors, type, spacing, radius, shadow, and
  motion as CSS variables, plus light + dark themes and a base reset.
- **`R2-Design-System.md`** — the full written spec (intent behind every token,
  logo usage, component rules, website guidance).
- **`components-starter.html`** — live reference: nav, buttons, cards, chips, inputs,
  type scale, palette, and a working light/dark toggle. Open in a browser.
- **`logo/`** — production logo assets (SVG):
  - `R2-logomark-animated.svg` — hero (orbit + breathing glow)
  - `R2-logomark-static.svg` — print / PDF / email
  - `R2-icon-square.svg` — app icon / avatar
  - `R2-lockup-horizontal.svg` — icon + "R2 Digital" wordmark
  - `R2-favicon.svg` — 64px browser tab
  - `R2-wordmark-badge.svg` — **secondary logo**, "R2 / DIGITAL" in Orbitron (animated glow)
  - `R2-wordmark-badge-static.svg` — secondary logo, static

## Locked decisions (v1)

- Primary logo: orbital logomark (white ring, orange core, signal paths, orbiting satellites)
- Secondary logo: wordmark badge — "R2 / DIGITAL" set in **Orbitron Bold**, ink on the breathing glow badge (logo-only; not a brand-wide font)
- Ink `#002346` · Accent `#A64312` (→ `#C04F15` on dark)
- Type: Space Grotesk (display) + Inter (body)
- Ship light + dark themes; drive via `data-theme` on `<html>`

## Quick start

```html
<html lang="en" data-theme="light">
  <head>
    <link rel="stylesheet" href="brand/tokens.css">
    <link rel="icon" href="brand/logo/R2-favicon.svg" type="image/svg+xml">
  </head>
```

Then build components against the semantic tokens (`--bg`, `--surface`, `--text`,
`--accent`, …). Toggle theme with:
`document.documentElement.dataset.theme = 'dark'`.

## Production notes

- Self-host Space Grotesk + Inter for production (replace the `@import` in tokens.css).
- Inline the animated logo SVG in the hero so its animation runs.
- For print handoff, request logo files with the wordmark converted to outlines.
