import { expect } from '@wdio/globals';
import { HistoryPage } from '../pages/history.page.ts';
import { ReceiptPage } from '../pages/receipt.page.ts';
import { SalePage } from '../pages/sale.page.ts';
import { CardPage } from '../pages/card.page.ts';
import { expiry, VISA } from '../support/cards.ts';
import { APP_PROXY_URL, PROXY_PORT, SWITCH_PORT } from '../support/env.ts';
import { freshSale, openHistory, sell, setUpApp } from '../support/flows.ts';
import { SwitchProxy } from '../support/proxy.ts';
import { byRrn, byStan, newTerminal, transactions, type Terminal } from '../support/switch.ts';

const SALE = 'POST /v1/transactions ';
const VOID = 'POST /v1/transactions/';
const REVERSAL = 'POST /v1/reversals ';

// The app waits 10 seconds for an answer before it treats a request as unanswered.
const NO_REPLY_WAIT = 40_000;

describe('switch faults', () => {
  let terminal: Terminal;
  const proxy = new SwitchProxy(PROXY_PORT, SWITCH_PORT);

  before(async () => {
    await proxy.up();
    terminal = await newTerminal('FA');
    // The app talks to the switch through the proxy for this whole spec.
    await setUpApp(terminal, APP_PROXY_URL);
  });

  beforeEach(async () => {
    proxy.reset();
    await proxy.up();
    await freshSale();
  });

  after(async () => {
    await proxy.down();
  });

  /** Keys a sale and presses Pay without waiting for an outcome. */
  async function startSale(amount: number) {
    await SalePage.key(amount);
    await SalePage.startCharge();
    await CardPage.waitForOpen();
    await CardPage.set(VISA, expiry());
    await CardPage.payNow();
  }

  it('Check that a sale whose answer is lost is reversed by STAN and the switch shows it reversed', async () => {
    proxy.on(SALE, 'lose-reply');
    await startSale(2100);
    await ReceiptPage.waitForOpen(NO_REPLY_WAIT);
    const r = await ReceiptPage.read();
    await expect(r.status).toBe('No reply');
    await expect(await ReceiptPage.message()).toBe(
      'The switch did not answer, so the transaction was reversed. Nothing was charged.',
    );
    await expect(proxy.seen(REVERSAL)).toBe(1);
    await expect((await byStan(terminal, r.stan))?.status).toBe('REVERSED');
  });

  it('Check that a reversal that cannot be sent is queued, shown, and sent before the next sale', async () => {
    proxy.on(SALE, 'lose-reply');
    proxy.on(REVERSAL, 'drop', 10);
    await startSale(2200);
    await ReceiptPage.waitForOpen(NO_REPLY_WAIT);
    const lost = await ReceiptPage.read();
    await expect(await ReceiptPage.message()).toBe(
      'The switch did not answer. A reversal is queued and will be sent before the next transaction.',
    );
    await expect((await byStan(terminal, lost.stan))?.status).toBe('APPROVED');

    await ReceiptPage.done();
    await expect(await SalePage.pending().getText()).toBe('1 reversal waiting to be sent');

    proxy.pass();
    const next = await sell({ amount: 2300 });
    await expect(next.status).toBe('Approved');
    await expect((await byStan(terminal, lost.stan))?.status).toBe('REVERSED');
    await ReceiptPage.done();
    await expect(SalePage.pending()).not.toBeExisting();
  });

  it('Check that a switch that cannot be reached charges nothing and keeps the amount for another try', async () => {
    const before = (await transactions(terminal)).length;
    await proxy.down();
    await startSale(2400);
    await expect(await SalePage.noticeText()).toBe('Cannot reach the switch. Nothing was charged.');
    await expect(await SalePage.amountText()).toBe('NGN 24.00');
    await expect((await transactions(terminal)).length).toBe(before);
    await expect(proxy.seen(REVERSAL)).toBe(0);
  });

  it('Check that a sale whose connection drops before the switch sees it is reversed and nothing is charged', async () => {
    const before = (await transactions(terminal)).length;
    proxy.on(SALE, 'drop');
    await startSale(2500);
    await ReceiptPage.waitForOpen(NO_REPLY_WAIT);
    const r = await ReceiptPage.read();
    // The phone cannot tell a dropped request from a lost answer, so it reverses to be safe.
    await expect(r.status).toBe('No reply');
    await expect(await ReceiptPage.message()).toBe(
      'The switch did not answer, so the transaction was reversed. Nothing was charged.',
    );
    await expect(proxy.seen(SALE)).toBe(1);
    await expect(proxy.seen(REVERSAL)).toBe(1);
    await expect((await transactions(terminal)).length).toBe(before);
  });

  it('Check that a void whose answer is lost can be tried again and ends voided', async () => {
    const r = await sell({ amount: 2600 });
    proxy.on(VOID, 'lose-reply');
    await ReceiptPage.voidIt();
    await browser.waitUntil(async () => (await ReceiptPage.notice().catch(() => '')) !== '', { timeout: NO_REPLY_WAIT });
    await expect(await ReceiptPage.notice()).toBe('The switch did not answer. It is not voided yet, try again.');
    await expect(await ReceiptPage.status()).toBe('Approved');
    // The switch did void it; the phone just never heard.
    await expect((await byRrn(terminal, r.rrn!)).status).toBe('VOIDED');

    await ReceiptPage.voidIt();
    await browser.waitUntil(async () => (await ReceiptPage.status()) === 'Voided');
  });

  it('Check that history says the switch cannot be reached, and Refresh recovers once it is back', async () => {
    await proxy.down();
    await openHistory();
    await expect(await HistoryPage.errorText()).toBe('Cannot reach the switch');
    await proxy.up();
    await HistoryPage.refresh();
    await HistoryPage.waitForLoaded();
    await expect((await HistoryPage.visibleRrns()).length).toBeGreaterThan(0);
  });
});
