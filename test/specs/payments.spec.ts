import { expect } from '@wdio/globals';
import { CardPage } from '../pages/card.page.ts';
import { ReceiptPage } from '../pages/receipt.page.ts';
import { SalePage } from '../pages/sale.page.ts';
import { expiry, MASTERCARD, masked, naira, VERVE, VISA } from '../support/cards.ts';
import { scrollTo, tap } from '../support/elements.ts';
import { freshSale, sell, setUpApp } from '../support/flows.ts';
import { byRrn, newTerminal, transactions, type Terminal } from '../support/switch.ts';

describe('payments', () => {
  let terminal: Terminal;

  before(async () => {
    terminal = await newTerminal('PY');
    await setUpApp(terminal);
  });
  beforeEach(freshSale);

  it('Check that an approved purchase keyed on the keypad shows a receipt that matches the switch', async () => {
    const r = await sell({ amount: 1250, keyed: true });
    await expect(r.status).toBe('Approved');
    await expect(r.type).toBe('Purchase');
    await expect(r.amount).toBe('NGN 12.50');
    await expect(r.pan).toBe(masked(VISA));
    await expect(r.response).toBe('00 Approved');
    await expect(r.authCode).toMatch(/^[0-9A-F]{6}$/);
    await expect(r.rrn).toMatch(/^\d{12}$/);

    const txn = await byRrn(terminal, r.rrn!);
    await expect(txn).toMatchObject({
      type: 'purchase', status: 'APPROVED', amount: 1250, currency: '566', stan: r.stan,
      auth_code: r.authCode, pan_masked: masked(VISA), terminal_id: terminal.terminalId, merchant_id: terminal.merchantId,
    });
  });

  it('Check that a Mastercard purchase is approved through its own issuer host', async () => {
    const r = await sell({ amount: 3000, pan: MASTERCARD });
    await expect(r.status).toBe('Approved');
    await expect((await byRrn(terminal, r.rrn!)).host_id).toBe('host-b');
  });

  it('Check that a 19 digit Verve card is approved and masked with its first six and last four', async () => {
    const r = await sell({ amount: 4000, pan: VERVE });
    await expect(r.status).toBe('Approved');
    await expect(r.pan).toBe('506100*********0007');
  });

  it('Check that a refund is approved and recorded as a refund', async () => {
    const r = await sell({ amount: 700, refund: true });
    await expect(r.status).toBe('Approved');
    await expect(r.type).toBe('Refund');
    await expect((await byRrn(terminal, r.rrn!)).type).toBe('refund');
  });

  const declines = [
    { amount: 1005, code: '05', message: 'Do not honour' },
    { amount: 1051, code: '51', message: 'Insufficient funds' },
    { amount: 1061, code: '61', message: 'Exceeds withdrawal amount limit' },
    { amount: 1091, code: '91', message: 'Issuer or switch inoperative' },
  ];
  for (const d of declines) {
    it(`Check that a purchase of ${naira(d.amount)} is declined ${d.code} with no auth code and no void`, async () => {
      const r = await sell({ amount: d.amount });
      await expect(r.status).toBe('Declined');
      await expect(r.response).toBe(`${d.code} ${d.message}`);
      await expect(r.authCode).toBeUndefined();
      await expect(await ReceiptPage.hasVoid()).toBe(false);
      await expect((await byRrn(terminal, r.rrn!)).status).toBe('DECLINED');
    });
  }

  it('Check that an expired card is sent and declined 54 by the issuer', async () => {
    const r = await sell({ amount: 1500, expiry: expiry(-2) });
    await expect(r.status).toBe('Declined');
    await expect(r.response).toBe('54 Expired card');
  });

  it('Check that each transaction takes the next STAN', async () => {
    const first = await sell({ amount: 100 });
    await ReceiptPage.done();
    const second = await sell({ amount: 200 });
    await expect(Number(second.stan)).toBe(Number(first.stan) + 1);
    await expect(second.stan).toMatch(/^\d{6}$/);
  });

  it('Check that a double tap on Pay charges the card once', async () => {
    const before = (await transactions(terminal)).length;
    await SalePage.key(5500);
    await SalePage.startCharge();
    await CardPage.waitForOpen();
    await CardPage.set(VISA, expiry());
    const pay = CardPage.pay();
    await pay.click();
    await pay.click().catch(() => undefined);
    await ReceiptPage.waitForOpen();
    await expect(await ReceiptPage.status()).toBe('Approved');
    await expect((await transactions(terminal)).length).toBe(before + 1);
  });

  it('Check that New sale on the receipt starts again from zero', async () => {
    await sell({ amount: 800 });
    await ReceiptPage.done();
    await SalePage.waitForOpen();
    await expect(await SalePage.amountText()).toBe('NGN 0.00');
  });

  it('Check that the test card button of the debug build fills a card the switch approves', async () => {
    await SalePage.key(600);
    await SalePage.startCharge();
    await scrollTo('card_test_card');
    await tap('card_test_card');
    await CardPage.payNow();
    await ReceiptPage.waitForOpen();
    await expect(await ReceiptPage.status()).toBe('Approved');
  });
});
