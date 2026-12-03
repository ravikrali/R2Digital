#!/usr/bin/env python3
"""
R2 Digital - daily industry insights agent.

Sweeps a curated registry of research-lab, major-vendor and top-tier publisher
feeds (scripts/sources.json), keeps only Data / AI / IT items published inside
the rolling window, scores them on source authority + topical relevance +
recency, and APPENDS the top N new ones to data/articles.csv.

The CSV is the append-only system of record. data/articles.json is regenerated
from it on every run and is what the website reads.

Standard library only - no pip install, nothing to break in six months.

Usage:
    python scripts/fetch_news.py               # normal daily run
    python scripts/fetch_news.py --seed 40     # backfill more on first run
    python scripts/fetch_news.py --dry-run     # score and print, write nothing
    python scripts/fetch_news.py --once-per-day # exit 0 if today is already in the CSV
"""

from __future__ import annotations

import argparse
import csv
import html
import json
import re
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from xml.etree import ElementTree as ET

try:
    from zoneinfo import ZoneInfo
except ImportError:  # pragma: no cover - Python < 3.9
    ZoneInfo = None

ROOT = Path(__file__).resolve().parent.parent
SOURCES = ROOT / "scripts" / "sources.json"
CSV_PATH = ROOT / "data" / "articles.csv"
JSON_PATH = ROOT / "data" / "articles.json"

CSV_FIELDS = [
    "date_added", "published", "title", "source",
    "category", "url", "summary", "score",
]

UA = ("Mozilla/5.0 (compatible; R2DigitalInsightsBot/1.0; "
      "+https://www.r2dw.com)")
TIMEOUT = 30

# --------------------------------------------------------------------------
# Topical model
# --------------------------------------------------------------------------

# An item must hit at least one GATE term to be considered on-topic at all.
GATE = re.compile(
    r"\b(a\.?i\.?|artificial intelligence|machine learning|ml|llm|llms|genai|"
    r"generative|agentic|agent|agents|model|models|neural|transformer|"
    r"data|dataset|analytics|database|warehouse|lakehouse|etl|elt|"
    r"architecture|platform|cloud|governance|semantic|ontology|knowledge graph|"
    r"mlops|dataops|automation|digital transformation|enterprise)\b",
    re.I,
)

# Weighted terms that push an item up the ranking. Tuned to R2 Digital's
# practice: advisory + delivery in Data & AI, enterprise transformation
# and architecture.
RELEVANCE = {
    # AI strategy / adoption / value - the advisory core
    r"\bai strateg": 9, r"\bai adoption\b": 8, r"\bai transformation\b": 9,
    r"\benterprise ai\b": 9, r"\bai roi\b": 9, r"\breturn on investment\b": 6,
    r"\bai maturity\b": 7, r"\bai operating model\b": 9, r"\bstate of ai\b": 8,
    r"\bbusiness value\b": 6, r"\bproductivity\b": 5, r"\bboard\b": 4,
    r"\bc-suite\b": 6, r"\bcio\b": 6, r"\bcdo\b": 6,
    # Agentic AI + governance - flagship R2 topics
    r"\bagentic\b": 10, r"\bai agent": 9, r"\bmulti-?agent\b": 8,
    r"\bai governance\b": 10, r"\bresponsible ai\b": 9, r"\bai safety\b": 7,
    r"\bai risk\b": 8, r"\bai act\b": 9, r"\bai regulation\b": 9,
    r"\bcompliance\b": 6, r"\brisk management framework\b": 8,
    r"\bnist\b": 7, r"\bguardrail": 7, r"\bevaluation": 5, r"\bassurance\b": 5,
    # Data management / governance / quality / MDM
    r"\bdata governance\b": 10, r"\bdata quality\b": 9, r"\bmaster data\b": 10,
    r"\bmdm\b": 9, r"\bmetadata\b": 9, r"\bdata catalog\b": 8,
    r"\bdata lineage\b": 8, r"\bdata mesh\b": 9, r"\bdata product": 8,
    r"\bdata contract": 8, r"\bdata fabric\b": 8, r"\bdata platform\b": 8,
    r"\bdata strateg": 9, r"\bdata management\b": 8, r"\bdata privacy\b": 7,
    r"\bdata security\b": 7, r"\bdata engineering\b": 8, r"\blakehouse\b": 7,
    r"\bwarehouse\b": 5, r"\bstreaming\b": 4, r"\bpipeline": 4,
    # Knowledge / semantics - Ontology-LLM territory
    r"\bknowledge graph\b": 10, r"\bontolog": 10, r"\bsemantic layer\b": 9,
    r"\bsemantic\b": 6, r"\btaxonom": 6, r"\bknowledge management\b": 8,
    r"\brag\b": 8, r"\bretrieval[- ]augmented\b": 9, r"\bgrounding\b": 6,
    r"\bvector (database|search|store)\b": 7, r"\bembedding": 5,
    # Architecture / delivery
    r"\benterprise architecture\b": 10, r"\bmodernization\b": 8,
    r"\blegacy\b": 6, r"\bmicroservice": 5,
    r"\bplatform engineering\b": 7, r"\bmlops\b": 8, r"\bllmops\b": 8,
    r"\bobservability\b": 6, r"\breference architecture\b": 8,
    r"\bmodel context protocol\b": 8, r"\bmcp\b": 6, r"\binteroperab": 6,
    # Model / capability news that materially moves enterprise plans
    r"\bfoundation model": 8, r"\bfrontier model": 8, r"\breasoning model": 7,
    r"\bfine-?tun": 6, r"\bdistill": 5, r"\bcontext window\b": 5,
    r"\bbenchmark": 5, r"\bopen[- ]weight": 6, r"\bopen source\b": 4,
    r"\bmultimodal\b": 6, r"\binference\b": 5,
    # Form factors that signal depth
    r"\bwhitepaper\b": 9, r"\bwhite paper\b": 9, r"\bresearch report\b": 8,
    r"\bsurvey\b": 6, r"\bframework\b": 6, r"\bplaybook\b": 7,
    r"\bcase stud": 6, r"\bbest practice": 5, r"\bblueprint\b": 6,
    r"\bstudy\b": 5,
}
RELEVANCE_RX = [(re.compile(p, re.I), w) for p, w in RELEVANCE.items()]

# Items that are almost never useful to an enterprise Data & AI audience.
NOISE = re.compile(
    r"\b(webinar|podcast episode|newsletter|weekly roundup|deal of the day|"
    r"coupon|gift guide|black friday|cyber monday|best laptops?|"
    r"how to watch|trailer|hiring|job opening|"
    r"crossword|horoscope|obituary)\b",
    re.I,
)

TIER_WEIGHT = {1: 34, 2: 24, 3: 15}

CATEGORY_HINTS = [
    (re.compile(r"\b(data governance|master data|mdm|metadata|data quality|"
                r"data catalog|data lineage|data mesh|data contract|"
                r"data fabric|data steward)\b", re.I), "Data Governance"),
    (re.compile(r"\b(ai governance|responsible ai|ai act|ai regulation|"
                r"ai safety|ai risk|compliance|nist|guardrail)\b", re.I), "Governance"),
    (re.compile(r"\b(agentic|ai agent|multi-?agent|model context protocol)\b", re.I),
     "Agentic AI"),
    (re.compile(r"\b(knowledge graph|ontolog|semantic layer|taxonom|"
                r"retrieval[- ]augmented|\brag\b)\b", re.I), "Knowledge & Semantics"),
    (re.compile(r"\b(enterprise architecture|modernization|reference architecture|"
                r"platform engineering|microservice)\b", re.I), "Architecture"),
    (re.compile(r"\b(data engineering|lakehouse|warehouse|pipeline|etl|elt|"
                r"streaming|data platform)\b", re.I), "Data Engineering"),
    (re.compile(r"\b(ai strateg|ai adoption|ai transformation|enterprise ai|"
                r"operating model|roi|c-suite|cio\b|cdo\b)\b", re.I), "AI Strategy"),
]

# --------------------------------------------------------------------------
# Feed parsing
# --------------------------------------------------------------------------

NS = {
    "atom": "http://www.w3.org/2005/Atom",
    "dc": "http://purl.org/dc/elements/1.1/",
    "content": "http://purl.org/rss/1.0/modules/content/",
}

TAG_RX = re.compile(r"<[^>]+>")
WS_RX = re.compile(r"\s+")


def clean(text, limit=260):
    if not text:
        return ""
    text = TAG_RX.sub(" ", text)
    text = html.unescape(text)
    text = WS_RX.sub(" ", text).strip()
    text = text.replace("​", "").replace("\xa0", " ")
    if len(text) > limit:
        cut = text[:limit].rsplit(" ", 1)[0]
        text = cut.rstrip(".,;:-") + "..."
    return text


def parse_date(raw):
    if not raw:
        return None
    raw = raw.strip()
    try:
        dt = parsedate_to_datetime(raw)
        if dt:
            return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except (TypeError, ValueError):
        pass
    candidate = raw.replace("Z", "+00:00")
    try:
        dt = datetime.fromisoformat(candidate)
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    except ValueError:
        pass
    for fmt in ("%Y-%m-%d", "%Y/%m/%d", "%d %b %Y"):
        try:
            dt = datetime.strptime(raw[:11].strip(), fmt)
            return dt.replace(tzinfo=timezone.utc)
        except ValueError:
            continue
    return None


def first_text(node, paths):
    for p in paths:
        el = node.find(p, NS)
        if el is not None:
            if el.text and el.text.strip():
                return el.text
            href = el.get("href")
            if href:
                return href
    return None


def parse_feed(xml_bytes):
    try:
        root = ET.fromstring(xml_bytes)
    except ET.ParseError:
        # Some feeds ship stray control characters; strip and retry once.
        cleaned = re.sub(rb"[\x00-\x08\x0b\x0c\x0e-\x1f]", b"", xml_bytes)
        try:
            root = ET.fromstring(cleaned)
        except ET.ParseError:
            return []

    nodes = root.findall(".//item") or root.findall(".//atom:entry", NS)
    out = []
    for n in nodes:
        title = first_text(n, ["title", "atom:title"])
        link = first_text(n, ["link", "atom:link[@rel='alternate']", "atom:link"])
        if not title or not link:
            continue
        raw_date = first_text(n, [
            "pubDate", "dc:date", "published", "updated",
            "atom:published", "atom:updated",
        ])
        summary = first_text(n, [
            "description", "atom:summary", "content:encoded",
            "atom:content", "content",
        ])
        out.append({
            "title": clean(title, 200),
            "url": html.unescape(link.strip()),
            "published_dt": parse_date(raw_date),
            "summary": clean(summary, 260),
        })
    return out


def fetch(feed):
    req = urllib.request.Request(feed["url"], headers={
        "User-Agent": UA,
        "Accept": ("application/rss+xml, application/atom+xml, "
                   "application/xml;q=0.9, */*;q=0.8"),
    })
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
            return feed, parse_feed(resp.read()), None
    except Exception as exc:  # noqa: BLE001 - one bad feed must not kill the run
        return feed, [], "{}: {}".format(type(exc).__name__, str(exc)[:90])


# --------------------------------------------------------------------------
# Scoring
# --------------------------------------------------------------------------

def normalize_url(url):
    url = url.strip()
    url = re.sub(r"[?#].*$", "", url)
    url = re.sub(r"^https?://(www\.)?", "", url)
    return url.rstrip("/").lower()


def title_key(title):
    return re.sub(r"[^a-z0-9]+", "", title.lower())[:70]


def categorize(text, fallback):
    for rx, label in CATEGORY_HINTS:
        if rx.search(text):
            return label
    return fallback


def score_item(item, feed, now):
    text = item["title"] + " " + item["summary"]

    relevance = 0.0
    for rx, weight in RELEVANCE_RX:
        if rx.search(text):
            relevance += weight
    # Title hits count twice - headline terms signal the actual subject.
    for rx, weight in RELEVANCE_RX:
        if rx.search(item["title"]):
            relevance += weight
    relevance = min(relevance, 60.0)

    authority = TIER_WEIGHT.get(feed.get("tier", 3), 15)

    age_days = max((now - item["published_dt"]).total_seconds() / 86400.0, 0.0)
    recency = max(0.0, 26.0 - age_days * 0.42)

    depth = 4.0 if len(item["summary"]) > 140 else 0.0

    return round(relevance + authority + recency + depth, 2), age_days


# --------------------------------------------------------------------------
# Store
# --------------------------------------------------------------------------

def read_csv():
    if not CSV_PATH.exists():
        return []
    with CSV_PATH.open("r", encoding="utf-8-sig", newline="") as fh:
        return [r for r in csv.DictReader(fh) if r.get("url")]


def append_csv(rows):
    CSV_PATH.parent.mkdir(parents=True, exist_ok=True)
    new_file = not CSV_PATH.exists() or CSV_PATH.stat().st_size == 0
    with CSV_PATH.open("a", encoding="utf-8", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=CSV_FIELDS,
                           quoting=csv.QUOTE_MINIMAL, lineterminator="\n")
        if new_file:
            w.writeheader()
        for r in rows:
            w.writerow({k: r.get(k, "") for k in CSV_FIELDS})


def write_json(rows):
    ordered = sorted(
        rows,
        key=lambda r: (r.get("published", ""), r.get("date_added", "")),
        reverse=True,
    )
    payload = {
        "generated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "count": len(ordered),
        "articles": [
            {
                "date_added": r.get("date_added", ""),
                "published": r.get("published", ""),
                "title": r.get("title", ""),
                "source": r.get("source", ""),
                "category": r.get("category", ""),
                "url": r.get("url", ""),
                "summary": r.get("summary", ""),
            }
            for r in ordered
        ],
    }
    JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    JSON_PATH.write_text(
        json.dumps(payload, ensure_ascii=False, indent=1), encoding="utf-8"
    )


# --------------------------------------------------------------------------
# Main
# --------------------------------------------------------------------------

def already_ran_today():
    """True when data/articles.csv already carries a row stamped with today.

    This replaces an earlier gate that required the New York hour to be exactly
    08. GitHub Actions does not run cron on time - it queues schedules and can
    deliver them hours late, and the runs through October 2026 landed between
    10:00 and 15:00 ET. The hour check rejected every one of them, so the feed
    silently stopped updating while the workflow kept reporting success.

    Keying off the CSV instead is drift-proof and still does the job the hour
    check was there for: collapsing the 12:00 and 13:00 UTC crons into one
    append per day, whenever the runner actually gets to them.
    """
    if not CSV_PATH.exists():
        return False
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    try:
        with CSV_PATH.open(encoding="utf-8", newline="") as fh:
            return any(r.get("date_added") == today for r in csv.DictReader(fh))
    except OSError:
        return False


def main():
    ap = argparse.ArgumentParser(description="R2 Digital daily insights agent")
    ap.add_argument("--seed", type=int, default=0,
                    help="override how many articles to keep this run")
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--once-per-day", action="store_true",
                    help="no-op if today's date is already in the CSV")
    ap.add_argument("--gate-et-8am", action="store_true",
                    dest="once_per_day",
                    help="deprecated alias for --once-per-day")
    args = ap.parse_args()

    if args.once_per_day and already_ran_today():
        print("Gate: {} is already in the CSV - nothing to do."
              .format(datetime.now(timezone.utc).strftime("%Y-%m-%d")))
        return 0

    cfg = json.loads(SOURCES.read_text(encoding="utf-8"))
    feeds = cfg["feeds"]
    window_days = int(cfg.get("window_days", 60))
    top_n = args.seed or int(cfg.get("top_n_per_run", 10))

    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(days=window_days)

    print("R2 Digital insights agent - {:%Y-%m-%d %H:%M UTC}".format(now))
    print("Feeds: {} | window: {}d | keeping top {}\n"
          .format(len(feeds), window_days, top_n))

    with ThreadPoolExecutor(max_workers=12) as ex:
        results = list(ex.map(fetch, feeds))

    existing = read_csv()
    seen_urls = set(normalize_url(r["url"]) for r in existing)
    seen_titles = set(title_key(r.get("title", "")) for r in existing)

    candidates = []
    ok = failed = 0

    for feed, items, err in results:
        if err:
            failed += 1
            level = "warn " if feed.get("optional") else "ERROR"
            print("  [{}] {}: {}".format(level, feed["name"], err))
            continue
        ok += 1
        kept = 0
        for it in items:
            if not it["published_dt"] or it["published_dt"] < cutoff:
                continue
            if it["published_dt"] > now + timedelta(days=2):
                continue
            blob = it["title"] + " " + it["summary"]
            if NOISE.search(blob) or not GATE.search(blob):
                continue
            nurl, tkey = normalize_url(it["url"]), title_key(it["title"])
            if nurl in seen_urls or tkey in seen_titles:
                continue
            seen_urls.add(nurl)
            seen_titles.add(tkey)
            score, age = score_item(it, feed, now)
            candidates.append({
                "published": it["published_dt"].strftime("%Y-%m-%d"),
                "title": it["title"],
                "source": feed["name"],
                "category": categorize(blob, feed.get("category", "AI")),
                "url": it["url"],
                "summary": it["summary"],
                "score": score,
            })
            kept += 1
        print("  [ok]    {}: {} items, {} candidates"
              .format(feed["name"], len(items), kept))

    print("\nFeeds ok: {} | failed: {} | fresh candidates: {}"
          .format(ok, failed, len(candidates)))

    # Diversity: at most 2 picks per source per run, so a high-volume feed
    # cannot take over the day's list.
    candidates.sort(key=lambda c: c["score"], reverse=True)
    picked = []
    per_source = {}
    for c in candidates:
        if len(picked) >= top_n:
            break
        if per_source.get(c["source"], 0) >= 2:
            continue
        per_source[c["source"]] = per_source.get(c["source"], 0) + 1
        picked.append(c)
    # Backfill if the per-source cap left us short.
    if len(picked) < top_n:
        chosen = set(c["url"] for c in picked)
        for c in candidates:
            if len(picked) >= top_n:
                break
            if c["url"] not in chosen:
                picked.append(c)

    stamp = now.strftime("%Y-%m-%d")
    for c in picked:
        c["date_added"] = stamp

    print("\nTop {} selected:".format(len(picked)))
    for i, c in enumerate(picked, 1):
        print("  {:2}. [{:6.2f}] {} - {}"
              .format(i, c["score"], c["source"], c["title"][:76]))

    if args.dry_run:
        print("\n--dry-run: nothing written.")
        return 0

    if picked:
        append_csv(picked)
    write_json(existing + picked)

    print("\nAppended {} rows -> {}".format(len(picked), CSV_PATH.relative_to(ROOT)))
    print("Regenerated {} rows -> {}"
          .format(len(existing) + len(picked), JSON_PATH.relative_to(ROOT)))
    return 0


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    raise SystemExit(main())
