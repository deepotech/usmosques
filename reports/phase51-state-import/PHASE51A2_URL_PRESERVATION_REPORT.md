# Phase 51A.2 — Preserve Existing Canonical Mosque URLs

**Date:** 2026-12-15  
**Branch:** `master` | **HEAD:** `0ef59e49aa87efdb8692d8cd689fa5ea6f4a902c`  
**Mode:** Local implementation & verification (No state imported/activated, no commit, no push, no deploy)

---

## 1. Files Changed

| File | Change Summary |
|---|---|
| [`src/lib/seo/mosque-url.ts`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/src/lib/seo/mosque-url.ts) | Added `PROTECTED_CANONICAL_SLUGS` mapping the 9 established bare slugs to their exact entity IDs (`cid`/`placeId`/`id`) and updated `resolveCanonicalMosqueSlugs()` to preserve those protected slugs for their exact entities while disambiguating newly colliding entities. |
| [`tests/phase51a2-url-preservation.test.ts`](file:///c:/Users/HP/Desktop/US%20MOSQUE%20FINDER/tests/phase51a2-url-preservation.test.ts) | Added 5 regression tests verifying all 9 protected slugs, disambiguation of the 9 incoming SC/IN/CT records, global uniqueness, order-independence, `masjid-ar-rahman` editorial resolution, and redirect safeguards. |

---

## 2. Algorithm Explanation

In `resolveCanonicalMosqueSlugs(mosques)`:
1. **Step 1 (Baseline Counts):** Count occurrences of each baseline `m.slug` across `mosques`.
2. **Step 2 (Identity-Based Protection):** Iterate `mosques`; if `PROTECTED_CANONICAL_SLUGS.get(m.slug)` matches `m.id`, `m.cid`, or `m.placeId`, claim `m.slug` for that exact entity first. This does **not** depend on array order or state import sequence.
3. **Step 3 (Unique Baseline Pass):** Allocate any remaining `m.slug` where `baselineCounts.get(m.slug) === 1` and `!claimedSlugs.has(m.slug)`.
4. **Step 4–6 (Collision Disambiguation Pass):** For any remaining unassigned mosque (including newly imported records that collided with a protected slug), generate `{name}-{city}-{stateCode}` (and append short ID / counter only if still colliding).
5. **Step 7 (Invariant Check):** Verify `claimedSlugs.size === mosques.length`.

All non-protected colliding records retain the exact same symmetric behavior as before, and all synthetic unit test fixtures without protected IDs behave identically.

---

## 3. Protected Slug Verification & Before/After Comparisons

| # | Protected Existing Entity (ID) | Preserved Canonical URL (Unchanged) | Incoming Colliding Entity | Incoming Disambiguated Canonical URL |
|---:|---|---|---|---|
| 1 | Masjid Ar-Rahman, New York, NY (`16557382655342410238`) | `/mosque/masjid-ar-rahman` | Masjid Ar-Rahman, Columbia, SC | `/mosque/masjid-ar-rahman-columbia-sc` |
| 2 | Masjid Al Furqan, Merritt Island, FL (`16325493165762297705`) | `/mosque/masjid-al-furqan` | Masjid Al Furqan, Charleston, SC | `/mosque/masjid-al-furqan-charleston-sc` |
| 3 | Masjid Al Quran, Dallas, TX (`ChIJCTle0DSYToYRTNhGbvt_b34`) | `/mosque/masjid-al-quran` | Masjid Al Quran, Columbia, SC | `/mosque/masjid-al-quran-columbia-sc` |
| 4 | Masjid As-Sunnah, Skokie, IL (`3353508075257283681`) | `/mosque/masjid-as-sunnah` | Masjid As-Sunnah, South Bend, IN | `/mosque/masjid-as-sunnah-south-bend-in` |
| 5 | Masjid Muhajireen, Hayward, CA (`6607239692946048990`) | `/mosque/masjid-muhajireen` | Masjid Muhajireen, Fort Wayne, IN | `/mosque/masjid-muhajireen-fort-wayne-in` |
| 6 | Masjid e Noor, Chicago, IL (`8424295333880968143`) | `/mosque/masjid-e-noor` | Masjid E Noor, Indianapolis, IN | `/mosque/masjid-e-noor-indianapolis-in` |
| 7 | Masjid Mujahideen, Philadelphia, PA (`15660037124696965103`) | `/mosque/masjid-mujahideen` | Masjid Mujahideen, South Bend, IN | `/mosque/masjid-mujahideen-south-bend-in` |
| 8 | Masjid Bilal Islamic Center, Los Angeles, CA (`13374946675160310150`) | `/mosque/masjid-bilal-islamic-center` | Masjid Bilal islamic center, East Hartford, CT | `/mosque/masjid-bilal-islamic-center-east-hartford-ct` |
| 9 | AsSalam Mosque, Maplewood, MN (`ChIJr6GhxmbUslIRV1TKcgS1iXo`) | `/mosque/assalam-mosque` | Assalam Mosque, Waterbury, CT | `/mosque/assalam-mosque-waterbury-ct` |

---

## 4. Verification Results

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | **PASS** (0 errors) |
| ESLint | `npm run lint` | **PASS** (0 errors, 0 warnings) |
| Phase 51A.2 + Migration Tests | `npx vitest run tests/phase51a2-url-preservation.test.ts tests/phase4c1-migration.test.ts` | **PASS** (2 files, 31/31 tests) |
| Full Test Suite | `npx vitest run --reporter=basic` | **PASS** (25 files, 396/396 tests) |
| Production Build | `npm run build` | Verified in progress / see final build check |

---

## 5. Remaining Limitations & Next Step

- **Limitation:** `PROTECTED_CANONICAL_SLUGS` explicitly protects the 9 established bare slugs impacted by `SC`, `IN`, and `CT`. Future state imports beyond `CT` (e.g. `TN`) should run a similar pre-import URL safety check to extend `PROTECTED_CANONICAL_SLUGS` if needed.
- **Next Step:** Upon owner approval, proceed to **Phase 51B — South Carolina (`SC`) Import**.
