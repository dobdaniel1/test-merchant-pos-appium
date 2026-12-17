import { el, tap, textOf } from '../support/elements.ts';

export const AppBar = {
  async title() {
    await el('title').waitForDisplayed();
    return textOf('title');
  },

  async waitForTitle(title: string, timeout = 20_000) {
    await browser.waitUntil(async () => (await textOf('title').catch(() => '')) === title, {
      timeout,
      timeoutMsg: `title never became "${title}"`,
    });
  },

  history: () => tap('nav_history'),
  signOut: () => tap('nav_sign_out'),
  back: () => tap('nav_back'),
};
