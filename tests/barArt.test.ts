import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import art from '../assets/scenes/bar/bar.json';
import { VIEW_H, VIEW_W } from '../src/camera/Camera';
import { BAR_TABLE } from '../src/rendering/interlude/InterludeBackgrounds';
import { INTERLUDE01_LAYOUT as first } from '../src/story/Interlude01Director';
import { LAYOUT02 as second } from '../src/story/Interlude02Director';

describe('Shared cellar set', () => {
  it('matches the native canvas and both table contact points without resampling', () => {
    for (const item of art.items) {
      const png = readFileSync('assets/scenes/bar/' + item.src);
      expect(png.toString('ascii', 1, 4)).toBe('PNG');
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([item.w, item.h]);
    }
    expect(art.items.find(i => i.id === 'room')).toMatchObject({ x: 0, y: 0, w: VIEW_W, h: VIEW_H });
    const table = art.items.find(i => i.front)!;
    expect(table.x).toBe(BAR_TABLE.x0);
    expect(table.x + table.w).toBe(BAR_TABLE.x1);
    expect(table.y).toBe(BAR_TABLE.top);
    expect(table.y + table.h).toBe(first.floorY);
    expect(table.y + table.h).toBe(second.floorY);
    for (const x of [first.bar.widow + first.bar.envelopeDx, second.bar.papers, second.bar.papersHis]) {
      expect(x).toBeGreaterThan(table.x);
      expect(x).toBeLessThan(table.x + table.w);
    }
  });
});
