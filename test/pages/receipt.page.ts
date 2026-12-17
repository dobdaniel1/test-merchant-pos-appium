import { el, isShown, scrollTo, tap, textOf } from '../support/elements.ts';

export type Receipt = {
  status: string;
  type: string;
  amount: string;
  pan: string;
  response?: string;
  authCode?: string;
  rrn?: string;
  stan: string;
};

const optional = async (id: string) => ((await el(id).isExisting()) ? textOf(id) : undefined);

export const ReceiptPage = {
  async waitForOpen(timeout = 30_000) {
    await el('receipt_status').waitForDisplayed({ timeout });
  },

  async status() {
    return textOf('receipt_status');
  },

  async read(): Promise<Receipt> {
    return {
      status: await textOf('receipt_status'),
      type: await textOf('receipt_type'),
      amount: await textOf('receipt_amount'),
      pan: await textOf('receipt_pan'),
      response: await optional('receipt_response'),
      authCode: await optional('receipt_auth_code'),
      rrn: await optional('receipt_rrn'),
      stan: await textOf('receipt_stan'),
    };
  },

  async message() {
    return textOf('receipt_message');
  },

  async notice() {
    await el('receipt_notice').waitForDisplayed();
    return textOf('receipt_notice');
  },

  async hasVoid() {
    return isShown('receipt_void');
  },

  async voidLabel() {
    await scrollTo('receipt_void');
    return textOf('receipt_void');
  },

  /** Taps Void, then the dialog's Void or Keep. */
  async voidIt(confirm = true) {
    await scrollTo('receipt_void');
    await tap('receipt_void');
    await tap(confirm ? 'void_confirm' : 'void_dismiss');
  },

  async done() {
    await scrollTo('receipt_done');
    await tap('receipt_done');
  },
};
