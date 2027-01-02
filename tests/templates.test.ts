import { describe, expect, it, vi } from 'vitest';
import { restoreTemplateFavorites, TEMPLATES, TEMPLATE_CATEGORIES } from '../src/lib/templates';
import { BUILT_IN_ANIMATIONS } from '../src/lib/animation';
import { BUILT_IN_FONTS } from '../src/lib/styles';
import { withTemplate } from '../src/lib/apply';
import { useApp } from '../src/store/app';

vi.mock('../src/lib/db', () => {
  const kv = new Map<string, unknown>();
  return {
    db: {
      reconcile: async () => {},
      all: async () => [],
      get: async (_store: string, key: string) => structuredClone(kv.get(key)),
      put: async (_store: string, key: string, value: unknown) => { kv.set(key, structuredClone(value)); },
    },
  };
});

describe('template library', () => {
  it('redirects retired favorites once, keeping the first occurrence in order', () => {
    expect(restoreTemplateFavorites([
      'tpl_cover_line', 'tpl_staircase', 'tpl_cherry_drop', 'tpl_red_motion',
      'tpl_missing', 'tpl_point_card', 'tpl_in_my_words',
    ])).toEqual(['tpl_red_motion', 'tpl_in_my_words', 'tpl_tangerine_plus']);
  });

  it('does not repeat a design under a different name or palette', () => {
    const signatures = TEMPLATES.map(t => JSON.stringify(t.style, (key, value) =>
      /^(id|name|fill|glow|.*color)$/i.test(key) ? undefined : value));
    expect(new Set(signatures).size).toBe(TEMPLATES.length);
  });

  it('has one motion per combination of animation, timing and emphasis', () => {
    const signatures = BUILT_IN_ANIMATIONS.map(a => [
      a.level, a.entrance === 'None' ? '' : a.timing, a.entrance, a.emphasis, a.exit, a.target, a.direction,
    ].join('|'));
    expect(new Set(signatures).size).toBe(BUILT_IN_ANIMATIONS.length);
  });

  it('lists every template in one category with fonts available offline', () => {
    expect(new Set(TEMPLATES.map(t => t.category))).toEqual(new Set(TEMPLATE_CATEGORIES));
    for (const { style } of TEMPLATES) {
      expect(BUILT_IN_FONTS).toContain(style.fontFamily);
      if (style.keyword?.font) expect(BUILT_IN_FONTS).toContain(style.keyword.font);
    }
  });

  it('puts artwork last and keeps the former themes searchable', () => {
    expect(TEMPLATE_CATEGORIES.slice(0, 3)).toEqual(['Creator', 'Editorial', 'Cinematic']);
    expect(TEMPLATE_CATEGORIES.at(-1)).toBe('Artistic');
    const art = TEMPLATES.filter(t => t.style.artwork);
    expect(art.every(t => t.category === 'Artistic')).toBe(true);
    expect(art.find(t => t.id === 'tpl_cut_paste')?.tags).toContain('Paper & collage');
  });

  it.each(['Creator', 'Editorial', 'Cinematic'])('leads %s with readable, stationary subtitles', category => {
    const presets = TEMPLATES.filter(t => t.category === category).slice(0, 6);
    expect(presets).toHaveLength(6);
    for (const { animationId, style } of presets) {
      expect(animationId).toBe('clean');
      expect(style).toMatchObject({ layout: 'subtitle', wrap: true, maxLines: 2, tilt: 0, opacity: 1 });
      expect(style.artwork).toBeUndefined();
      expect(style.y).toBeGreaterThanOrEqual(style.safeMargin);
      expect(style.y).toBeLessThanOrEqual(100 - style.safeMargin);
      if (style.highlightActive) expect(style.inactiveColor).toBe(style.color);
    }
  });

  it('retains artwork through project serialization without mutating the preset', () => {
    const collection = TEMPLATES.filter(t => t.style.artwork);
    expect(new Set(collection.map(t => t.style.artwork)).size).toBeGreaterThanOrEqual(20);
    for (const t of collection) {
      const result = withTemplate({ captions: [], styles: [] }, t, 'all');
      expect(JSON.parse(JSON.stringify(result)).styles[0]).toEqual(t.style);
      result.styles[0].hideArtwork = true;
      expect(t.style.hideArtwork).toBeUndefined();
    }
  });

  it('restores and removes template favorites independently from favorite fonts', async () => {
    const { init, toggleFavorite, toggleTemplateFavorite } = useApp.getState();
    const id = TEMPLATES[0].id;
    toggleFavorite('Anton');
    toggleTemplateFavorite(id);
    useApp.setState({ favoriteTemplates: [], favoriteFonts: [] });
    await init();
    expect(useApp.getState().favoriteTemplates).toEqual([id]);
    toggleTemplateFavorite(id);
    await init();
    expect(useApp.getState().favoriteTemplates).toEqual([]);
    expect(useApp.getState().favoriteFonts).toEqual(['Anton']);
  });
});
