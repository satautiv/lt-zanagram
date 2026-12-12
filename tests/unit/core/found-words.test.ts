import { describe, expect, it } from 'vitest';
import {
  foundCount,
  foundWordsList,
  newGame,
  submit,
  useDefinitionHint,
  useHint,
  type Puzzle,
} from '../../../src/core';
import { puzzleFrom } from './helpers';

// 3×3 board:   N A M      NAMAS 0 1 2 5 4
//              O S A      NOKE  0 3 6 7
//              K E L      SELA  4 7 8 5
// The test puzzle lists LESA (8 7 4 5) as an extra word.
const DEFINITIONS: Record<string, string> = {
  NAMAS: 'Pastatas, kuriame gyvenama.',
  NOKE: 'Bandomasis apibrėžimas.',
  SELA: 'Kitas bandomasis apibrėžimas.',
};
const board = (): Puzzle => {
  const p = puzzleFrom(
    3,
    'NAMOSAKEL',
    [
      ['NAMAS', [0, 1, 2, 5, 4]],
      ['NOKE', [0, 3, 6, 7]],
      ['SELA', [4, 7, 8, 5]],
    ],
    { extras: ['LESA'] },
  );
  return { ...p, words: p.words.map((w) => ({ ...w, definition: DEFINITIONS[w.word]! })) };
};

describe('found-words list (#91)', () => {
  it('is empty before anything is found', () => {
    const p = board();
    expect(foundWordsList(p, newGame(p))).toEqual({ required: [], extras: [] });
    expect(foundCount(newGame(p))).toBe(0);
  });

  it('lists required and extra words apart, most recent first, with definitions', () => {
    const p = board();
    let state = newGame(p);
    state = submit(p, state, [0, 3, 6, 7]).state; // NOKE
    state = submit(p, state, [8, 7, 4, 5]).state; // LESA, an extra word
    state = submit(p, state, [4, 7, 8, 5]).state; // SELA
    expect(foundWordsList(p, state)).toEqual({
      required: [
        { word: 'SELA', definition: DEFINITIONS.SELA },
        { word: 'NOKE', definition: DEFINITIONS.NOKE },
      ],
      extras: [{ word: 'LESA' }],
    });
    expect(foundCount(state)).toBe(3);
  });

  it("shows a found extra word's definition when the puzzle has one (#90)", () => {
    const p: Puzzle = {
      ...board(),
      extraDefinitions: { LESA: 'Bandomasis papildomo apibrėžimas.' },
    };
    const state = submit(p, newGame(p), [8, 7, 4, 5]).state; // LESA
    expect(foundWordsList(p, state).extras).toEqual([
      { word: 'LESA', definition: 'Bandomasis papildomo apibrėžimas.' },
    ]);
  });

  it('never shows an unfound word, even one a hint or definition hint is on', () => {
    const p = board();
    let state = submit(p, newGame(p), [0, 3, 6, 7]).state; // NOKE
    state = useHint(p, useDefinitionHint(p, state));
    expect(state.definitionsShown).toHaveLength(1);
    const list = foundWordsList(p, state);
    expect([...list.required, ...list.extras].map((e) => e.word)).toEqual(['NOKE']);
    expect(JSON.stringify(list)).not.toMatch(/NAMAS|SELA|Pastatas|Kitas/);
  });

  it('changes nothing in the state', () => {
    const p = board();
    const state = submit(p, newGame(p), [0, 3, 6, 7]).state;
    const before = structuredClone(state);
    foundWordsList(p, state);
    expect(state).toEqual(before);
  });
});
