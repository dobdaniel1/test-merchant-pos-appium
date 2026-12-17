import { el, els, isShown, swipeUp, tap, textOf } from '../support/elements.ts';

export const HistoryPage = {
  async waitForLoaded() {
    await el('history_loading').waitForExist({ reverse: true, timeout: 20_000 });
  },

  /** RRNs of the rows on screen now, top to bottom. */
  async visibleRrns(): Promise<string[]> {
    const ids = await els('history_\\d').map((e) => e.getAttribute('resource-id'));
    return ids.map((id) => (id ?? '').replace('history_', ''));
  },

  /** Scrolls to the end, collecting each row once, in order. */
  async allRrns(): Promise<string[]> {
    const seen: string[] = [];
    for (let i = 0; i < 60; i++) {
      for (const rrn of await this.visibleRrns()) if (!seen.includes(rrn)) seen.push(rrn);
      if (await isShown('history_end')) break;
      await swipeUp(0.3);
    }
    return seen;
  },

  async statusOf(rrn: string) {
    const row = el(`history_${rrn}`);
    await row.waitForDisplayed();
    return row.$('android=new UiSelector().resourceId("history_status")').getText();
  },

  async open(rrn: string) {
    await tap(`history_${rrn}`);
  },

  async refresh() {
    await tap('history_refresh');
  },

  async errorText() {
    await el('history_error').waitForDisplayed();
    return textOf('history_error');
  },

  async isEmpty() {
    return isShown('history_empty');
  },

  async atEnd() {
    return isShown('history_end');
  },
};
