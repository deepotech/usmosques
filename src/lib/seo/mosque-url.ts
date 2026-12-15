import { Mosque } from '@/types/mosque';
import { slugify } from '@/lib/data/normalization';

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://usmosques.com';

/**
 * Returns the canonical URL path for a mosque entity.
 * Example: `/mosque/islamic-center-of-davis`
 */
export function getMosquePath(mosque: { slug: string }): string {
  return `/mosque/${mosque.slug}`;
}

/**
 * Returns the full absolute canonical URL for a mosque entity.
 * Example: `https://usmosques.com/mosque/islamic-center-of-davis`
 */
export function getMosqueCanonicalUrl(mosque: { slug: string }): string {
  return `${BASE_URL}${getMosquePath(mosque)}`;
}

/**
 * Builds a deterministic disambiguated slug for a mosque using:
 * `{name}-{city}-{stateCode}`
 */
export function buildDisambiguatedSlug(name: string, city: string, stateCode: string): string {
  const baseName = slugify(name);
  const citySlug = slugify(city);
  const stateSlug = stateCode.trim().toLowerCase();
  return `${baseName}-${citySlug}-${stateSlug}`;
}

/**
 * Protected existing canonical bare slugs mapped to their authoritative entity IDs
 * (cid, placeId, or id). Preserves established indexed URLs when newly activated
 * states introduce facilities with identical names (Phase 51A.2).
 */
export const PROTECTED_CANONICAL_SLUGS: ReadonlyMap<string, string> = new Map([
  ['masjid-ar-rahman', '16557382655342410238'],
  ['masjid-al-furqan', '16325493165762297705'],
  ['masjid-al-quran', 'ChIJCTle0DSYToYRTNhGbvt_b34'],
  ['masjid-as-sunnah', '3353508075257283681'],
  ['masjid-muhajireen', '6607239692946048990'],
  ['masjid-e-noor', '8424295333880968143'],
  ['masjid-mujahideen', '15660037124696965103'],
  ['masjid-bilal-islamic-center', '13374946675160310150'],
  ['assalam-mosque', 'ChIJr6GhxmbUslIRV1TKcgS1iXo'],
]);

function matchesProtectedIdentity(mosque: Mosque, protectedId: string): boolean {
  return (
    mosque.id === protectedId ||
    mosque.cid === protectedId ||
    mosque.placeId === protectedId
  );
}

/**
 * Resolves global canonical unique slugs for a collection of mosques across all enabled states.
 *
 * Implements the 7-step collision resolution algorithm (Phase 4C.1 §7) with
 * identity-based protection for established canonical URLs (Phase 51A.2):
 * STEP 1: Determine the baseline slug (from mosque.slug).
 * STEP 2: Preserve protected existing canonical slugs for their exact entity IDs.
 * STEP 3: If baseline slug is unique among all entities, preserve it unchanged.
 * STEP 4: If colliding (or displaced by a protected entity), generate `name + city + state`.
 * STEP 5-6: If still duplicated, append deterministic short ID (placeId/cid) or counter.
 * STEP 7: Verify final global uniqueness.
 *
 * @param mosques Array of normalized mosques across all states
 * @returns Map of mosque.id -> unique canonical slug
 */
export function resolveCanonicalMosqueSlugs(mosques: Mosque[]): Map<string, string> {
  // Map of mosque.id -> canonicalSlug
  const idToCanonicalSlug = new Map<string, string>();

  // Count frequencies of baseline slugs across all records
  const baselineCounts = new Map<string, number>();
  for (const m of mosques) {
    baselineCounts.set(m.slug, (baselineCounts.get(m.slug) || 0) + 1);
  }

  // Set of all currently claimed canonical slugs
  const claimedSlugs = new Set<string>();

  // Step 2: Preserve protected existing canonical slugs by exact entity identity
  for (const m of mosques) {
    const protectedId = PROTECTED_CANONICAL_SLUGS.get(m.slug);
    if (protectedId && matchesProtectedIdentity(m, protectedId) && !claimedSlugs.has(m.slug)) {
      idToCanonicalSlug.set(m.id, m.slug);
      claimedSlugs.add(m.slug);
    }
  }

  // Step 3: Allocate all remaining unique baseline slugs
  for (const m of mosques) {
    if (!idToCanonicalSlug.has(m.id) && baselineCounts.get(m.slug) === 1 && !claimedSlugs.has(m.slug)) {
      idToCanonicalSlug.set(m.id, m.slug);
      claimedSlugs.add(m.slug);
    }
  }

  // Step 4 & 5 & 6: Resolve collision groups (and any new entity colliding with a protected slug)
  for (const m of mosques) {
    if (!idToCanonicalSlug.has(m.id)) {
      // Step 4: Generate name + city + state
      let disambiguated = buildDisambiguatedSlug(m.name, m.city, m.stateCode);

      // Step 5 & 6: If still colliding with an existing slug, append stable short ID
      if (claimedSlugs.has(disambiguated)) {
        const rawId = m.placeId || m.cid || m.id;
        const shortId = rawId.slice(-6).replace(/[^\w]/g, '').toLowerCase() || '1';
        disambiguated = `${disambiguated}-${shortId}`;
      }

      // If extreme theoretical collision still occurs, increment suffix
      let finalSlug = disambiguated;
      let counter = 2;
      while (claimedSlugs.has(finalSlug)) {
        finalSlug = `${disambiguated}-${counter}`;
        counter++;
      }

      idToCanonicalSlug.set(m.id, finalSlug);
      claimedSlugs.add(finalSlug);
    }
  }

  // Step 7: Final global uniqueness check
  if (claimedSlugs.size !== mosques.length) {
    throw new Error(
      `[mosque-url] Global slug uniqueness invariant violated: ${claimedSlugs.size} unique slugs for ${mosques.length} mosques.`
    );
  }

  return idToCanonicalSlug;
}

/**
 * Returns a new array of mosques where each mosque's `.slug` is updated to its
 * globally unique canonical slug.
 */
export function applyCanonicalSlugs(mosques: Mosque[]): Mosque[] {
  const canonicalMap = resolveCanonicalMosqueSlugs(mosques);
  return mosques.map(m => {
    const canonicalSlug = canonicalMap.get(m.id);
    if (!canonicalSlug || canonicalSlug === m.slug) {
      return m;
    }
    return {
      ...m,
      slug: canonicalSlug,
    };
  });
}
