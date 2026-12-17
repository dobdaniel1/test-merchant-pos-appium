import { expect } from '@wdio/globals';
import { AppBar } from '../pages/app-bar.ts';
import { SalePage } from '../pages/sale.page.ts';
import { SetupPage } from '../pages/setup.page.ts';
import { clearApp, restartApp } from '../support/device.ts';
import { replaceText } from '../support/elements.ts';
import { APP_SWITCH_URL, EMULATOR_HOST, OPERATOR_KEY, PACKAGE } from '../support/env.ts';
import { sell } from '../support/flows.ts';
import { CardPage } from '../pages/card.page.ts';
import { expiry, VISA } from '../support/cards.ts';
import { newTerminal, provision, type Terminal } from '../support/switch.ts';

describe('terminal setup', () => {
  let terminal: Terminal;

  before(async () => {
    terminal = await newTerminal('SU');
  });

  beforeEach(async () => {
    await clearApp();
    await driver.activateApp(PACKAGE);
    await SetupPage.waitForOpen();
  });

  const valid = () => ({ url: APP_SWITCH_URL, terminalId: terminal.terminalId, merchantId: terminal.merchantId, key: terminal.key });

  it('Check that a fresh install opens on setup with the emulator address of the switch filled in', async () => {
    await expect(await AppBar.title()).toBe('Terminal setup');
    await expect(SetupPage.url()).toHaveText(APP_SWITCH_URL);
    await expect(SetupPage.terminalId()).toHaveText('');
  });

  const invalid = [
    { field: 'URL', change: { url: 'ftp://switch' }, error: 'Switch URL must start with http:// or https://' },
    { field: 'terminal ID', change: { terminalId: 'T1' }, error: 'Terminal ID is 8 letters or digits' },
    { field: 'terminal ID', change: { terminalId: 'TERM-001' }, error: 'Terminal ID is 8 letters or digits' },
    { field: 'merchant ID', change: { merchantId: 'MERCHANT' }, error: 'Merchant ID is 15 letters or digits' },
    { field: 'key', change: { key: '   ' }, error: 'Enter the terminal key' },
  ];
  for (const c of invalid) {
    it(`Check that setup names the problem when the ${c.field} is ${JSON.stringify(Object.values(c.change)[0])}`, async () => {
      await SetupPage.fill({ ...valid(), ...c.change });
      await SetupPage.connect();
      await expect(await SetupPage.errorText()).toBe(c.error);
    });
  }

  it('Check that setup refuses the operator key, which can act for every terminal', async () => {
    await SetupPage.fill({ ...valid(), key: OPERATOR_KEY });
    await SetupPage.connect();
    await expect(await SetupPage.errorText()).toBe("That is the operator key. Use this terminal's own key.");
  });

  it('Check that setup refuses a key the switch does not know', async () => {
    await SetupPage.fill({ ...valid(), key: 'not-a-real-key' });
    await SetupPage.connect();
    await expect(await SetupPage.errorText()).toBe('The switch did not accept this key');
  });

  it('Check that setup refuses the key of a terminal that has already traded under another ID', async () => {
    const other = await newTerminal('SO');
    // The key belongs to [terminal]; give it a transaction so the switch can tell whose it is.
    await SetupPage.fill(valid());
    await SetupPage.connect();
    await SalePage.waitForOpen();
    await sell({ amount: 1000 });
    await clearApp();
    await driver.activateApp(PACKAGE);
    await SetupPage.fill({ ...valid(), terminalId: other.terminalId, merchantId: other.merchantId });
    await SetupPage.connect();
    await expect(await SetupPage.errorText()).toBe(`This key belongs to terminal ${terminal.terminalId}`);
  });

  it('Check that setup reports a switch that cannot be reached', async () => {
    await SetupPage.fill({ ...valid(), url: `http://${EMULATOR_HOST}:9` });
    await SetupPage.connect();
    await expect(await SetupPage.errorText()).toBe('Cannot reach the switch');
  });

  it('Check that the terminal key is masked while it is typed', async () => {
    await replaceText(SetupPage.key(), terminal.key);
    const shown = await SetupPage.key().getText();
    await expect(shown).not.toContain(terminal.key.slice(0, 8));
    await expect(shown).toMatch(/^•+$/);
  });

  it("Check that setup with the terminal's own key opens the sale screen", async () => {
    await SetupPage.fill(valid());
    await SetupPage.connect();
    await SalePage.waitForOpen();
    await expect(await AppBar.title()).toBe('Sale');
    await expect(await SalePage.amountText()).toBe('NGN 0.00');
  });

  it('Check that a set-up terminal opens on the sale screen after the app restarts', async () => {
    await SetupPage.fill(valid());
    await SetupPage.connect();
    await SalePage.waitForOpen();
    await restartApp();
    await SalePage.waitForOpen();
    await expect(await AppBar.title()).toBe('Sale');
  });

  it('Check that a key used with the wrong merchant ID is refused at the first sale with a clear message', async () => {
    await SetupPage.fill({ ...valid(), merchantId: 'OTHERMERCHANT01' });
    await SetupPage.connect();
    await SalePage.waitForOpen();
    await SalePage.key(1000);
    await SalePage.startCharge();
    await CardPage.waitForOpen();
    await CardPage.set(VISA, expiry());
    await CardPage.payNow();
    await expect(await SalePage.noticeText()).toBe('This key does not belong to this terminal or merchant');
  });

  it('Check that a key revoked on the switch sends the terminal back to setup at the next sale', async () => {
    await SetupPage.fill(valid());
    await SetupPage.connect();
    await SalePage.waitForOpen();
    // Issuing a new key revokes the one the phone holds.
    terminal = await provision(terminal.terminalId, terminal.merchantId);
    await SalePage.key(1000);
    await SalePage.startCharge();
    await CardPage.waitForOpen();
    await CardPage.set(VISA, expiry());
    await CardPage.payNow();
    await expect(await SetupPage.errorText()).toBe("The switch no longer accepts this terminal's key. Enter a new key.");
    await expect(SetupPage.terminalId()).toHaveText(terminal.terminalId);
  });

  it('Check that sign out returns to setup with the IDs kept and the key cleared', async () => {
    await SetupPage.fill(valid());
    await SetupPage.connect();
    await SalePage.waitForOpen();
    await AppBar.signOut();
    await SetupPage.waitForOpen();
    await expect(SetupPage.terminalId()).toHaveText(terminal.terminalId);
    await expect(SetupPage.merchantId()).toHaveText(terminal.merchantId);
    await expect(SetupPage.key()).toHaveText('');
    await restartApp();
    await SetupPage.waitForOpen();
  });
});
