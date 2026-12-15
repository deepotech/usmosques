import fs from 'fs';
import path from 'path';
import { describe, it, expect } from 'vitest';
import { mosqueRepository } from '@/lib/data/mosque-repository';
import { ingestStateDataset } from '@/lib/data/state-ingestion';
import { getMosqueEditorial } from '@/lib/data/editorial-content';
import { getLegacyRedirect, isAmbiguousLegacySlug } from '@/lib/seo/mosque-redirects';
import {
  PROTECTED_CANONICAL_SLUGS,
  resolveCanonicalMosqueSlugs,
  applyCanonicalSlugs,
} from '@/lib/seo/mosque-url';

function loadRawJson(filename: string): unknown[] {
  const fullPath = path.join(process.cwd(), filename);
  return JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
}

async function getBaseline17Mosques() {
  const all = await mosqueRepository.getAllPublishable();
  return all.filter(m => !['SC', 'IN', 'CT'].includes(m.stateCode));
}

describe('Phase 51A.2 — Preserve Existing Canonical Mosque URLs', () => {
  it('1. Preserves all 9 protected canonical slugs when SC, IN, and CT records are combined', async () => {
    const activeMosques = await getBaseline17Mosques();
    const { mosques: sc } = ingestStateDataset(loadRawJson('South Carolina – at least 30 mosques.json'), 'SC');
    const { mosques: ind } = ingestStateDataset(loadRawJson('Indiana – around 57 mosques.json'), 'IN');
    const { mosques: ct } = ingestStateDataset(loadRawJson('Connecticut – over 62 mosques.json'), 'CT');

    const combined = [...activeMosques, ...sc, ...ind, ...ct];
    const resolved = resolveCanonicalMosqueSlugs(combined);

    expect(PROTECTED_CANONICAL_SLUGS.size).toBe(9);

    for (const [protectedSlug, expectedId] of PROTECTED_CANONICAL_SLUGS.entries()) {
      const existing = activeMosques.find(
        m => m.id === expectedId || m.cid === expectedId || m.placeId === expectedId
      );
      expect(existing, `Missing protected entity for ${protectedSlug}`).toBeDefined();
      expect(resolved.get(existing!.id)).toBe(protectedSlug);
    }
  });

  it('2. Disambiguates ONLY the 9 newly conflicting SC/IN/CT records as {name}-{city}-{stateCode}', async () => {
    const activeMosques = await getBaseline17Mosques();
    const { mosques: sc } = ingestStateDataset(loadRawJson('South Carolina – at least 30 mosques.json'), 'SC');
    const { mosques: ind } = ingestStateDataset(loadRawJson('Indiana – around 57 mosques.json'), 'IN');
    const { mosques: ct } = ingestStateDataset(loadRawJson('Connecticut – over 62 mosques.json'), 'CT');

    const combined = [...activeMosques, ...sc, ...ind, ...ct];
    const resolved = resolveCanonicalMosqueSlugs(combined);

    const expectedNewDisambiguated: [string, string][] = [
      ['ChIJJX6CEJmt-IgRJCMGKTktRiE', 'masjid-ar-rahman-columbia-sc'],
      ['ChIJb7-jpEZ6_ogR8Xz_gjknexc', 'masjid-al-furqan-charleston-sc'],
      ['ChIJtQ6bVGmv-IgRZvaD_zVP018', 'masjid-al-quran-columbia-sc'],
      ['ChIJBau48gTNFogRQELqaofYt3M', 'masjid-as-sunnah-south-bend-in'],
      ['ChIJGxajOAD7FYgRsCn3PjJa9O4', 'masjid-muhajireen-fort-wayne-in'],
      ['ChIJq8qbYgCrbIgR2FRVz3i1POA', 'masjid-e-noor-indianapolis-in'],
      ['ChIJh20t4_kyEYgRrPJFlyHOPcM', 'masjid-mujahideen-south-bend-in'],
      ['ChIJM8v4GwBV5okRV3gELvDUCPs', 'masjid-bilal-islamic-center-east-hartford-ct'],
      ['ChIJiUAFLI3B54kREVZUtohWoJg', 'assalam-mosque-waterbury-ct'],
    ];

    for (const [placeId, expectedSlug] of expectedNewDisambiguated) {
      const incoming = [...sc, ...ind, ...ct].find(m => m.placeId === placeId || m.id === placeId);
      expect(incoming, `Missing incoming entity ${placeId}`).toBeDefined();
      expect(resolved.get(incoming!.id)).toBe(expectedSlug);
    }
  });

  it('3. Produces 100% unique canonical slugs and is deterministic regardless of input ordering', async () => {
    const activeMosques = await getBaseline17Mosques();
    const { mosques: sc } = ingestStateDataset(loadRawJson('South Carolina – at least 30 mosques.json'), 'SC');
    const { mosques: ind } = ingestStateDataset(loadRawJson('Indiana – around 57 mosques.json'), 'IN');
    const { mosques: ct } = ingestStateDataset(loadRawJson('Connecticut – over 62 mosques.json'), 'CT');

    const forward = [...activeMosques, ...sc, ...ind, ...ct];
    const reversed = [...ct, ...ind, ...sc, ...[...activeMosques].reverse()];

    const forwardMap = resolveCanonicalMosqueSlugs(forward);
    const reversedMap = resolveCanonicalMosqueSlugs(reversed);

    expect(new Set(forwardMap.values()).size).toBe(forward.length);
    expect(new Set(reversedMap.values()).size).toBe(reversed.length);

    for (const m of forward) {
      expect(reversedMap.get(m.id)).toBe(forwardMap.get(m.id));
    }
  });

  it('4. Preserves non-conflicting existing slugs and masjid-ar-rahman editorial resolution', async () => {
    const activeMosques = await getBaseline17Mosques();
    const applied = applyCanonicalSlugs(activeMosques);

    for (const original of activeMosques) {
      const updated = applied.find(m => m.id === original.id);
      expect(updated?.slug).toBe(original.slug);
    }

    const editorial = getMosqueEditorial('masjid-ar-rahman');
    expect(editorial).toBeDefined();
    expect(editorial?.slug).toBe('masjid-ar-rahman');

    const resolvedEntity = await mosqueRepository.findBySlug('masjid-ar-rahman');
    expect(resolvedEntity).not.toBeNull();
    expect(resolvedEntity?.stateCode).toBe('NY');
  });

  it('5. Existing ambiguous legacy redirect safeguards remain intact', () => {
    expect(isAmbiguousLegacySlug('masjid-al-rahman')).toBe(true);
    expect(getLegacyRedirect('masjid-al-rahman')).toBeNull();
    expect(getLegacyRedirect('masjid-ar-rahman')).toBeNull();
  });
});
