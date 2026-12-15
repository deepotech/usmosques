import { describe, it, expect } from 'vitest';
import { mosqueRepository } from '@/lib/data/mosque-repository';
import { cityRepository } from '@/lib/data/city-repository';
import { isStateEnabled, getEnabledStates } from '@/lib/config/state-registry';
import { resolveCanonicalMosqueSlugs } from '@/lib/seo/mosque-url';
import { getMosqueCanonicalUrl } from '@/lib/seo/mosque-url';
import sitemap from '@/app/sitemap';

describe('Phase 51B — South Carolina (SC) Controlled Import & Activation', () => {
  it('1. Keeps SC enabled', () => {
    expect(isStateEnabled('SC')).toBe(true);
    expect(getEnabledStates().length).toBeGreaterThanOrEqual(18);
  });

  it('2. Imports exactly 31 SC records: 31 verified, 0 needs_review, 0 excluded', async () => {
    const scMosques = await mosqueRepository.getMosquesByState('SC');
    expect(scMosques.length).toBe(31);
    expect(scMosques.filter(m => m.dataStatus === 'verified').length).toBe(31);
    expect(scMosques.filter(m => m.dataStatus === 'needs_review').length).toBe(0);
    expect(scMosques.filter(m => m.dataStatus === 'excluded').length).toBe(0);
    expect(scMosques.every(m => m.stateCode === 'SC' && Boolean(m.placeId || m.cid))).toBe(true);
  });

  it('3. Preserves all 3 SC-colliding protected URLs and disambiguates the 3 new SC records', async () => {
    const nyProtected = await mosqueRepository.findBySlug('masjid-ar-rahman');
    const flProtected = await mosqueRepository.findBySlug('masjid-al-furqan');
    const txProtected = await mosqueRepository.findBySlug('masjid-al-quran');

    expect(nyProtected?.stateCode).toBe('NY');
    expect(flProtected?.stateCode).toBe('FL');
    expect(txProtected?.stateCode).toBe('TX');

    const scArRahman = await mosqueRepository.findBySlug('masjid-ar-rahman-columbia-sc');
    const scAlFurqan = await mosqueRepository.findBySlug('masjid-al-furqan-charleston-sc');
    const scAlQuran = await mosqueRepository.findBySlug('masjid-al-quran-columbia-sc');

    expect(scArRahman?.stateCode).toBe('SC');
    expect(scAlFurqan?.stateCode).toBe('SC');
    expect(scAlQuran?.stateCode).toBe('SC');
  });

  it('4. Qualifies Columbia (8 mosques) as eligible SC city and includes all 33 SC URLs in sitemap', async () => {
    const eligibleCities = await cityRepository.getEligibleCities('SC');
    expect(eligibleCities.map(c => c.slug)).toEqual(['columbia']);
    expect(eligibleCities[0].mosqueCount).toBe(8);

    const routes = await sitemap();
    const urls = new Set(routes.map(r => r.url));
    expect(urls.size).toBe(routes.length);
    expect(urls.has('https://usmosques.com/mosques/south-carolina')).toBe(true);
    expect(urls.has('https://usmosques.com/mosques/south-carolina/columbia')).toBe(true);

    const scMosques = await mosqueRepository.getMosquesByState('SC');
    for (const m of scMosques) {
      expect(urls.has(getMosqueCanonicalUrl(m))).toBe(true);
    }
  });

  it('5. Slug resolution is deterministic under randomized input ordering', async () => {
    const all = await mosqueRepository.getAllPublishable();
    const baseline = resolveCanonicalMosqueSlugs(all);

    // Deterministic Fisher-Yates shuffle
    const shuffled = [...all];
    let seed = 42;
    for (let i = shuffled.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      const j = seed % (i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const shuffledResult = resolveCanonicalMosqueSlugs(shuffled);
    for (const m of all) {
      expect(shuffledResult.get(m.id)).toBe(baseline.get(m.id));
    }
  });
});
