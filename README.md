# R2 Digital — www.r2dw.com

Marketing site for **R2 Digital LLC** — advisory and solution delivery in Data & AI,
enterprise transformation and architecture.

Static site, no build step. HTML + CSS + vanilla JS, hosted on GitHub Pages, with a
daily GitHub Actions agent that curates the Industry Pulse feed.

---

## Contents

| Path | What it is |
|---|---|
| `index.html` | Landing page — hero, services, approach, insights, Industry Pulse, about, CTA |
| `articles.html` | Full Industry Pulse archive, grouped by publication date, filterable and searchable |
| `404.html` | Not-found page |
| `assets/css/site.css` | Whole design system — tokens, components, responsive rules |
| `assets/js/site.js` | Nav, contact modal, form validation, **email delivery config**, toast |
| `assets/js/news.js` | Renders the 8-card homepage strip and the archive from `data/articles.json` |
| `assets/img/` | Logo (SVG + JPG), favicons, social share image |
| `data/articles.csv` | **Append-only system of record** — every article the agent has surfaced |
| `data/articles.json` | Regenerated from the CSV each run; what the browser actually fetches |
| `scripts/fetch_news.py` | The daily agent (Python standard library only) |
| `scripts/sources.json` | Feed registry — 44 sources with authority tiers |
| `.github/workflows/daily-insights.yml` | Runs the agent at 08:00 America/New_York, commits new rows |
| `brand/` | Full R2 brand kit — design system doc, tokens, logo suite |

---

## ⚠️ One setup step: turn on real email

The contact form is wired to send a genuine email to **contact@r2dw.com**, but it needs
a form-relay key first. Until you add one, the form refuses to pretend it worked — it
shows an error and offers a `mailto:` fallback.

1. Go to **<https://web3forms.com>**, enter `contact@r2dw.com`, click **Create Access Key**.
   The key arrives by email within a minute. (Free tier: 250 submissions/month.)
2. Open `assets/js/site.js` and replace the placeholder near the top:

   ```js
   var CONTACT = {
     provider: 'web3forms',
     accessKey: 'REPLACE_WITH_YOUR_WEB3FORMS_ACCESS_KEY',   // <-- paste it here
     ...
   ```

3. Commit and push. That is the whole change.

**Prefer Formspree?** Create a form pointing at `contact@r2dw.com`, then set
`provider: 'formspree'` and put the full `https://formspree.io/f/xxxxxxxx` URL in
`endpoint`. The rest of the code handles both.

Why a relay at all: GitHub Pages serves static files only — there is no server-side
process that could open an SMTP connection. A form relay is the standard way to send
real mail from a static site without standing up a backend.

---

## Replying as contact@r2dw.com

`contact@r2dw.com` is a **Namecheap Private Email** mailbox (`MX -> mx1/mx2.privateemail.com`),
so it has real SMTP credentials. Form submissions land there directly.

If you read that mail in Gmail, replies go out as your Gmail address unless you add a
send-as identity. **Gmail -> Settings -> Accounts and Import -> Send mail as -> Add
another email address:**

| Field | Value |
|---|---|
| Name | `R2 Digital` |
| Email | `contact@r2dw.com` |
| Treat as an alias | **uncheck** |
| SMTP Server | `mail.privateemail.com` |
| Port | `465` (SSL) or `587` (TLS) |
| Username | `contact@r2dw.com` (full address) |
| Password | Private Email mailbox password |

Confirm with the code Gmail sends to the mailbox, then set **"When replying to a
message: Reply from the same address the message was sent to"** — anything arriving at
`contact@r2dw.com` is then answered as `contact@r2dw.com` automatically.

The domain's SPF record (`include:spf.privateemail.com`) already authorises Private
Email to send on its behalf, so these replies authenticate correctly.

To use a mail client instead: IMAP `mail.privateemail.com` port `993` (SSL), SMTP
`mail.privateemail.com` port `465` (SSL).

**Note:** Web3Forms reports `success: true` once it accepts a submission — that is not
proof of final delivery. If mail does not arrive, confirm the `contact@r2dw.com` mailbox
actually exists in the Namecheap Private Email subscription (the MX records only prove
the domain is provisioned, not that the mailbox was created).

---

## The daily Industry Pulse agent

`scripts/fetch_news.py` sweeps 44 feeds — research labs (Google Research, DeepMind,
Microsoft Research, MIT), major platform vendors (AWS, Azure, NVIDIA, Databricks,
Snowflake, SAP, Meta), standards bodies (NIST) and top-tier publishers (MIT Tech Review,
MIT SMR, McKinsey, IEEE Spectrum, O'Reilly, Thoughtworks) — and:

1. keeps only items published in the **last 60 days**;
2. drops anything that fails the on-topic gate or hits the noise filter;
3. scores each on **source authority + topical relevance + recency + depth**, weighted
   toward R2's practice (agentic AI, AI governance, MDM, data governance, knowledge
   graphs, enterprise architecture);
4. de-duplicates against every URL and title already in the CSV;
5. caps any single source at 2 picks per run so one prolific feed cannot dominate;
6. **appends the top 10** to `data/articles.csv` and regenerates `data/articles.json`.

### Schedule

GitHub Actions cron is UTC-only and DST-blind, so the workflow fires at **both** 12:00
and 13:00 UTC. `--gate-et-8am` lets exactly one through — whichever lands on hour 08 in
`America/New_York`. Net effect: a true 8:00 AM ET run, year round.

### Running it by hand

```bash
python scripts/fetch_news.py --dry-run      # score and print, write nothing
python scripts/fetch_news.py                # normal run, appends top 10
python scripts/fetch_news.py --seed 40      # backfill 40 articles
```

Or from the **Actions** tab → *Daily Industry Insights* → **Run workflow**.

### CSV schema

`date_added, published, title, source, category, url, summary, score`

The CSV is append-only and is the system of record. If you delete `articles.json` it
will be rebuilt from the CSV on the next run; if you delete the CSV, history is gone.

### Adding or removing sources

Edit `scripts/sources.json`. Set `"tier"` to 1 (research lab / top-tier publisher /
major-vendor whitepaper source), 2 (strong industry publisher) or 3 (general trade
press) — tier drives the authority weight. Mark a feed `"optional": true` if it
rate-limits or blocks datacenter IPs, so a failure warns instead of erroring.

Six sources are already flagged optional because they block automated fetches from
some IP ranges (Gartner, WEF, HBR, Oracle, Stanford HAI, Brookings). They may succeed
from GitHub's runners even where they fail locally; they are kept in the registry for
that reason.

---

## Local development

```bash
python -m http.server 8000
```

Then open <http://127.0.0.1:8000>. A real server is required — the pages use
root-absolute paths (`/assets/...`) and `fetch()` for the article feed, so opening
`index.html` from the filesystem will not work.

---

## Deployment

GitHub Pages serves `main` at the repository root. `CNAME` pins the custom domain to
`www.r2dw.com`, and `.nojekyll` stops Jekyll from touching the output.

DNS records to set at your registrar:

| Type | Name | Value |
|---|---|---|
| CNAME | `www` | `ravikrali.github.io` |
| A | `@` | `185.199.108.153` |
| A | `@` | `185.199.109.153` |
| A | `@` | `185.199.110.153` |
| A | `@` | `185.199.111.153` |

The four A records make the apex `r2dw.com` redirect to `www.r2dw.com`. After DNS
propagates, tick **Enforce HTTPS** in *Settings → Pages*.

---

## SEO

Per-page canonical, description and keyword meta; Open Graph and Twitter cards with a
1200×630 share image; JSON-LD covering `Organization`/`ProfessionalService`, `WebSite`,
`WebPage`, `Person`, `ItemList` (home) and `CollectionPage` + `BreadcrumbList`
(archive); `robots.txt` and `sitemap.xml`, whose `lastmod` the daily workflow refreshes.

Semantic landmarks, a skip link, labelled form controls, visible focus rings, a focus
trap in the modal, `aria-live` on async regions, and `prefers-reduced-motion` support.

---

## Brand

Light bluish-grey ground `#E8EEF5` · dark navy ink `#002346` · action `#d62606`.
Space Grotesk for display, Inter for body. Full rationale in
[`brand/R2-Design-System.md`](brand/R2-Design-System.md).

`#d62606` does not hold AA as small text on the light ground, so links and small accent
text use `--accent-text` `#A81D04` (6.3:1). Accent fills always take white text (5.2:1).

---

© R2 Digital LLC
