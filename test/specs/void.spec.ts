import { expect } from '@wdio/globals';
import { HistoryPage } from '../pages/history.page.ts';
import { ReceiptPage } from '../pages/receipt.page.ts';
import { byText, el, scrollTo, tap } from '../support/elements.ts';
import { freshSale, openHistory, sell, setUpApp } from '../support/flows.ts';
import { byRrn, newTerminal, type Terminal } from '../support/switch.ts';

describe('void', () => {
  let terminal: Terminal;

  before(async () => {
    terminal = await newTerminal('VD');
    await setUpApp(terminal);
  });
  beforeEach(freshSale);

  it('Check that Void sale asks for confirmation and says it cannot be undone', async () => {
    await sell({ amount: 1100 });
    await scrollTo('receipt_void');
    await tap('receipt_void');
    await expect(byText('Void this transaction?')).toBeDisplayed();
    await expect(byText('It is cancelled in full and will not be settled. This cannot be undone.')).toBeDisplayed();
    await tap('void_dismiss');
  });

  it('Check that a confirmed void shows Voided and the switch records a void, not a reversal', async () => {
    const r = await sell({ amount: 1200 });
    await expect(await ReceiptPage.voidLabel()).toBe('Void sale');
    await ReceiptPage.voidIt();
    await browser.waitUntil(async () => (await ReceiptPage.status()) === 'Voided');
    await expect(await ReceiptPage.hasVoid()).toBe(false);
    await expect((await byRrn(terminal, r.rrn!)).status).toBe('VOIDED');
  });

  it('Check that Keep in the void dialog leaves the sale approved on the phone and on the switch', async () => {
    const r = await sell({ amount: 1300 });
    await ReceiptPage.voidIt(false);
    await expect(el('void_confirm')).not.toBeExisting();
    await expect(await ReceiptPage.status()).toBe('Approved');
    await expect((await byRrn(terminal, r.rrn!)).status).toBe('APPROVED');
  });

  it('Check that a refund offers Void refund and can be voided', async () => {
    const r = await sell({ amount: 400, refund: true });
    await expect(await ReceiptPage.voidLabel()).toBe('Void refund');
    await ReceiptPage.voidIt();
    await browser.waitUntil(async () => (await ReceiptPage.status()) === 'Voided');
    await expect((await byRrn(terminal, r.rrn!)).status).toBe('VOIDED');
  });

  it('Check that a declined purchase offers no void', async () => {
    await sell({ amount: 1051 });
    await expect(await ReceiptPage.hasVoid()).toBe(false);
  });

  it('Check that a voided sale is listed as Voided in history', async () => {
    const r = await sell({ amount: 1400 });
    await ReceiptPage.voidIt();
    await browser.waitUntil(async () => (await ReceiptPage.status()) === 'Voided');
    await ReceiptPage.done();
    await openHistory();
    await expect(await HistoryPage.statusOf(r.rrn!)).toBe('Voided');
  });
});
