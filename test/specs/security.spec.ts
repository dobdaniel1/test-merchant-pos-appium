import { expect } from '@wdio/globals';
import { CardPage } from '../pages/card.page.ts';
import { SalePage } from '../pages/sale.page.ts';
import { expiry, grouped, VISA } from '../support/cards.ts';
import { appFlags, blackShare, clearLog, log, storedFiles } from '../support/device.ts';
import { freshSale, sell, setUpApp } from '../support/flows.ts';
import { newTerminal, type Terminal } from '../support/switch.ts';

describe('security on the device', () => {
  let terminal: Terminal;

  before(async () => {
    terminal = await newTerminal('SE');
    await setUpApp(terminal);
  });
  beforeEach(freshSale);

  it('Check that the card screen shows nothing in a screenshot, while the sale screen does', async () => {
    await expect(await blackShare()).toBeLessThan(0.5);
    await SalePage.key(1000);
    await SalePage.startCharge();
    await CardPage.waitForOpen();
    await CardPage.set(VISA, expiry());
    await expect(await blackShare()).toBeGreaterThan(0.99);
  });

  it('Check that the screenshot block is lifted once card entry is left', async () => {
    await SalePage.key(1000);
    await SalePage.startCharge();
    await CardPage.waitForOpen();
    await CardPage.cancel();
    await SalePage.waitForOpen();
    await expect(await blackShare()).toBeLessThan(0.5);
  });

  it("Check that the app's stored files hold the terminal ID but neither the card number nor the key in clear", async () => {
    await sell({ amount: 1000 });
    const stored = await storedFiles();
    // The read works: the terminal ID is stored in clear.
    await expect(stored).toContain(terminal.terminalId);
    await expect(stored).not.toContain(VISA);
    await expect(stored).not.toContain(grouped(VISA));
    await expect(stored).not.toContain(terminal.key);
  });

  it('Check that the system log holds neither the card number nor the key after a sale', async () => {
    await clearLog();
    await sell({ amount: 1000 });
    const text = await log();
    await expect(text.length).toBeGreaterThan(0);
    await expect(text).not.toContain(VISA);
    await expect(text).not.toContain(grouped(VISA));
    await expect(text).not.toContain(terminal.key);
  });

  it('Check that the app does not allow backup', async () => {
    const flags = /^\s*flags=\[(.*)\]$/m.exec(await appFlags())?.[1] ?? '';
    // The read works: a debug build is DEBUGGABLE.
    await expect(flags).toContain('DEBUGGABLE');
    await expect(flags).not.toContain('ALLOW_BACKUP');
  });
});
