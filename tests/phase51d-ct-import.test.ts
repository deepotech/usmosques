import { describe, it, expect } from 'vitest';
import { mosqueRepository } from '@/lib/data/mosque-repository';
import { cityRepository } from '@/lib/data/city-repository';
import { isStateEnabled, getEnabledStates } from '@/lib/config/state-registry';
import { PROTECTED_CANONICAL_SLUGS, getMosqueCanonicalUrl } from '@/lib/seo/mosque-url';
import { generateMetadata as generateMosqueMetadata } from '@/app/mosque/[slug]/page';
import sitemap from '@/app/sitemap';

describe('Phase 51D — Connecticut (CT) Controlled Import & Activation', () => {
  it('1. Enables CT so all 20 audited states are active', () => {
    expect(isStateEnabled('CT')).toBe(true);
    expect(isStateEnabled('IN')).toBe(true);
    expect(isStateEnabled('SC')).toBe(true);
    expect(getEnabledStates().length).toBe(20);
  });

  it('2. Imports exactly 62 CT records: 58 verified, 4 needs_review, 0 excluded', async () => {
    const ctMosques = await mosqueRepository.getMosquesByState('CT');
    expect(ctMosques.length).toBe(62);
    expect(ctMosques.filter(m => m.dataStatus === 'verified').length).toBe(58);
    expect(ctMosques.filter(m => m.dataStatus === 'needs_review').length).toBe(4);
    expect(ctMosques.filter(m => m.dataStatus === 'excluded').length).toBe(0);
    expect(ctMosques.every(m => m.stateCode === 'CT' && Boolean(m.placeId || m.cid))).toBe(true);
  });

  it('3. Keeps Lost Souls Cathedral (ChIJL0owJrnL54kRvns-TBk5LRQ) and all 4 CT needs_review records noindex, follow and excluded from sitemap', async () => {
    const ctMosques = await mosqueRepository.getMosquesByState('CT');
    const reviewMosques = ctMosques.filter(m => m.dataStatus === 'needs_review');
    expect(reviewMosques.length).toBe(4);

    const lostSouls = await mosqueRepository.findById('ChIJL0owJrnL54kRvns-TBk5LRQ', 'CT');
    expect(lostSouls).not.toBeNull();
    expect(lostSouls?.name).toBe('Lost Souls Cathedral');
    expect(lostSouls?.dataStatus).toBe('needs_review');

    const routes = await sitemap();
    const urls = new Set(routes.map(r => r.url));

    for (const m of reviewMosques) {
      const meta = await generateMosqueMetadata({ params: Promise.resolve({ slug: m.slug }) });
      expect(meta.robots).toEqual({ index: false, follow: true });
      expect(urls.has(getMosqueCanonicalUrl(m))).toBe(false);
    }
  });

  it('4. Preserves ALL 9 protected canonical URLs across 20 states and disambiguates CT colliding records', async () => {
    for (const [protectedSlug, expectedId] of PROTECTED_CANONICAL_SLUGS.entries()) {
      const found = await mosqueRepository.findBySlug(protectedSlug);
      expect(found, `Protected slug ${protectedSlug} should resolve`).not.toBeNull();
      const matchesId =
        found?.id === expectedId || found?.cid === expectedId || found?.placeId === expectedId;
      expect(matchesId, `Protected slug ${protectedSlug} resolved to wrong entity`).toBe(true);
    }

    expect((await mosqueRepository.findBySlug('masjid-bilal-islamic-center-east-hartford-ct'))?.stateCode).toBe('CT');
    expect((await mosqueRepository.findBySlug('assalam-mosque-waterbury-ct'))?.stateCode).toBe('CT');
  });

  it('5. Qualifies Hartford (6 mosques) as eligible CT city and reaches 2,926 unique sitemap URLs', async () => {
    const eligibleCities = await cityRepository.getEligibleCities('CT');
    expect(eligibleCities.map(c => c.slug)).toEqual(['hartford']);
    expect(eligibleCities[0].mosqueCount).toBe(6);

    const routes = await sitemap();
    const urls = new Set(routes.map(r => r.url));
    expect(routes.length).toBe(2926);
    expect(urls.size).toBe(2926);
    expect(urls.has('https://usmosques.com/mosques/connecticut')).toBe(true);
    expect(urls.has('https://usmosques.com/mosques/connecticut/hartford')).toBe(true);

    const ctVerified = (await mosqueRepository.getMosquesByState('CT')).filter(m => m.dataStatus === 'verified');
    for (const m of ctVerified) {
      expect(urls.has(getMosqueCanonicalUrl(m))).toBe(true);
    }
  });
});
