import { expect, test, type Page } from './fixtures';
import { readFileSync } from 'node:fs';
import type { Puzzle } from '../../src/core';

const puzzle = JSON.parse(
  readFileSync(new URL('../../src/game/fixtures/2026-11-06.json', import.meta.url), 'utf8'),
) as Puzzle;

const button = (page: Page) => page.getByRole('button', { name: /^Rasti žodžiai/ });
const list = (page: Page) => page.getByRole('dialog', { name: 'Rasti žodžiai' });
const words = (page: Page, group: string) =>
  list(page).getByRole('list', { name: group }).locator('.word');

async function typeWord(page: Page, word: string): Promise<void> {
  await page.locator('.board').waitFor(); // the puzzle loads asynchronously
  for (const key of [...word.toLowerCase(), 'Enter']) {
    await page.evaluate((k) => window.dispatchEvent(new KeyboardEvent('keydown', { key: k })), key);
  }
}

/** The saved progress, without the play time, which keeps running. */
async function savedProgress(page: Page): Promise<unknown> {
  const raw = await page.evaluate((id) => localStorage.getItem(`zt:v1:progress:${id}`), puzzle.id);
  const progress = JSON.parse(raw!) as { state: { elapsedMs?: number } };
  delete progress.state.elapsedMs;
  return progress;
}

test('lists the words found, newest first, and never an unfound one', async ({ page }) => {
  await page.goto('./');
  await expect(button(page).locator('.badge')).toBeHidden();
  await button(page).click();
  await expect(list(page)).toBeVisible();
  await expect(list(page)).toContainText('Dar neradote nė vieno žodžio.');
  await list(page).getByRole('button', { name: 'Uždaryti' }).click();
  await expect(list(page)).toBeHidden();

  const [first, second, ...unfound] = puzzle.words;
  const extra = puzzle.extras[0]!;
  await typeWord(page, first!.word);
  await typeWord(page, extra);
  await typeWord(page, second!.word);
  await expect(page.getByRole('status')).toHaveText('Liko 7 žodžiai');
  await expect(button(page).locator('.badge')).toHaveText('3');
  await expect(button(page)).toHaveAccessibleName('Rasti žodžiai. Rasti 3 žodžiai');

  await button(page).click();
  await expect(words(page, 'Galvosūkio žodžiai')).toHaveText([second!.word, first!.word]);
  await expect(list(page)).toContainText(first!.definition);
  await expect(list(page)).toContainText(second!.definition);
  await expect(words(page, 'Papildomi žodžiai')).toHaveText([extra]);
  for (const { definition } of unfound) await expect(list(page)).not.toContainText(definition);
  await expect(list(page).locator('.word')).toHaveCount(3);

  // Escape closes it; the board takes typing again.
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeHidden();
  await typeWord(page, unfound[0]!.word);
  await expect(page.getByRole('status')).toHaveText('Liko 6 žodžiai');
});

test('works from the keyboard and gives focus back to its button', async ({ page }) => {
  await page.goto('./');
  await button(page).focus();
  // Space: Enter belongs to the board, which submits a typed word with it.
  await page.keyboard.press('Space');
  await expect(list(page)).toBeVisible();
  await expect(list(page).getByRole('button', { name: 'Uždaryti' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeHidden();
  await expect(button(page)).toBeFocused();
});

test('opening it keeps the timer running and changes nothing saved', async ({ page }) => {
  await page.goto('./');
  await typeWord(page, puzzle.words[0]!.word);
  await expect(page.getByRole('status')).toHaveText('Liko 8 žodžiai');
  const before = await savedProgress(page);

  await button(page).click();
  await expect(list(page)).toBeVisible();
  const time = await page.locator('.timer').textContent();
  await page.waitForTimeout(2_200);
  expect(await page.locator('.timer').textContent()).not.toBe(time);
  await page.keyboard.press('Escape');
  await expect(list(page)).toBeHidden();

  expect(await savedProgress(page)).toEqual(before);
  await expect(page.getByRole('status')).toHaveText('Liko 8 žodžiai');
});

test('is readable in light mode too', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => (document.documentElement.dataset.theme = 'light'));
  await typeWord(page, puzzle.words[0]!.word);
  await button(page).click();
  const colors = await list(page).evaluate((dialog) => {
    const style = getComputedStyle(dialog);
    return { bg: style.backgroundColor, fg: style.color };
  });
  expect(colors).toEqual({ bg: 'rgb(244, 241, 234)', fg: 'rgb(34, 32, 28)' });
});
