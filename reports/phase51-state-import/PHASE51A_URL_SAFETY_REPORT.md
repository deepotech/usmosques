# Phase 51A — Pre-Activation SEO URL Safety Audit

**Date:** 2026-12-15  
**Branch:** `master` | **HEAD:** `0ef59e49aa87efdb8692d8cd689fa5ea6f4a902c`  
**Scope:** Read-only SEO URL safety audit before importing South Carolina (`SC`), Indiana (`IN`), and Connecticut (`CT`).  
**Decision Gate Status:** **STOPPED FOR OWNER APPROVAL** — 9 existing canonical URLs (all currently in `sitemap.xml`, 4 with confirmed GSC impressions/clicks, and 1 linked to an editorial mosque guide) will change under the current symmetric slug resolver.

---

## 1. Current Slug & Redirect Architecture

1. **Canonical Slug Resolver ([`src/lib/seo/mosque-url.ts`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/src/lib/seo/mosque-url.ts#L48-L103)):**
   - `resolveCanonicalMosqueSlugs()` counts `baselineCounts` across all enabled states.
   - Any `baseSlug` with `count === 1` keeps its bare slug.
   - Any `baseSlug` with `count > 1` is **symmetrically disambiguated** for **all** entities in that group to `{name}-{city}-{stateCode}`.
2. **Legacy Redirect Policy ([`src/lib/seo/mosque-redirects.ts`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/src/lib/seo/mosque-redirects.ts#L1-L10)):**
   - Rule 1: A 301 redirect is only permitted if an old slug historically mapped to **exactly one** entity and remained unambiguous.
   - Rule 2: If an old slug now represents **multiple distinct entities**, it **must not** receive an arbitrary 301 redirect (must return `404`).

---

## 2. Complete Inventory of Affected Existing URLs (9 URLs)

Simulating the sequential addition of `SC` (31), `IN` (57), and `CT` (62) against the 17 active states (`2,846` records) shows **9 existing canonical URLs** that will change:

| # | Added State | Existing Mosque (City, State) | Current Canonical URL | Proposed New Canonical URL | In Sitemap? | GSC Evidence (`Pages.csv`) | Internal/Editorial Impact |
|---:|:---:|---|---|---|---|---|---|
| 1 | **SC** | **Masjid Ar-Rahman** (New York, NY) | `https://usmosques.com/mosque/masjid-ar-rahman` | `https://usmosques.com/mosque/masjid-ar-rahman-new-york-ny` | Yes (`verified`) | **1 click, 73 impr., 1.37% CTR, pos 36.36** | **CRITICAL:** Key `'masjid-ar-rahman'` in [`editorial-content.ts`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/src/lib/data/editorial-content.ts) & [`tests/phase2-editorial-pilot.test.ts`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/tests/phase2-editorial-pilot.test.ts) |
| 2 | **SC** | **Masjid Al Furqan "مسجد الفرقان"** (Merritt Island, FL) | `https://usmosques.com/mosque/masjid-al-furqan` | `https://usmosques.com/mosque/masjid-al-furqan-merritt-island-fl` | Yes (`verified`) | **5 clicks, 29 impr., 17.24% CTR, pos 1.55** | High-ranking indexed URL |
| 3 | **SC** | **Masjid Al Quran** (Dallas, TX) | `https://usmosques.com/mosque/masjid-al-quran` | `https://usmosques.com/mosque/masjid-al-quran-dallas-tx` | Yes (`verified`) | Not in top-1000 `Pages.csv` export | Collides with *Masjid Al Quran* (Columbia, SC) |
| 4 | **IN** | **Masjid As-Sunnah** (Skokie, IL) | `https://usmosques.com/mosque/masjid-as-sunnah` | `https://usmosques.com/mosque/masjid-as-sunnah-skokie-il` | Yes (`verified`) | **0 clicks, 17 impr., pos 14.82** | Collides with *Masjid As-Sunnah* (South Bend, IN) |
| 5 | **IN** | **Masjid Muhajireen** (Hayward, CA) | `https://usmosques.com/mosque/masjid-muhajireen` | `https://usmosques.com/mosque/masjid-muhajireen-hayward-ca` | Yes (`verified`) | Not in top-1000 `Pages.csv` export | Collides with *Masjid Muhajireen* (Fort Wayne, IN) |
| 6 | **IN** | **Masjid e Noor** (Chicago, IL) | `https://usmosques.com/mosque/masjid-e-noor` | `https://usmosques.com/mosque/masjid-e-noor-chicago-il` | Yes (`verified`) | Not in top-1000 `Pages.csv` export | Collides with *Masjid E Noor* (Indianapolis, IN) |
| 7 | **IN** | **Masjid Mujahideen** (Philadelphia, PA) | `https://usmosques.com/mosque/masjid-mujahideen` | `https://usmosques.com/mosque/masjid-mujahideen-philadelphia-pa` | Yes (`verified`) | Not in top-1000 `Pages.csv` export | Collides with *Masjid Mujahideen* (South Bend, IN) |
| 8 | **CT** | **Masjid Bilal Islamic Center** (Los Angeles, CA) | `https://usmosques.com/mosque/masjid-bilal-islamic-center` | `https://usmosques.com/mosque/masjid-bilal-islamic-center-los-angeles-ca` | Yes (`verified`) | **0 clicks, 24 impr., pos 19.29** | Collides with *Masjid Bilal islamic center* (East Hartford, CT) |
| 9 | **CT** | **AsSalam Mosque** (Maplewood, MN) | `https://usmosques.com/mosque/assalam-mosque` | `https://usmosques.com/mosque/assalam-mosque-maplewood-mn` | Yes (`verified`) | Not in top-1000 `Pages.csv` export | Collides with *Assalam Mosque* (Waterbury, CT) |

*(Note: 5 additional collisions in CT/IN/SC — `masjid-salam`, `al-islam-mosque`, `taqwa-mosque`, `as-sunnah-mosque`, `masjid-al-wadud` — occur on names that are **already** disambiguated in the 17 active states, so zero existing URLs change for those 5.)*

---

## 3. Redirect Evaluation

**Can a safe, deterministic 301 redirect preserve the 9 old URLs?**
- **No.** Under `mosque-redirects.ts` Rule 2, each of the 9 old bare slugs now maps to **two distinct physical mosques** in different states. Redirecting `/mosque/masjid-al-furqan` (FL) or `/mosque/masjid-ar-rahman` (NY) would violate the project's no-arbitrary-redirect safety policy.
- Under the current symmetric resolver, all 9 old bare URLs would return `404` (as in Phase 43).

---

## 4. Alternatives for Owner Decision

### Option A — Preserve Existing Canonical URLs (Recommended)
- **Behavior:** Explicitly preserve the 9 existing active-state canonical bare slugs (so **zero** existing indexed URLs, GSC rankings, or `editorial-content.ts` keys break), and assign `{name}-{city}-{stateCode}` **only** to the 9 newly imported colliding entities in `SC`, `IN`, and `CT`.
- **Pros:** Zero 404s on existing URLs; protects `masjid-al-furqan` (pos 1.55, 17.24% CTR) and `masjid-ar-rahman` (editorial guide + GSC traffic).
- **Cons:** Requires an explicit, approved update to `mosque-url.ts` (e.g., an ordered/preserved canonical slug set for previously published bare slugs).

### Option B — Keep Current Symmetric Resolver & Retire the 9 Bare Slugs to 404
- **Behavior:** Keep `mosque-url.ts` unchanged; all 9 old bare URLs become `404` and move to `{name}-{city}-{stateCode}`.
- **Required Fix if Chosen:** Update `'masjid-ar-rahman'` in `src/lib/data/editorial-content.ts` (and `tests/phase2-editorial-pilot.test.ts` / `tests/phase4b-seo.test.ts` if affected) to `'masjid-ar-rahman-new-york-ny'` so the editorial guide is not orphaned.
- **Pros:** Zero changes to `mosque-url.ts`; consistent with Phase 43.
- **Cons:** Drops 9 currently indexed/sitemap URLs to 404 (including a position #1.55 URL and an editorial page).

---

## 5. Gate Status

**STOPPED at Phase 51A.** No state (`SC`, `IN`, or `CT`) has been imported or activated. Awaiting explicit owner approval of **Option A** or **Option B** before starting **Phase 51B (South Carolina Import)**.
