# Phase 49 — Remove Mosque Data Truncation Safely

**Date:** 2026-12-15  
**Branch:** `master` (based on `6e628ce`, preserving local `src/lib/seo/schema.ts` diff)  
**Mode:** Local implementation & verification (No Git commit, no push, no deploy, no state activation, no DNS changes)

---

## 1. Root Cause

In [`src/lib/data/mosque-repository.ts`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/src/lib/data/mosque-repository.ts), `MosqueRepository.search(params)` applies `limit` **after** filtering and sorting, defaulting to `50` when omitted. Two core pages passed arbitrary fixed caps that silently truncated or risked truncating valid publishable records:

1. [`src/app/mosque-near-me/page.tsx`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/src/app/mosque-near-me/page.tsx#L45-L49) passed `limit: 2500`. With 17 active states containing **2,840** publishable records (`2,649` `verified` + `191` `needs_review`), **340 publishable records** were silently omitted from `initialMosques`, `publishableTotal`, `verifiedTotal`, and `topCities`.
2. [`src/app/mosque/[slug]/page.tsx`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/src/app/mosque/[slug]/page.tsx#L69-L73) passed `limit: 3000` in `generateStaticParams()`. While `2,840 <= 3,000` today, activating additional states would silently drop mosque detail pages from static generation.

---

## 2. Files Changed

| File | Change Summary |
|---|---|
| [`src/lib/data/mosque-repository.ts`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/src/lib/data/mosque-repository.ts) | Added `getAllPublishable(stateCode?: string): Promise<Mosque[]>` to `IMosqueRepository` and `MosqueRepository`; updated `search()` to support non-finite limits (`limit: Infinity`) without falling back to `50`. |
| [`src/app/mosque-near-me/page.tsx`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/src/app/mosque-near-me/page.tsx) | Replaced `mosqueRepository.search({ status: 'all', limit: 2500 })` with `mosqueRepository.getAllPublishable()`. |
| [`src/app/mosque/[slug]/page.tsx`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/src/app/mosque/[slug]/page.tsx) | Replaced `mosqueRepository.search({ status: 'all', limit: 3000 })` in `generateStaticParams()` with `mosqueRepository.getAllPublishable()`. |
| [`tests/phase49-data-truncation.test.ts`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/tests/phase49-data-truncation.test.ts) | Added 7 regression tests covering untruncated retrieval, state isolation, duplicate prevention, `generateStaticParams`, `needs_review` noindex/sitemap exclusion, and `/mosque-near-me` noindex/sitemap exclusion. |

Preserved untouched: `src/lib/seo/schema.ts` (Phase 45A diff intact), `src/app/sitemap.ts` (`BUILD_DATE` unchanged), all raw datasets, and all 17 active state configurations.

---

## 3. Before / After Record Counts

| Surface | Before | After |
|---|---:|---:|
| `mosqueRepository.getAllPublishable()` | N/A | **2,840** (`2,649` verified + `191` needs_review, `0` excluded) |
| `/mosque-near-me` (`initialMosques`) | **2,500** (340 omitted) | **2,840** (0 omitted) |
| `/mosque/[slug]` (`generateStaticParams`) | **2,840** (capped at 3,000) | **2,840** (unbounded for future states) |
| `sitemap.xml` URLs | **2,775** | **2,775** (unchanged; `needs_review` and `/mosque-near-me` excluded) |

---

## 4. Architecture Decision & Performance Considerations

- **Dedicated `getAllPublishable()` method** delegates to `search({ status: 'all', stateCode, limit: Infinity })` so sorting (`verified` first, then `reviewCount` desc, then `name` asc), `excluded` filtering, and enabled-state scoping remain in a single source of truth with zero duplicated logic.
- **Default `search()` pagination (`limit = 50`)** is preserved for all existing callers and bounded queries (`src/app/page.tsx` with `limit: 6`, `StateDirectoryView.tsx` with `limit: 12`).
- **Performance impact:** `MosqueRepository` caches the normalized canonical index in memory (`canonicalIndexInitialized`). On `/mosque-near-me`, increasing `initialMosques` from 2,500 to 2,840 adds ~13.6% to the serialized RSC payload while `MosqueFinderClient` continues rendering `24` cards per page (`visibleCount = 24`).

---

## 5. Verification Results

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` (`tsc --noEmit`) | **PASS** (0 errors) |
| ESLint | `npm run lint` (`next lint`) | **PASS** (0 errors, 0 warnings) |
| Phase 49 Tests | `npx vitest run tests/phase49-data-truncation.test.ts` | **PASS** (1 file, 7/7 tests) |
| Full Test Suite | `npx vitest run --reporter=basic` | **PASS** (24 files, 391/391 tests) |
| Production Build | `npm run build` (`next build`) | **PASS** (2,972 static pages generated; `/mosque/[slug]` generated 2,840 paths) |

---

## 6. Remaining Risks & Recommended Next Phase

- **Remaining Risks:** `src/lib/seo/schema.ts` (Phase 45A) and the Phase 49 changes are local only and not yet committed or deployed to production. `/mosque-near-me` passes all publishable mosques to the client; if the directory grows past ~10,000 mosques in future nationwide expansion, server-side or API-backed search pagination should be considered.
- **Recommended Next Phase:** Commit and push `src/lib/seo/schema.ts` (Phase 45A) together with Phase 49 changes (after user review/approval), verify production deployment on Railway, and then proceed to auditing/activating the next state batch (`CT`, `IN`, `SC`).
