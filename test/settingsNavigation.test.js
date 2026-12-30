import { describe, it, expect } from 'vitest';
describe('gallery settings navigation and groups', () => {
  it('provides nine stable routes and safely normalizes missing or unknown hashes', async () => {
    const { settingSections, normalizeSettingsHash } = await import('@/utils/settingsNavigation');
    expect(settingSections.map(s => s.id)).toEqual(['status','gallery','page','upload','performance','security','others','ai','maintenance']);
    expect(normalizeSettingsHash('#gallery')).toBe('gallery');
    expect(normalizeSettingsHash('#others')).toBe('others');
    expect(normalizeSettingsHash('#upload-defaults')).toBe('upload-defaults');
    expect(normalizeSettingsHash('#unknown')).toBe('status');
    expect(normalizeSettingsHash('')).toBe('status');
  });
  it('splits upload defaults and appearance without losing unknown server fields', async () => {
    const { groupPageSettings } = await import('@/utils/settingsNavigation');
    const fields = [{id:'siteTitle'}, {id:'bkOpacity'}, {id:'defaultUploadChannel'}, {id:'defaultCompressQuality'}, {id:'futureServerField'}];
    const appearance = groupPageSettings(fields, false);
    const upload = groupPageSettings(fields, true);
    expect(appearance.flatMap(g=>g.items).map(s=>s.id)).toEqual(['siteTitle','bkOpacity','futureServerField']);
    expect(upload.flatMap(g=>g.items).map(s=>s.id)).toEqual(['defaultUploadChannel','defaultCompressQuality']);
    expect(appearance.flatMap(g=>g.items)[0]).toBe(fields[0]);
  });
  it('hides empty channel families only when no filter is selected', async () => {
    const { visibleChannelTypes } = await import('@/utils/settingsNavigation');
    const types = [{value:'s3'},{value:'cfr2'},{value:'webdav'}];
    const channels = k => k==='s3'?[{}]:[];
    expect(visibleChannelTypes(types,'',channels)).toEqual([types[0]]);
    expect(visibleChannelTypes(types,'webdav',channels)).toEqual([types[2]]);
  });
});
