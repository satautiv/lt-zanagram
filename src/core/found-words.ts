import type { GameState } from './game';
import { extraDefinition, type Puzzle } from './puzzle';

/** One word in the found-words list: the word and, when it has one, its definition. */
export interface FoundEntry {
  word: string;
  definition?: string;
}

/** What the found-words list shows during play (spec §5 Found words, #91). */
export interface FoundWordsList {
  /** Required words found, most recent first, each with its definition. */
  required: FoundEntry[];
  /** Extra words found, most recent first, each with its definition when it has one (#90). */
  extras: FoundEntry[];
}

/**
 * The words the player has already found, in two groups, most recent first. Only what the player
 * already knows: never an unfound word or its length.
 */
export function foundWordsList(puzzle: Puzzle, state: GameState): FoundWordsList {
  const definitions = new Map(puzzle.words.map((w) => [w.word, w.definition]));
  return {
    required: state.found
      .map(({ word }) => ({ word, definition: definitions.get(word) }))
      .reverse(),
    extras: state.extras
      .map((word) => ({ word, definition: extraDefinition(puzzle, word) || undefined }))
      .reverse(),
  };
}

/** How many words the player has found, required and extra together. */
export function foundCount(state: GameState): number {
  return state.found.length + state.extras.length;
}
