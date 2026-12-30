import { describe, expect, it } from 'vitest';
import { buildAnimeFilterGraph, splitAnimeScenes } from './anime-renderer.js';

describe('procedural anime renderer', () => {
  it('builds an animated scene with layered character shapes and particles', () => {
    const graph = buildAnimeFilterGraph(1, 5, 1280, 720, 24, ['A hero enters the city']);
    expect(graph).toContain('drawbox');
    expect(graph).toContain('sin(t*1.6)');
    expect(graph).toContain('concat=n=1');
    expect(graph).toContain('format=yuv420p');
  });
  it('concatenates scene inputs in order', () => {
    const graph = buildAnimeFilterGraph(3, 15, 1280, 720, 24, ['one', 'two', 'three']);
    expect(graph).toContain('[0:v]');
    expect(graph).toContain('[1:v]');
    expect(graph).toContain('[2:v]');
    expect(graph).toContain('concat=n=3');
  });
  it('splits a script into bounded scenes', () => {
    expect(splitAnimeScenes('Opening shot.\\n\\nA hero arrives.')).toHaveLength(2);
  });
});
