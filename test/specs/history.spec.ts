import { expect } from '@wdio/globals';
import { AppBar } from '../pages/app-bar.ts';
import { HistoryPage } from '../pages/history.page.ts';
import { ReceiptPage } from '../pages/receipt.page.ts';
import { SalePage } from '../pages/sale.page.ts';
import { scrollTo, textOf } from '../support/elements.ts';
import { freshSale, openHistory, sell, setUpApp } from '../support/flows.ts';
import { newTerminal, seed, transactions, type Terminal } from '../support/switch.ts';

describe('history', () => {
  let terminal: Terminal;

  before(async () => {
    terminal = await newTerminal('HI');
    await setUpApp(terminal);
  });
  beforeEach(freshSale);

  it('Check that a terminal with no transactions says so', async () => {
    await openHistory();
    await expect(await HistoryPage.isEmpty()).toBe(true);
  });

  it("Check that history lists the terminal's transactions newest first, as the switch holds them", async () => {
    for (const amount of [101, 1051, 303]) {
      await sell({ amount });
      await freshSale();
    }
    await openHistory();
    const fromSwitch = (await transactions(terminal)).map((t) => t.rrn);
    await expect(await HistoryPage.visibleRrns()).toEqual(fromSwitch);
    await expect(await HistoryPage.statusOf(fromSwitch[1])).toBe('Declined');
    await expect(await HistoryPage.atEnd()).toBe(true);
  });

  it('Check that history loads older pages as it scrolls and ends with every transaction once', async () => {
    await seed(terminal, 45);
    await openHistory();
    await expect((await HistoryPage.visibleRrns()).length).toBeLessThanOrEqual(20);
    const shown = await HistoryPage.allRrns();
    const fromSwitch = (await transactions(terminal)).map((t) => t.rrn);
    await expect(shown).toEqual(fromSwitch);
    await expect(await HistoryPage.atEnd()).toBe(true);
  });

  it('Check that a sale made while scrolling does not repeat a row on the next page', async () => {
    await openHistory();
    const top = await HistoryPage.visibleRrns();
    await seed(terminal, 1, 950_001);
    const shown = await HistoryPage.allRrns();
    await expect(new Set(shown).size).toBe(shown.length);
    await expect(shown[0]).toBe(top[0]);
  });

  it('Check that Refresh brings in a transaction made since the list opened', async () => {
    await openHistory();
    const [made] = await seed(terminal, 1, 960_001);
    await HistoryPage.refresh();
    await HistoryPage.waitForLoaded();
    await expect((await HistoryPage.visibleRrns())[0]).toBe(made.rrn);
  });

  it('Check that a row opens its receipt and Back to history returns to the same place in the list', async () => {
    await openHistory();
    await HistoryPage.allRrns();
    const before = await HistoryPage.visibleRrns();
    const target = before[Math.floor(before.length / 2)];
    await HistoryPage.open(target);
    await ReceiptPage.waitForOpen();
    await expect(await textOf('receipt_rrn')).toBe(target);
    await scrollTo('receipt_done');
    await expect(await textOf('receipt_done')).toBe('Back to history');
    await ReceiptPage.done();
    await expect(await HistoryPage.visibleRrns()).toEqual(before);
  });

  it('Check that a void made from history shows on its row when going back', async () => {
    await openHistory();
    const target = (await HistoryPage.visibleRrns())[0];
    await HistoryPage.open(target);
    await ReceiptPage.voidIt();
    await browser.waitUntil(async () => (await ReceiptPage.status()) === 'Voided');
    await AppBar.back();
    await expect(await HistoryPage.statusOf(target)).toBe('Voided');
  });

  it('Check that Back from history returns to a new sale', async () => {
    await openHistory();
    await AppBar.back();
    await SalePage.waitForOpen();
    await expect(await SalePage.amountText()).toBe('NGN 0.00');
  });
});
