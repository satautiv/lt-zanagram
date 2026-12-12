import { describe, expect, it } from 'vitest';
import {
  canUseDefinitionHint,
  definitionHintWait,
  definitionHintsLeft,
  extraDefinition,
  giveUp,
  helpsFor,
  hintTargetFullyRevealed,
  newGame,
  pickDefinitionWord,
  shownDefinitions,
  revealedTiles,
  submit,
  useDefinitionHint,
  useHint,
  type Puzzle,
} from '../../../src/core';
import { puzzleFrom } from './helpers';

// 3×3 board:   N A M      NAMAS 0 1 2 5 4
//              O S A      NOKE  0 3 6 7
//              K E L      SELA  4 7 8 5
const DEFINITIONS: Record<string, string> = {
  NAMAS: 'Pastatas, kuriame gyvenama.',
  NOKE: 'Bandomasis apibrėžimas.',
  SELA: 'Kitas bandomasis apibrėžimas.',
};
const board = (id = '2026-11-05'): Puzzle => {
  const p = puzzleFrom(
    3,
    'NAMOSAKEL',
    [
      ['NAMAS', [0, 1, 2, 5, 4]],
      ['NOKE', [0, 3, 6, 7]],
      ['SELA', [4, 7, 8, 5]],
    ],
    { id },
  );
  return { ...p, words: p.words.map((w) => ({ ...w, definition: DEFINITIONS[w.word]! })) };
};
const pathOf = (p: Puzzle, word: string) => p.words.find((w) => w.word === word)!.path;

describe('definition hint (#83)', () => {
  it('gives as many as hints: half the required words, rounded up (#86)', () => {
    const p = board();
    expect(helpsFor(p)).toBe(2);
    let state = newGame(p);
    expect(definitionHintsLeft(p, state)).toBe(2);
    state = useDefinitionHint(p, state);
    expect(definitionHintsLeft(p, state)).toBe(1);
    state = useDefinitionHint(p, state);
    expect(definitionHintsLeft(p, state)).toBe(0);
    expect(canUseDefinitionHint(p, state)).toBe(false);
    expect(useDefinitionHint(p, state)).toBe(state);
  });

  it('shows two different unfound words, the same for every player', () => {
    const p = board();
    const twice = useDefinitionHint(p, useDefinitionHint(p, newGame(p)));
    expect(new Set(twice.definitionsShown).size).toBe(2);
    const again = useDefinitionHint(p, useDefinitionHint(p, newGame(p)));
    expect(again.definitionsShown).toEqual(twice.definitionsShown);
    const picks = new Set(
      Array.from({ length: 20 }, (_, d) => {
        const other = board(`2026-12-${String(d + 1).padStart(2, '0')}`);
        return pickDefinitionWord(other, newGame(other));
      }),
    );
    expect(picks.size).toBeGreaterThan(1); // the puzzle id seeds the choice
  });

  it('never picks a found word', () => {
    const p = board();
    let state = submit(p, newGame(p), pathOf(p, 'NAMAS')).state;
    state = submit(p, state, pathOf(p, 'NOKE')).state;
    expect(pickDefinitionWord(p, state)).toBe('SELA');
    state = useDefinitionHint(p, state);
    // Only shown or found words remain: nothing left to show.
    expect(canUseDefinitionHint(p, state)).toBe(false);
    expect(definitionHintsLeft(p, state)).toBe(1);
  });

  it('cannot be used once every unfound word’s definition is shown, even with uses left (#95)', () => {
    const p = board();
    let state = submit(p, newGame(p), pathOf(p, 'NAMAS')).state;
    expect(definitionHintWait(p, state)).toBeNull();
    state = useDefinitionHint(p, state);
    const shown = state.definitionsShown[0]!;
    const other = shown === 'NOKE' ? 'SELA' : 'NOKE';
    state = submit(p, state, pathOf(p, other)).state;
    // The one unfound word's definition is on show; a use is left but has nothing to show.
    expect(definitionHintsLeft(p, state)).toBe(1);
    expect(canUseDefinitionHint(p, state)).toBe(false);
    expect(definitionHintWait(p, state)).toBe('allShown');
    expect(useDefinitionHint(p, state)).toBe(state);
    // Once the puzzle is over there is nothing to wait for.
    expect(definitionHintWait(p, giveUp(state))).toBeNull();
  });

  it('has nothing to explain while it can be used or when no uses are left', () => {
    const p = board();
    expect(definitionHintWait(p, newGame(p))).toBeNull();
    const none = { ...newGame(p), definitionsShown: ['NOKE', 'SELA'] };
    expect(definitionHintsLeft(p, none)).toBe(0);
    expect(definitionHintWait(p, none)).toBeNull();
  });

  it('shows the definition and letter count, never the word, until it is found', () => {
    const p = board();
    let state = useDefinitionHint(p, newGame(p));
    const word = state.definitionsShown[0]!;
    expect(shownDefinitions(p, state)).toEqual([
      { definition: DEFINITIONS[word], letters: [...word].length },
    ]);
    expect(JSON.stringify(shownDefinitions(p, state))).not.toContain(word);
    state = submit(p, state, pathOf(p, word)).state;
    expect(shownDefinitions(p, state)).toEqual([]);
    expect(definitionHintsLeft(p, state)).toBe(1); // finding it doesn't give the use back
  });

  it('does nothing once the puzzle is over', () => {
    const p = board();
    const over = giveUp(useDefinitionHint(p, newGame(p)));
    expect(canUseDefinitionHint(p, over)).toBe(false);
    expect(useDefinitionHint(p, over)).toBe(over);
    expect(shownDefinitions(p, over)).toEqual([]);
  });
});

describe('extra-word definitions (#90)', () => {
  // MASE (2 5 4 7) traces on the board; its definition must never reach a helper.
  const withExtras = (id?: string): Puzzle => ({
    ...board(id),
    extras: ['MASE', 'KOSE'],
    extraDefinitions: { MASE: 'Papildomo žodžio apibrėžimas.', KOSE: 'Dar vienas.' },
  });

  it('are looked up by word; an extra without one has none', () => {
    const p = withExtras();
    expect(extraDefinition(p, 'MASE')).toBe('Papildomo žodžio apibrėžimas.');
    expect(extraDefinition({ ...p, extraDefinitions: { MASE: 'X.' } }, 'KOSE')).toBe('');
    expect(extraDefinition(board(), 'MASE')).toBe('');
    expect(extraDefinition(p, 'NAMAS')).toBe(''); // required words keep their own definition
  });

  it('are never shown by a definition hint, whatever the seed', () => {
    for (let d = 1; d <= 20; d++) {
      const p = withExtras(`2026-12-${String(d).padStart(2, '0')}`);
      let state = submit(p, newGame(p), [2, 5, 4, 7]).state; // MASE, found as an extra
      expect(state.extras).toEqual(['MASE']);
      while (canUseDefinitionHint(p, state)) state = useDefinitionHint(p, state);
      for (const word of state.definitionsShown) expect(['NAMAS', 'NOKE', 'SELA']).toContain(word);
      for (const { definition } of shownDefinitions(p, state)) {
        expect(Object.values(DEFINITIONS)).toContain(definition);
      }
    }
  });

  it('leave nothing to show once the required words are found or shown', () => {
    const p = withExtras();
    let state = submit(p, newGame(p), pathOf(p, 'NAMAS')).state;
    state = submit(p, state, pathOf(p, 'NOKE')).state;
    state = useDefinitionHint(p, state);
    expect(state.definitionsShown).toEqual(['SELA']);
    expect(canUseDefinitionHint(p, state)).toBe(false); // unfound extras don't count
    expect(pickDefinitionWord(p, state)).toBeNull();
  });
});

describe('definition hint and hint work on one word (#86)', () => {
  it('the next hint reveals the word whose definition is on show', () => {
    const p = board();
    // NAMAS is the longest word: without its definition the hint would never start there.
    const state = useHint(p, { ...newGame(p), definitionsShown: ['NAMAS'] });
    expect(state.hintTarget).toBe('NAMAS');
    expect(revealedTiles(p, state)).toEqual([0]);
  });

  it('takes the earliest shown definition first, then the next one', () => {
    const p = board();
    let state = useHint(p, { ...newGame(p), definitionsShown: ['NAMAS', 'SELA'] });
    expect(state.hintTarget).toBe('NAMAS');
    state = useHint(p, submit(p, state, pathOf(p, 'NAMAS')).state);
    expect(state.hintTarget).toBe('SELA');
  });

  it('ignores definitions of words already found', () => {
    const p = board();
    let state = { ...newGame(p), definitionsShown: ['NOKE'] };
    state = useHint(p, submit(p, state, pathOf(p, 'NOKE')).state);
    expect(state.hintTarget).toBe('SELA'); // the shortest word left
  });

  it('a definition hint shows the hint target first', () => {
    for (let d = 1; d <= 10; d++) {
      const p = board(`2026-12-${String(d).padStart(2, '0')}`);
      const hinted = useHint(p, newGame(p));
      expect(useDefinitionHint(p, hinted).definitionsShown).toEqual([hinted.hintTarget]);
    }
  });

  it('then picks another word once the target’s definition is on show', () => {
    const p = board();
    const shown = useDefinitionHint(p, useHint(p, newGame(p)));
    const next = useDefinitionHint(p, shown);
    expect(next.definitionsShown).toHaveLength(2);
    expect(next.definitionsShown[1]).not.toBe(shown.hintTarget);
  });
});

describe('definition hint and a fully revealed hint target (#96)', () => {
  // NOKE's 4 tiles are all revealed: the player can already see the word on the board.
  const revealed = (p: Puzzle) => ({ ...newGame(p), hintTarget: 'NOKE', hintRevealed: 4 });

  it('knows when the hint target is fully revealed', () => {
    const p = board();
    expect(hintTargetFullyRevealed(p, newGame(p))).toBe(false);
    expect(hintTargetFullyRevealed(p, { ...revealed(p), hintRevealed: 3 })).toBe(false);
    expect(hintTargetFullyRevealed(p, revealed(p))).toBe(true);
  });

  it('shows another unfound word, not the revealed target', () => {
    for (let d = 1; d <= 10; d++) {
      const p = board(`2026-12-${String(d).padStart(2, '0')}`);
      const state = revealed(p);
      expect(canUseDefinitionHint(p, state)).toBe(true);
      const word = useDefinitionHint(p, state).definitionsShown[0];
      expect(['NAMAS', 'SELA']).toContain(word);
    }
  });

  it('still shows a half-revealed target first (#86)', () => {
    for (let d = 1; d <= 10; d++) {
      const p = board(`2026-12-${String(d).padStart(2, '0')}`);
      const state = { ...revealed(p), hintRevealed: 2 };
      expect(pickDefinitionWord(p, state)).toBe('NOKE');
    }
  });

  it('spends no use when the revealed target is the only word left to show', () => {
    const p = board();
    let state = submit(p, revealed(p), pathOf(p, 'NAMAS')).state;
    state = submit(p, state, pathOf(p, 'SELA')).state;
    expect(state.hintTarget).toBe('NOKE');
    expect(pickDefinitionWord(p, state)).toBeNull();
    expect(canUseDefinitionHint(p, state)).toBe(false);
    expect(useDefinitionHint(p, state)).toBe(state);
    expect(definitionHintsLeft(p, state)).toBe(2);
    // The press waits for the revealed word to be found (#95).
    expect(definitionHintWait(p, state)).toBe('findRevealed');
  });

  it('waits for the revealed word, not "all shown", while its definition is not on show (#95)', () => {
    const p = board();
    let state = submit(p, revealed(p), pathOf(p, 'NAMAS')).state;
    state = useDefinitionHint(p, state);
    expect(state.definitionsShown).toEqual(['SELA']);
    expect(definitionHintWait(p, state)).toBe('findRevealed');
    const allShown = { ...state, definitionsShown: ['NOKE'] };
    expect(definitionHintWait(p, { ...allShown, definitionsShown: ['NOKE', 'SELA'] })).toBeNull(); // none left
    expect(definitionHintWait(p, submit(p, allShown, pathOf(p, 'SELA')).state)).toBe('allShown');
  });
});
