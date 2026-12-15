import { describe, it, expect } from 'vitest';
import { mosqueRepository } from '@/lib/data/mosque-repository';
import { cityRepository } from '@/lib/data/city-repository';
import { isStateEnabled, getEnabledStates } from '@/lib/config/state-registry';
import { getMosqueCanonicalUrl } from '@/lib/seo/mosque-url';
import { generateMetadata as generateMosqueMetadata } from '@/app/mosque/[slug]/page';
import sitemap from '@/app/sitemap';

describe('Phase 51C — Indiana (IN) Controlled Import & Activation', () => {
  it('1. Keeps IN and SC enabled', () => {
    expect(isStateEnabled('IN')).toBe(true);
    expect(isStateEnabled('SC')).toBe(true);
    expect(getEnabledStates().length).toBeGreaterThanOrEqual(19);
  });

  it('2. Imports exactly 57 IN records: 55 verified, 2 needs_review, 0 excluded', async () => {
    const inMosques = await mosqueRepository.getMosquesByState('IN');
    expect(inMosques.length).toBe(57);
    expect(inMosques.filter(m => m.dataStatus === 'verified').length).toBe(55);
    expect(inMosques.filter(m => m.dataStatus === 'needs_review').length).toBe(2);
    expect(inMosques.filter(m => m.dataStatus === 'excluded').length).toBe(0);
    expect(inMosques.every(m => m.stateCode === 'IN' && Boolean(m.placeId || m.cid))).toBe(true);
  });

  it('3. Keeps both IN needs_review records noindex, follow and excluded from sitemap', async () => {
    const inMosques = await mosqueRepository.getMosquesByState('IN');
    const reviewMosques = inMosques.filter(m => m.dataStatus === 'needs_review');
    expect(reviewMosques.length).toBe(2);

    const routes = await sitemap();
    const urls = new Set(routes.map(r => r.url));

    for (const m of reviewMosques) {
      const meta = await generateMosqueMetadata({ params: Promise.resolve({ slug: m.slug }) });
      expect(meta.robots).toEqual({ index: false, follow: true });
      expect(urls.has(getMosqueCanonicalUrl(m))).toBe(false);
    }
  });

  it('4. Preserves all 4 IN-colliding protected URLs and disambiguates the 4 new IN records', async () => {
    const skokieProtected = await mosqueRepository.findBySlug('masjid-as-sunnah');
    const haywardProtected = await mosqueRepository.findBySlug('masjid-muhajireen');
    const chicagoProtected = await mosqueRepository.findBySlug('masjid-e-noor');
    const phillyProtected = await mosqueRepository.findBySlug('masjid-mujahideen');

    expect(skokieProtected?.stateCode).toBe('IL');
    expect(haywardProtected?.stateCode).toBe('CA');
    expect(chicagoProtected?.stateCode).toBe('IL');
    expect(phillyProtected?.stateCode).toBe('PA');

    expect((await mosqueRepository.findBySlug('masjid-as-sunnah-south-bend-in'))?.stateCode).toBe('IN');
    expect((await mosqueRepository.findBySlug('masjid-muhajireen-fort-wayne-in'))?.stateCode).toBe('IN');
    expect((await mosqueRepository.findBySlug('masjid-e-noor-indianapolis-in'))?.stateCode).toBe('IN');
    expect((await mosqueRepository.findBySlug('masjid-mujahideen-south-bend-in'))?.stateCode).toBe('IN');
  });

  it('5. Qualifies Indianapolis and Fort Wayne as eligible IN cities and includes all 58 IN URLs in sitemap', async () => {
    const eligibleCities = await cityRepository.getEligibleCities('IN');
    expect(eligibleCities.map(c => c.slug).sort()).toEqual(['fort-wayne', 'indianapolis']);

    const routes = await sitemap();
    const urls = new Set(routes.map(r => r.url));
    expect(urls.size).toBe(routes.length);
    expect(urls.has('https://usmosques.com/mosques/indiana')).toBe(true);
    expect(urls.has('https://usmosques.com/mosques/indiana/indianapolis')).toBe(true);
    expect(urls.has('https://usmosques.com/mosques/indiana/fort-wayne')).toBe(true);

    const inVerified = (await mosqueRepository.getMosquesByState('IN')).filter(m => m.dataStatus === 'verified');
    for (const m of inVerified) {
      expect(urls.has(getMosqueCanonicalUrl(m))).toBe(true);
    }
  });
});
