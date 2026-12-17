import { expect } from '@wdio/globals';
import { HistoryPage } from '../pages/history.page.ts';
import { ReceiptPage } from '../pages/receipt.page.ts';
import { VERVE } from '../support/cards.ts';
import { el, scrollTo, textOf } from '../support/elements.ts';
import { freshSale, openHistory, sell, setUpApp } from '../support/flows.ts';
import { allHostsUp, byRrn, closeBatch, newTerminal, retryReversals, setHost, type Terminal } from '../support/switch.ts';

// These change switch-wide state (hosts, the settlement batch), so they run last and put it back.
describe('issuer hosts and settlement', () => {
  let terminal: Terminal;

  before(async () => {
    await allHostsUp();
    terminal = await newTerminal('GL');
    await setUpApp(terminal);
  });
  beforeEach(freshSale);
  afterEach(allHostsUp);

  it('Check that a Visa sale is approved by the backup processor when the issuer host is down', async () => {
    await setHost('host-a', 'down');
    const r = await sell({ amount: 3100 });
    await expect(r.status).toBe('Approved');
    await expect((await byRrn(terminal, r.rrn!)).host_id).toBe('host-c');
  });

  it('Check that a Visa sale is approved by the backup when the issuer host times out, within the phone\'s wait', async () => {
    await setHost('host-a', 'timeout');
    const r = await sell({ amount: 3200 });
    await expect(r.status).toBe('Approved');
    await expect((await byRrn(terminal, r.rrn!)).host_id).toBe('host-c');
  });

  it('Check that a Verve sale is declined 91 when its host, which has no backup, is down', async () => {
    await setHost('host-d', 'down');
    const r = await sell({ amount: 3300, pan: VERVE });
    await expect(r.status).toBe('Declined');
    await expect(r.response).toBe('91 Issuer or switch inoperative');
  });

  it('Check that a void waits as Void pending while the issuer is down and becomes Voided once delivered', async () => {
    const r = await sell({ amount: 3400 });
    await setHost('host-a', 'down');
    await ReceiptPage.voidIt();
    await browser.waitUntil(async () => (await ReceiptPage.status()) === 'Void pending');
    await expect((await byRrn(terminal, r.rrn!)).status).toBe('VOID_PENDING');

    await setHost('host-a', 'up');
    await retryReversals();
    await ReceiptPage.done();
    await openHistory();
    await expect(await HistoryPage.statusOf(r.rrn!)).toBe('Voided');
  });

  it('Check that a settled sale says so and offers no void', async () => {
    const r = await sell({ amount: 3500 });
    await expect(await ReceiptPage.hasVoid()).toBe(true);
    await closeBatch();
    await ReceiptPage.done();
    await openHistory();
    await HistoryPage.open(r.rrn!);
    await ReceiptPage.waitForOpen();
    await scrollTo('receipt_settled');
    await expect(await textOf('receipt_settled')).toBe('Settled, cannot be voided');
    await expect(el('receipt_void')).not.toBeExisting();
  });
});
