import { foundWordsList, type FoundEntry, type GameState, type Puzzle } from '../core';
import { t, type StringKey } from '../i18n';
import { iconButton } from './toolbar';

function node<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.className = className;
  if (text !== undefined) el.textContent = text;
  return el;
}

/**
 * The found-words list (spec §5 Found words, #91), opened from the toolbar during play: the
 * required words found, each with its definition, and the extra words found, in two groups, most
 * recent first. It shows only what the player already knows, and opening it neither pauses the
 * timer nor changes the game.
 */
export class FoundWordsDialog {
  readonly element: HTMLDialogElement;
  private readonly body: HTMLElement;

  constructor() {
    this.element = node('dialog', 'info-dialog found-words');
    this.element.setAttribute('aria-labelledby', 'found-words-title');

    const header = node('div', 'found-words-header');
    const title = node('h2', 'menu-title', t('foundWords.title'));
    title.id = 'found-words-title';
    const close = iconButton('close', t('foundWords.close'));
    close.addEventListener('click', () => this.close());
    header.append(title, close);

    this.body = node('div', 'found-words-body');
    this.element.append(header, this.body);
    // Escape closes it natively; so does a click on the backdrop.
    this.element.addEventListener('click', (event) => {
      if (event.target === this.element) this.close();
    });
  }

  update(puzzle: Puzzle, state: GameState): void {
    const { required, extras } = foundWordsList(puzzle, state);
    const groups = [
      group('found-words-required', 'foundWords.required', required),
      group('found-words-extras', 'foundWords.extras', extras),
    ].filter((g) => g !== null);
    this.body.replaceChildren(
      ...(groups.length > 0 ? groups : [node('p', 'info-text', t('foundWords.empty'))]),
    );
  }

  open(): void {
    if (!this.element.open) this.element.showModal();
  }

  close(): void {
    if (this.element.open) this.element.close();
  }
}

/** One group of found words under its heading; nothing when the group is empty. */
function group(id: string, heading: StringKey, entries: FoundEntry[]): HTMLElement | null {
  if (entries.length === 0) return null;
  const section = node('section', 'found-words-group');
  const title = node('h3', 'results-heading', t(heading));
  title.id = id;
  const list = node('ol', 'word-list');
  list.setAttribute('aria-labelledby', id);
  list.append(...entries.map(row));
  section.append(title, list);
  return section;
}

function row({ word, definition }: FoundEntry): HTMLLIElement {
  const item = node('li', 'word-row');
  const text = node('div', 'word-text');
  text.append(node('span', 'word', word));
  if (definition) text.append(node('span', 'definition', definition));
  item.append(text);
  return item;
}
