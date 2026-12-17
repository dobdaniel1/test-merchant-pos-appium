import { expect } from '@wdio/globals';
import { XMLParser } from 'fast-xml-parser';
import { CardPage } from '../pages/card.page.ts';
import { HistoryPage } from '../pages/history.page.ts';
import { ReceiptPage } from '../pages/receipt.page.ts';
import { SalePage } from '../pages/sale.page.ts';
import { density, setFontScale } from '../support/device.ts';
import { el, scrollTo } from '../support/elements.ts';
import { freshSale, openHistory, sell, setUpApp } from '../support/flows.ts';
import { newTerminal } from '../support/switch.ts';

type Node = { [k: string]: string | Node[] | Node | undefined; node?: Node | Node[] };

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '' });

function children(n: Node): Node[] {
  return n.node === undefined ? [] : Array.isArray(n.node) ? n.node : [n.node];
}

function named(n: Node): boolean {
  return Boolean(n.text || n['content-desc']) || children(n).some(named);
}

function walk(n: Node, out: Node[] = []): Node[] {
  out.push(n);
  children(n).forEach((c) => walk(c, out));
  return out;
}

async function clickables(): Promise<Node[]> {
  const tree = parser.parse(await driver.getPageSource()) as { hierarchy: Node };
  return walk(tree.hierarchy).filter((n) => n.clickable === 'true' && n.package === 'io.github.dobdaniel1.merchantpos');
}

const label = (n: Node) => `${n['resource-id'] || n.class} ${n.bounds}`;

async function unnamed() {
  return (await clickables()).filter((n) => !named(n)).map(label);
}

/** Controls smaller than 48 by 48 dp, Android's minimum touch target. */
async function tooSmall() {
  const dp = await density();
  return (await clickables())
    .filter((n) => {
      const [x1, y1, x2, y2] = String(n.bounds).match(/\d+/g)!.map(Number);
      return (x2 - x1) / dp < 47.5 || (y2 - y1) / dp < 47.5;
    })
    .map(label);
}

describe('accessibility', () => {
  before(async () => setUpApp(await newTerminal('AX')));
  beforeEach(freshSale);
  after(async () => setFontScale(1));

  const screens: { name: string; open: () => Promise<void> }[] = [
    { name: 'sale', open: async () => undefined },
    {
      name: 'card entry',
      open: async () => {
        await SalePage.key(1000);
        await SalePage.startCharge();
        await CardPage.waitForOpen();
      },
    },
    { name: 'receipt', open: async () => void (await sell({ amount: 1000 })) },
    {
      name: 'history',
      open: async () => {
        await openHistory();
        await HistoryPage.waitForLoaded();
      },
    },
  ];

  for (const s of screens) {
    it(`Check that every control on the ${s.name} screen has a name a screen reader can read`, async () => {
      await s.open();
      await expect(await unnamed()).toEqual([]);
    });

    it(`Check that every control on the ${s.name} screen is at least 48 by 48 dp`, async () => {
      await s.open();
      await expect(await tooSmall()).toEqual([]);
    });
  }

  it('Check that the delete key carries the description Delete, not only its symbol', async () => {
    await expect(el('key_back').$('android=new UiSelector().description("Delete")')).toBeExisting();
  });

  it('Check that at twice the font size every keypad key and the Charge button can still be reached', async () => {
    await setFontScale(2);
    await freshSale();
    await SalePage.key(1000);
    for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'back']) {
      await expect(el(`key_${k}`)).toBeDisplayed();
    }
    await scrollTo('sale_charge');
    await expect(SalePage.charge()).toBeEnabled();
  });

  it('Check that at twice the font size Pay can be reached on card entry and a receipt can be read', async () => {
    await setFontScale(2);
    await freshSale();
    const r = await sell({ amount: 1000 });
    await expect(r.status).toBe('Approved');
    await ReceiptPage.done();
  });
});
