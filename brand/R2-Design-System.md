# R2 Digital — Design System

**Version 1.0 · Source of truth for all R2 brand and product work.**
Everything the website, decks, PDFs, and app UI should draw from lives here. The
machine-readable version of these decisions is `tokens.css` — import that and build
against the variables; this document explains the intent behind them.

---

## 1. Brand at a glance

R2 Digital is a network of highly specialized technologists who converge to deliver
AI, data, and modern enterprise architecture for enterprise clients. The brand voice
is **precise, confident, and quietly futuristic** — elegant and modern, never loud.

- **Name in use:** R2 Digital (full legal: R2 Digital LLC)
- **Tagline lockup:** AI TRANSFORMATION - STRATEGY - DELIVERY
- **Personality:** intelligent, calm, engineered, trustworthy
- **Look & feel:** simple, elegant, modern-futuristic; generous whitespace; one warm accent against cool ink

---

## 2. Logo

The identity is the **orbital logomark**: a white ring and orange intelligence core,
crossed by three diagonal signal paths, with two orange satellites orbiting the ring.
Two motion behaviors are built in: satellites **orbit** (16s) and the outer glow
**breathes** (7s). Both respect `prefers-reduced-motion`.

**Files** (`brand/logo/`):

| File | Use |
|---|---|
| `R2-logomark-animated.svg` | Hero / web — orbit + breathing glow |
| `R2-logomark-static.svg` | Print, PDF, email, anywhere motion isn't wanted |
| `R2-icon-square.svg` | App icon, avatar, favicon source (square) |
| `R2-lockup-horizontal.svg` | Header / footer / signature — icon + "R2 Digital" wordmark |
| `R2-favicon.svg` | Simplified 64px browser-tab mark |
| `R2-wordmark-badge.svg` | **Secondary logo** — "R2 / DIGITAL" wordmark, breathing glow (animated) |
| `R2-wordmark-badge-static.svg` | Secondary logo, static |

**Secondary logo.** A typographic alternate for calmer, text-forward contexts
(documents, letterheads, dense UI, small placements) where the orbital mark is too
much. Same ink `#002346` badge and 7s breathing glow, with "R2" over "DIGITAL" set in
**Orbitron Bold**. It's monochrome by design (no orange). Orbitron is used *only* in
this logo — it is not a brand-wide font; Space Grotesk remains the display type.

**Clear space:** at least half the white ring's diameter on all sides.
**Do:** keep the orange core + satellites as the only accent; place on plain light,
plain dark, or muted imagery; use the square icon for avatars and the full badge for
hero moments. **Don't:** recolor the core/satellites, stretch or rotate the badge,
add shadows/outlines, or re-type the wordmark (use the supplied lockup).

The wordmark is set in **Space Grotesk 700**; the tagline in Space Grotesk 500,
letter-spaced. For print handoff, request a version with the wordmark outlined.

---

## 3. Color

The palette is pulled directly from the logomark so brand and logo never drift.

### Core (from the logo)

| Token | Hex | Role |
|---|---|---|
| `--r2-ink` | `#002346` | Primary ink, dark surfaces |
| `--r2-orange` | `#A64312` | Primary accent (light mode) |
| `--r2-orange-bright` | `#C04F15` | Accent on dark surfaces |
| `--r2-steel` | `#47698A` | Muted text, secondary |
| `--r2-mist` | `#9BACBD` | Subtle text, dividers on dark |
| `--r2-silver` | `#D3DBE4` | Light gradient midtone |

### Neutral scale (cool)
`--ink-900 #002346` · `--ink-800 #062F55` · `--ink-700 #0E3D67` · `--ink-600 #1C5077`
· `--ink-500 #47698A` · `--ink-400 #74899F` · `--ink-300 #9BACBD` · `--ink-200 #C2CDD9`
· `--ink-100 #DCE3EB` · `--ink-050 #EDF0F5` · `--paper #F5F7FA` · `--white #FFFFFF`

### Accent scale
`--orange-700 #6E2A08` · `--orange-600 #8A3810` · `--orange-500 #A64312`
· `--orange-400 #C04F15` · `--orange-300 #D9713F` · `--orange-100 #F2DFD4`

### Semantic (use these in components, not raw hex)

| Semantic | Light | Dark |
|---|---|---|
| `--bg` | `#EDF0F5` | `#00162C` |
| `--surface` | `#FFFFFF` | `#002346` |
| `--surface-alt` | `#F5F7FA` | `#052C52` |
| `--text` | `#002346` | `#E8EFF7` |
| `--text-muted` | `#47698A` | `#9BACBD` |
| `--border` | `#DFE5EE` | `#123A5E` |
| `--accent` | `#A64312` | `#C04F15` |
| `--accent-hover` | `#8A3810` | `#D9713F` |
| `--link` | `#8A3810` | `#C04F15` |

**Accessibility:** ink `#002346` on `#EDF0F5` clears AA comfortably (14:1), and white on
`--accent` clears it in both themes (6.1:1 light, 4.8:1 dark) — so accent fills always
take white text, never ink.

The accent is deep enough that it does **not** hold AA as small text against its own
background in either theme. Step one along the ramp for text:

| Context | Accent (fills, borders, icons, large type) | Small text / links |
|---|---|---|
| Light | `--orange-500` `#A64312` | `--orange-600` `#8A3810` |
| Dark | `--orange-400` `#C04F15` (3.8:1 — AA-large and UI only) | `--orange-300` `#D9713F` (5.5:1) |

`--link` is already wired this way in both themes. `#C04F15` cannot reach 4.5:1 on any
dark background — pure black tops out at 4.4:1 — so treat it as a graphic colour there,
not a body-text colour.

**Usage ratio:** roughly 70% neutral surface, 20% ink, 10% accent. Orange is a signal,
not a background.

---

## 4. Typography

- **Display / headings:** Space Grotesk (500, 600, 700) — geometric, futuristic.
- **Body / UI:** Inter (300–600) — clean, legible on screen and in print.
- **Mono (code/data):** `ui-monospace` stack.

**Fluid scale** (`--step--2` … `--step-6`, 1.20 ratio, clamped 320→1240px) plus
`--display` for hero headlines. Headings use tight leading (`1.08`) and `-0.02em`
tracking; body uses `1.6` leading. Eyebrows: Space Grotesk 600, uppercase, `0.18em`
tracking, in `--accent`.

Pairing rule: never more than two families on a surface. Numbers and short labels can
take Space Grotesk for a technical feel; long-form copy stays in Inter.

---

## 5. Spacing, radius, elevation

- **Spacing** — 4px base scale `--space-1..10` (4, 8, 12, 16, 24, 32, 48, 64, 96, 128).
  Section vertical rhythm: `--space-8`→`--space-9`. Card padding: `--space-5`→`--space-6`.
- **Radius** — `sm 8` (inputs), `md 12` (buttons), `lg 18` (cards), `xl 28` (panels),
  `badge 32` (matches the logo corner), `pill 999`.
- **Shadows** — cool-tinted `--shadow-xs..lg` plus `--shadow-accent` for accent CTAs.
  Keep elevation subtle; the brand reads flat and precise.
- **Layout** — `--container 1180px`, `--container-narrow 760px`, fluid `--gutter`.

---

## 6. Motion

| Token | Value | Use |
|---|---|---|
| `--dur-fast` | 150ms | hovers, small state changes |
| `--dur-base` | 240ms | most transitions |
| `--dur-slow` | 360ms | panels, page-level |
| `--ease-standard` | `cubic-bezier(.2,0,.2,1)` | default |
| `--ease-breathe` | `cubic-bezier(.45,0,.55,1)` | logo glow, ambient loops |
| `--motion-orbit` | 16s | logomark satellites |
| `--motion-breathe` | 7s | logomark glow |

The brand's signature motion is **slow and ambient** (orbit, breathe). UI interactions
are **quick and crisp**. Everything degrades to no-motion under `prefers-reduced-motion`.

---

## 7. Components (baseline)

Built and demonstrated in `components-starter.html`. All bind to semantic tokens, so
they theme automatically.

- **Buttons** — `primary` (solid `--accent`, white text, `--radius-md`), `ghost`
  (transparent, `--border-strong` outline, `--text`), `link`. Focus uses `--focus-ring`.
- **Links** — `--link` / `--link-hover`, arrow affordance for "learn more".
- **Cards** — `--surface`, `1px --border`, `--radius-lg`, `--shadow-xs`, lift to
  `--shadow-md` on hover. Numbered `eyebrow` for feature lists.
- **Chips / tags** — pill, `--accent-wash` background, accent text; for status/domains.
- **Nav** — transparent over hero, `--surface` on scroll; icon lockup left, links right,
  theme toggle. Mobile: collapse to a sheet.
- **Inputs** — `--surface`, `1px --border`, `--radius-sm`, focus ring; label in
  `--text`, help in `--text-muted`.
- **Section** — eyebrow → H2 → lede, then content; consistent vertical rhythm.

---

## 8. Website guidance (for the build)

- **Structure:** Home (hero + capabilities + how-the-network-works + proof + CTA),
  Services/Capabilities, The Network, Insights/Blog, About, Contact.
- **Domains to feature:** AI Solutions, Workflow Automation, Modern Enterprise
  Architecture, Knowledge Management, Data Management, Cloud for AI, Data Quality,
  Data Governance, Data Security, Analytics, Metadata.
- **Hero:** dark ink section, animated logomark, Space Grotesk headline, one accent CTA.
- **Dark mode:** ship both themes; dark is the marketing/hero look, light is the
  document/reading look. Drive via `data-theme` on `<html>` (see tokens.css).
- **Reuse the blog work:** the prior "R2 Data Vision" posts can be restyled onto these
  tokens for the Insights section.
- **Performance:** self-host fonts for production (swap the `@import` in tokens.css),
  inline the logo SVG for the hero so its animation runs.

---

## 9. File inventory (`brand/`)

```
brand/
├── tokens.css                    ← import first; all variables + base reset
├── R2-Design-System.md           ← this document
├── components-starter.html       ← live component + theme reference
├── README.md                     ← asset index & quick start
└── logo/
    ├── R2-logomark-animated.svg
    ├── R2-logomark-static.svg
    ├── R2-icon-square.svg
    ├── R2-lockup-horizontal.svg
    └── R2-favicon.svg
```

Exploration files (kept for reference, not part of the system):
`R2-Brand-Exploration.html`, `R2-Logo-and-Palette-v2.html`, `R2-Logo-Suite.html`,
`R2-Simple-Logo.html`, `R2-HubSpark-Variations.html`, `R2-Core-Badges.html`,
`R2-Logo-Sheet.html`.

---

## 10. Quick start

```html
<!doctype html>
<html lang="en" data-theme="light">
  <head>
    <link rel="stylesheet" href="brand/tokens.css">
    <link rel="icon" href="brand/logo/R2-favicon.svg" type="image/svg+xml">
  </head>
  <body>
    <button class="btn-primary">Start a project</button>
    <!-- toggle theme: document.documentElement.dataset.theme = 'dark' -->
  </body>
</html>
```

Decisions locked for v1: logo = orbital logomark; ink `#002346`; accent `#A64312`
(bright `#C04F15` on dark); Space Grotesk + Inter; light + dark themes.
