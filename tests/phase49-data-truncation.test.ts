import { describe, it, expect } from 'vitest';
import { mosqueRepository } from '@/lib/data/mosque-repository';
import { getEnabledStates } from '@/lib/config/state-registry';
import { generateStaticParams, generateMetadata as generateMosqueMetadata } from '@/app/mosque/[slug]/page';
import { metadata as nearMeMetadata } from '@/app/mosque-near-me/page';
import sitemap from '@/app/sitemap';
import { getMosqueCanonicalUrl } from '@/lib/seo/mosque-url';

describe('Phase 49 — Remove Mosque Data Truncation Safely', () => {
  it('1. getAllPublishable returns more than 2,500 records without silent truncation', async () => {
    const allPublishable = await mosqueRepository.getAllPublishable();
    const { total } = await mosqueRepository.search({ status: 'all', limit: 1 });

    expect(allPublishable.length).toBeGreaterThan(2500);
    expect(allPublishable.length).toBe(total);
    expect(allPublishable.length).toBe(2840);
    expect(allPublishable.every(m => m.dataStatus !== 'excluded')).toBe(true);
  });

  it('2. search({ limit: Infinity }) returns all matching records while default search remains paginated at 50', async () => {
    const defaultResult = await mosqueRepository.search({ status: 'all' });
    expect(defaultResult.mosques.length).toBe(50);
    expect(defaultResult.total).toBe(2840);

    const unboundedResult = await mosqueRepository.search({ status: 'all', limit: Infinity });
    expect(unboundedResult.mosques.length).toBe(unboundedResult.total);
    expect(unboundedResult.mosques.length).toBe(2840);
  });

  it('3. State scoping and enabled-state restrictions remain enforced', async () => {
    const enabledCodes = new Set(getEnabledStates().map(s => s.code));
    const allPublishable = await mosqueRepository.getAllPublishable();

    expect(allPublishable.every(m => enabledCodes.has(m.stateCode))).toBe(true);
    expect(allPublishable.some(m => ['CT', 'IN', 'SC', 'TN', 'WA'].includes(m.stateCode))).toBe(false);

    const caOnly = await mosqueRepository.getAllPublishable('CA');
    expect(caOnly.length).toBe(399);
    expect(caOnly.every(m => m.stateCode === 'CA')).toBe(true);
  });

  it('4. No duplicate records or slugs are introduced', async () => {
    const allPublishable = await mosqueRepository.getAllPublishable();
    const ids = new Set(allPublishable.map(m => m.id));
    const slugs = new Set(allPublishable.map(m => m.slug));

    expect(ids.size).toBe(allPublishable.length);
    expect(slugs.size).toBe(allPublishable.length);
  });

  it('5. generateStaticParams returns all publishable mosque slugs without a 3,000 cap', async () => {
    const params = await generateStaticParams();
    const allPublishable = await mosqueRepository.getAllPublishable();
    const paramSlugs = new Set(params.map(p => p.slug));

    expect(params.length).toBe(allPublishable.length);
    expect(paramSlugs.size).toBe(allPublishable.length);

    // Spot-check both a verified and a needs_review mosque resolve via findBySlug
    const verified = allPublishable.find(m => m.dataStatus === 'verified')!;
    const needsReview = allPublishable.find(m => m.dataStatus === 'needs_review')!;
    expect(paramSlugs.has(verified.slug)).toBe(true);
    expect(paramSlugs.has(needsReview.slug)).toBe(true);
    expect(await mosqueRepository.findBySlug(verified.slug)).not.toBeNull();
    expect(await mosqueRepository.findBySlug(needsReview.slug)).not.toBeNull();
  });

  it('6. needs_review records retain noindex, follow and stay excluded from sitemap', async () => {
    const allPublishable = await mosqueRepository.getAllPublishable();
    const needsReview = allPublishable.filter(m => m.dataStatus === 'needs_review');
    expect(needsReview.length).toBe(191);

    const sampleMeta = await generateMosqueMetadata({
      params: Promise.resolve({ slug: needsReview[0].slug }),
    });
    expect(sampleMeta.robots).toEqual({ index: false, follow: true });

    const sitemapEntries = await sitemap();
    const sitemapUrls = new Set(sitemapEntries.map(e => e.url));
    for (const m of needsReview) {
      expect(sitemapUrls.has(getMosqueCanonicalUrl(m))).toBe(false);
    }
  });

  it('7. /mosque-near-me remains noindex, follow and excluded from sitemap', async () => {
    expect(nearMeMetadata.robots).toEqual({ index: false, follow: true });

    const sitemapEntries = await sitemap();
    const hasNearMe = sitemapEntries.some(e => e.url.includes('/mosque-near-me'));
    expect(hasNearMe).toBe(false);
  });
});
