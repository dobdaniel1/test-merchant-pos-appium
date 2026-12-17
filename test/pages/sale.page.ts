import { el, tap, textOf } from '../support/elements.ts';

export const SalePage = {
  amount: () => el('sale_amount'),
  charge: () => el('sale_charge'),
  notice: () => el('sale_notice'),
  pending: () => el('sale_pending'),

  async waitForOpen() {
    await this.amount().waitForDisplayed({ timeout: 20_000 });
  },

  async amountText() {
    return textOf('sale_amount');
  },

  /** Presses keys such as "1", "00" or "back". */
  async press(...keys: string[]) {
    for (const k of keys) await tap(`key_${k}`);
  },

  /** Keys an amount in minor units: 1250 becomes NGN 12.50. */
  async key(minor: number) {
    await this.press(...String(minor).split(''));
  },

  async refund(on = true) {
    await tap(on ? 'mode_refund' : 'mode_sale');
  },

  async chargeLabel() {
    return textOf('sale_charge');
  },

  async startCharge() {
    await tap('sale_charge');
  },

  async noticeText() {
    await this.notice().waitForDisplayed();
    return textOf('sale_notice');
  },
};
