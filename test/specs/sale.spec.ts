import { expect } from '@wdio/globals';
import { AppBar } from '../pages/app-bar.ts';
import { CardPage } from '../pages/card.page.ts';
import { SalePage } from '../pages/sale.page.ts';
import { freshSale, setUpApp } from '../support/flows.ts';
import { newTerminal } from '../support/switch.ts';

describe('amount keypad', () => {
  before(async () => setUpApp(await newTerminal('SA')));
  beforeEach(freshSale);

  it('Check that digits shift in from the right in minor units, as on a card terminal', async () => {
    await SalePage.press('1');
    await expect(await SalePage.amountText()).toBe('NGN 0.01');
    await SalePage.press('2', '5');
    await expect(await SalePage.amountText()).toBe('NGN 1.25');
  });

  it('Check that the 00 key adds two zeros at once', async () => {
    await SalePage.press('7', '00');
    await expect(await SalePage.amountText()).toBe('NGN 7.00');
  });

  it('Check that the delete key removes the last digit', async () => {
    await SalePage.press('4', '5', '6', 'back');
    await expect(await SalePage.amountText()).toBe('NGN 0.45');
    await SalePage.press('back', 'back', 'back');
    await expect(await SalePage.amountText()).toBe('NGN 0.00');
  });

  it('Check that large amounts are grouped with commas', async () => {
    await SalePage.key(123456789);
    await expect(await SalePage.amountText()).toBe('NGN 1,234,567.89');
  });

  it("Check that the amount stops at the switch's maximum of NGN 99,999,999.99", async () => {
    await SalePage.press(...'9999999999'.split(''));
    await expect(await SalePage.amountText()).toBe('NGN 99,999,999.99');
    await SalePage.press('9', '00');
    await expect(await SalePage.amountText()).toBe('NGN 99,999,999.99');
  });

  it('Check that Charge is disabled until an amount is keyed', async () => {
    await expect(SalePage.charge()).toBeDisabled();
    await SalePage.press('5');
    await expect(SalePage.charge()).toBeEnabled();
  });

  it('Check that the Charge button shows the amount', async () => {
    await SalePage.key(2550);
    await expect(await SalePage.chargeLabel()).toBe('Charge NGN 25.50');
  });

  it('Check that Refund mode changes the title and the button, and keeps the amount', async () => {
    await SalePage.key(990);
    await SalePage.refund();
    await expect(await AppBar.title()).toBe('Refund');
    await expect(await SalePage.chargeLabel()).toBe('Refund NGN 9.90');
    await SalePage.refund(false);
    await expect(await AppBar.title()).toBe('Sale');
  });

  it('Check that Charge opens card entry for the same amount', async () => {
    await SalePage.key(1250);
    await SalePage.startCharge();
    await CardPage.waitForOpen();
    await expect(await CardPage.amountText()).toBe('Charge NGN 12.50');
  });

  it('Check that a refund opens card entry marked as a refund', async () => {
    await SalePage.refund();
    await SalePage.key(500);
    await SalePage.startCharge();
    await CardPage.waitForOpen();
    await expect(await CardPage.amountText()).toBe('Refund NGN 5.00');
  });
});
