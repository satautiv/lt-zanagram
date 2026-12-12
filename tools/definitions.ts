// Drafting definitions for required words and extra words (spec §7 Definitions).
//   npm run definitions -- export [--extras] [--from YYYY-MM-DD] [--out data/reports/definitions.tsv]
//     Lists every required word (or, with --extras, every extra word) still without a definition,
//     one `WORD<TAB>` line each; a word already defined on another day, as either kind, comes
//     pre-filled.
//   npm run definitions -- apply <file.tsv> [--overwrite]
//     Fills definitions in public/puzzles from `WORD<TAB>definition` lines, checking each one. A
//     line fills the word wherever it appears, as a required word or as an extra word.
// The TSV names answers, so keep it in data/reports/ (gitignored).
import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { extraDefinition, toLower, type Puzzle } from '../src/core';
import { readPuzzles, writeIndex, writePuzzle } from './puzzle-files';

const DIR = 'public/puzzles';
const DEFINITION_MAX = 80;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    extras: { type: 'boolean', default: false },
    from: { type: 'string', default: '0000-00-00' },
    out: { type: 'string', default: 'data/reports/definitions.tsv' },
    overwrite: { type: 'boolean', default: false },
  },
});

/** Why a definition can't be used, or null when it is fine. */
function definitionProblem(word: string, definition: string): string | null {
  const length = [...definition].length;
  if (length === 0) return 'empty';
  if (length >= DEFINITION_MAX) return `${length} characters (must be under ${DEFINITION_MAX})`;
  if (toLower(definition).includes(toLower(word))) return 'gives the word away';
  return null;
}

/** Extra words of a puzzle that have no definition yet. */
const undefinedExtras = (p: Puzzle) => p.extras.filter((w) => !extraDefinition(p, w));

const puzzles = readPuzzles(DIR);
const [command, file] = positionals;

if (command === 'export') {
  const known = new Map<string, string>();
  for (const p of puzzles) {
    for (const [word, definition] of Object.entries(p.extraDefinitions ?? {}))
      if (definition) known.set(word, definition);
    for (const w of p.words) if (w.definition) known.set(w.word, w.definition);
  }
  const missing = new Set(
    puzzles
      .filter((p) => p.id >= values.from)
      .flatMap((p) =>
        values.extras
          ? undefinedExtras(p)
          : p.words.filter((w) => !w.definition).map((w) => w.word),
      ),
  );
  const lines = [...missing].sort().map((w) => `${w}\t${known.get(w) ?? ''}`);
  writeFileSync(values.out, lines.join('\n') + '\n');
  console.log(`${lines.length} ${values.extras ? 'extra ' : ''}words to define → ${values.out}`);
} else if (command === 'apply' && file) {
  const definitions = new Map<string, string>();
  const problems: string[] = [];
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    if (!line.trim()) continue;
    const [word = '', definition = ''] = line.split('\t').map((s) => s.trim());
    const problem = definitionProblem(word, definition);
    if (problem) problems.push(`${word}: ${problem}`);
    else definitions.set(word, definition);
  }
  let filled = 0;
  const missing = new Set<string>();
  const changed: Puzzle[] = [];
  for (const puzzle of puzzles) {
    let touched = false;
    for (const w of puzzle.words) {
      if (w.definition && !values.overwrite) continue;
      const definition = definitions.get(w.word);
      if (definition === undefined) {
        if (!w.definition) missing.add(w.word);
        continue;
      }
      if (definition !== w.definition) {
        w.definition = definition;
        touched = true;
        filled++;
      }
    }
    // Extra-word definitions follow the extras' order (#90).
    const extraDefinitions: Record<string, string> = {};
    for (const word of puzzle.extras) {
      const old = extraDefinition(puzzle, word);
      const definition = old && !values.overwrite ? old : (definitions.get(word) ?? old);
      if (definition) extraDefinitions[word] = definition;
      if (definition !== old) {
        touched = true;
        filled++;
      }
    }
    if (Object.keys(extraDefinitions).length > 0) puzzle.extraDefinitions = extraDefinitions;
    if (touched) changed.push(puzzle);
  }
  for (const puzzle of changed) writePuzzle(DIR, puzzle);
  if (changed.length) writeIndex(DIR);
  console.log(`${filled} definitions written to ${changed.length} puzzles`);
  for (const p of problems) console.log(`  rejected  ${p}`);
  if (missing.size) console.log(`  still missing (${missing.size}): ${[...missing].join(', ')}`);
  const extrasLeft = new Set(puzzles.flatMap(undefinedExtras)).size;
  if (extrasLeft) console.log(`  ${extrasLeft} extra words still without one (export --extras)`);
  process.exit(problems.length || missing.size ? 2 : 0);
} else {
  console.error('Usage: npm run definitions -- export [--extras] | apply <file.tsv> [--overwrite]');
  process.exit(1);
}
