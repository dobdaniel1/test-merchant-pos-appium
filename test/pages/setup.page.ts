import { el, replaceText, tap, textOf } from '../support/elements.ts';

export type SetupDetails = { url?: string; terminalId: string; merchantId: string; key: string };

export const SetupPage = {
  url: () => el('setup_url'),
  terminalId: () => el('setup_terminal_id'),
  merchantId: () => el('setup_merchant_id'),
  key: () => el('setup_key'),
  error: () => el('setup_error'),

  async waitForOpen() {
    await el('setup_connect').waitForDisplayed();
  },

  /** Fills each field through accessibility text entry. */
  async fill(d: SetupDetails) {
    if (d.url !== undefined) await replaceText(this.url(), d.url);
    await replaceText(this.terminalId(), d.terminalId);
    await replaceText(this.merchantId(), d.merchantId);
    await replaceText(this.key(), d.key);
    if (await driver.isKeyboardShown()) await driver.hideKeyboard();
  },

  async connect() {
    await tap('setup_connect');
  },

  async errorText() {
    await this.error().waitForDisplayed();
    return textOf('setup_error');
  },
};
