import { el, replaceText, scrollTo, tap, textOf } from '../support/elements.ts';

export const CardPage = {
  pan: () => el('card_pan'),
  expiry: () => el('card_expiry'),
  error: () => el('card_error'),
  pay: () => el('card_pay'),

  async waitForOpen() {
    await this.pan().waitForDisplayed();
  },

  async amountText() {
    return textOf('card_amount');
  },

  /** Keys the card on the app's own keypad, the way a merchant does. */
  async keyIn(pan: string, expiryMmYy: string) {
    await this.pan().click();
    for (const d of pan) await tap(`key_${d}`);
    await this.expiry().click();
    for (const d of expiryMmYy) await tap(`key_${d}`);
  },

  /** Sets both fields through accessibility text entry, the fast path for tests that are not about typing. */
  async set(pan: string, expiryMmYy: string) {
    await replaceText(this.pan(), pan);
    await replaceText(this.expiry(), expiryMmYy);
  },

  async panText() {
    return this.pan().getText();
  },

  async expiryText() {
    return this.expiry().getText();
  },

  async payNow() {
    await scrollTo('card_pay');
    await tap('card_pay');
  },

  async cancel() {
    await scrollTo('card_cancel');
    await tap('card_cancel');
  },

  async errorText() {
    await this.error().waitForDisplayed();
    return textOf('card_error');
  },
};
