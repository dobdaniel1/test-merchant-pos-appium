import { AppBar } from '../pages/app-bar.ts';
import { CardPage } from '../pages/card.page.ts';
import { ReceiptPage } from '../pages/receipt.page.ts';
import { SalePage } from '../pages/sale.page.ts';
import { SetupPage } from '../pages/setup.page.ts';
import { expiry, VISA } from './cards.ts';
import { clearApp } from './device.ts';
import { el } from './elements.ts';
import { APP_SWITCH_URL, PACKAGE } from './env.ts';
import type { Terminal } from './switch.ts';

/** Fresh app data, then setup through the screen with the terminal's own key. */
export async function setUpApp(t: Terminal, url = APP_SWITCH_URL) {
  await clearApp();
  await driver.activateApp(PACKAGE);
  await SetupPage.waitForOpen();
  await SetupPage.fill({ url, terminalId: t.terminalId, merchantId: t.merchantId, key: t.key });
  await SetupPage.connect();
  await SalePage.waitForOpen();
}

/** A new sale screen with no amount, from wherever the app is. */
export async function freshSale() {
  await driver.terminateApp(PACKAGE);
  await driver.activateApp(PACKAGE);
  await SalePage.waitForOpen();
}

export type Sale = { amount: number; pan?: string; expiry?: string; refund?: boolean; keyed?: boolean };

/** From a fresh sale screen to the receipt. */
export async function sell(s: Sale) {
  if (s.refund) await SalePage.refund();
  await SalePage.key(s.amount);
  await SalePage.startCharge();
  await CardPage.waitForOpen();
  const pan = s.pan ?? VISA;
  const exp = s.expiry ?? expiry();
  if (s.keyed) await CardPage.keyIn(pan, exp);
  else await CardPage.set(pan, exp);
  await CardPage.payNow();
  await ReceiptPage.waitForOpen();
  return ReceiptPage.read();
}

export async function openHistory() {
  await AppBar.history();
  await el('history_loading').waitForExist({ reverse: true, timeout: 20_000 });
}
