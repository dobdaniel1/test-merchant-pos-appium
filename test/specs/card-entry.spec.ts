import { expect } from '@wdio/globals';
import { CardPage } from '../pages/card.page.ts';
import { SalePage } from '../pages/sale.page.ts';
import { BAD_LUHN, expiry, grouped, MASTERCARD, VERVE, VISA } from '../support/cards.ts';
import { replaceText, tap } from '../support/elements.ts';
import { freshSale, setUpApp } from '../support/flows.ts';
import { newTerminal, transactions, type Terminal } from '../support/switch.ts';

// Android key codes for 0 to 9.
const KEYCODE_0 = 7;

describe('card entry', () => {
  let terminal: Terminal;

  before(async () => {
    terminal = await newTerminal('CE');
    await setUpApp(terminal);
  });

  beforeEach(async () => {
    await freshSale();
    await SalePage.key(1250);
    await SalePage.startCharge();
    await CardPage.waitForOpen();
  });

  it('Check that the card number field is ready for the keypad as soon as the screen opens', async () => {
    for (const d of '4111') await tap(`key_${d}`);
    await expect(await CardPage.panText()).toBe('4111');
  });

  it('Check that the keypad groups the card number in fours and shows the expiry as MM/YY', async () => {
    await CardPage.keyIn(VISA, '1228');
    await expect(await CardPage.panText()).toBe(grouped(VISA));
    await expect(await CardPage.expiryText()).toBe('12/28');
  });

  it('Check that the system keyboard stays closed when either card field is tapped', async () => {
    await CardPage.pan().click();
    await expect(await driver.isKeyboardShown()).toBe(false);
    await CardPage.expiry().click();
    await expect(await driver.isKeyboardShown()).toBe(false);
  });

  it('Check that the delete key removes the last digit of the field in use', async () => {
    await CardPage.keyIn('4111', '12');
    await tap('key_back');
    await expect(await CardPage.expiryText()).toBe('1');
    await CardPage.pan().click();
    await tap('key_back');
    await expect(await CardPage.panText()).toBe('411');
  });

  it('Check that the card number stops at 19 digits and the expiry at 4', async () => {
    await CardPage.keyIn('41111111111111111111234', '122899');
    await expect(await CardPage.panText()).toBe('4111 1111 1111 1111 111');
    await expect(await CardPage.expiryText()).toBe('12/28');
  });

  it('Check that text entered through accessibility keeps only the digits', async () => {
    await replaceText(CardPage.pan(), '5555-5555 5555x4444');
    await expect(await CardPage.panText()).toBe(grouped(MASTERCARD));
  });

  it('Check that a hardware keyboard can still type into the card number', async () => {
    await CardPage.pan().click();
    for (const d of '5061') await driver.pressKeyCode(KEYCODE_0 + Number(d));
    await expect(await CardPage.panText()).toBe('5061');
  });

  it('Check that a 19 digit card number is grouped in fours with three left over', async () => {
    await CardPage.set(VERVE, '1228');
    await expect(await CardPage.panText()).toBe('5061 0000 0000 0000 007');
  });

  const refused = [
    { why: 'is empty', pan: '', exp: expiry(), error: 'Card number must be 12 to 19 digits' },
    { why: 'is too short', pan: '41111111111', exp: expiry(), error: 'Card number must be 12 to 19 digits' },
    { why: 'fails the Luhn check', pan: BAD_LUHN, exp: expiry(), error: 'Card number is not valid' },
    { why: 'has month 13', pan: VISA, exp: '1328', error: 'Expiry must be MM/YY' },
    { why: 'has month 00', pan: VISA, exp: '0028', error: 'Expiry must be MM/YY' },
    { why: 'has a short expiry', pan: VISA, exp: '128', error: 'Expiry must be MM/YY' },
  ];
  for (const c of refused) {
    it(`Check that a card that ${c.why} is stopped on the phone and nothing reaches the switch`, async () => {
      const before = (await transactions(terminal)).length;
      await CardPage.set(c.pan, c.exp);
      await CardPage.payNow();
      await expect(await CardPage.errorText()).toBe(c.error);
      await expect((await transactions(terminal)).length).toBe(before);
    });
  }

  it('Check that Cancel goes back to the sale with the amount kept', async () => {
    await CardPage.set(VISA, '1228');
    await CardPage.cancel();
    await SalePage.waitForOpen();
    await expect(await SalePage.amountText()).toBe('NGN 12.50');
  });

  it('Check that the card is not kept after Cancel', async () => {
    await CardPage.set(VISA, '1228');
    await CardPage.cancel();
    await SalePage.startCharge();
    await CardPage.waitForOpen();
    await expect(await CardPage.panText()).not.toContain('4111');
  });
});
