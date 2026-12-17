import { expect } from '@wdio/globals';
import { AppBar } from '../pages/app-bar.ts';
import { CardPage } from '../pages/card.page.ts';
import { ReceiptPage } from '../pages/receipt.page.ts';
import { SalePage } from '../pages/sale.page.ts';
import { VISA } from '../support/cards.ts';
import { endInBackground } from '../support/device.ts';
import { scrollTo, textOf } from '../support/elements.ts';
import { PACKAGE } from '../support/env.ts';
import { freshSale, openHistory, sell, setUpApp } from '../support/flows.ts';
import { newTerminal } from '../support/switch.ts';

// Appium app states.
const RUNNING_IN_FOREGROUND = 4;

describe('navigation and app lifecycle', () => {
  before(async () => setUpApp(await newTerminal('NV')));
  beforeEach(freshSale);
  afterEach(async () => {
    if ((await driver.getOrientation()) !== 'PORTRAIT') await driver.setOrientation('PORTRAIT');
  });

  async function toCard(minor: number) {
    await SalePage.key(minor);
    await SalePage.startCharge();
    await CardPage.waitForOpen();
  }

  it('Check that the system Back button on card entry returns to the sale with the amount kept', async () => {
    await toCard(1500);
    await driver.back();
    await SalePage.waitForOpen();
    await expect(await SalePage.amountText()).toBe('NGN 15.00');
  });

  it('Check that the system Back button on a receipt starts a new sale', async () => {
    await sell({ amount: 1600 });
    await driver.back();
    await SalePage.waitForOpen();
    await expect(await SalePage.amountText()).toBe('NGN 0.00');
  });

  it('Check that the system Back button on history returns to the sale', async () => {
    await openHistory();
    await driver.back();
    await SalePage.waitForOpen();
  });

  it('Check that the system Back button on the sale screen leaves the app', async () => {
    await driver.back();
    await browser.waitUntil(async () => (await driver.queryAppState(PACKAGE)) !== RUNNING_IN_FOREGROUND);
  });

  it('Check that turning the phone keeps the keyed amount', async () => {
    await SalePage.key(1700);
    await driver.setOrientation('LANDSCAPE');
    await expect(await SalePage.amountText()).toBe('NGN 17.00');
  });

  it('Check that turning the phone on card entry keeps the amount but clears the card number', async () => {
    await toCard(1800);
    await CardPage.set(VISA, '1228');
    await driver.setOrientation('LANDSCAPE');
    await CardPage.waitForOpen();
    await expect(await CardPage.amountText()).toBe('Charge NGN 18.00');
    await expect(await CardPage.panText()).not.toContain('4111');
  });

  it('Check that after the system ends the app in the background it reopens on a new sale for the same terminal', async () => {
    await SalePage.key(1900);
    await endInBackground();
    await driver.activateApp(PACKAGE);
    await SalePage.waitForOpen();
    await expect(await SalePage.amountText()).toBe('NGN 0.00');
    await expect(await AppBar.title()).toBe('Sale');
  });

  it('Check that a receipt opened from a sale offers New sale, not Back to history', async () => {
    await sell({ amount: 2000 });
    await scrollTo('receipt_done');
    await expect(await textOf('receipt_done')).toBe('New sale');
    await ReceiptPage.done();
    await SalePage.waitForOpen();
  });
});
