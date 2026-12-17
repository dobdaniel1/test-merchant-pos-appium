/**
 * The app exposes Compose test tags as resource IDs without a package prefix, so elements are
 * found with a UiSelector on the bare ID.
 */
export function el(id: string) {
  return $(`android=new UiSelector().resourceId("${id}")`);
}

export function els(prefix: string) {
  return $$(`android=new UiSelector().resourceIdMatches("^${prefix}.*")`);
}

export function byText(text: string) {
  return $(`android=new UiSelector().text("${text}")`);
}

/** Text of an element, or of its first text child: a Compose button keeps its label in a child. */
export async function textOf(id: string): Promise<string> {
  const e = el(id);
  await e.waitForExist();
  const own = await e.getText();
  if (own) return own;
  const child = e.$('android=new UiSelector().className("android.widget.TextView")');
  return (await child.isExisting()) ? child.getText() : '';
}

/**
 * Sets a field's whole text in one accessibility action. WebdriverIO's setValue clears and then
 * appends; the append can read the old text before Compose has applied the clear, so a field
 * ended up holding its value twice.
 */
export async function replaceText(e: ChainablePromiseElement, text: string) {
  await e.waitForDisplayed();
  await driver.execute('mobile: replaceElementValue', { elementId: await e.elementId, text });
}

export async function tap(id: string) {
  const e = el(id);
  await e.waitForDisplayed();
  await e.click();
}

export async function isShown(id: string) {
  const e = el(id);
  return (await e.isExisting()) && (await e.isDisplayed());
}

export async function waitGone(id: string, timeout = 15_000) {
  await el(id).waitForExist({ reverse: true, timeout });
}

/** Swipes up until [id] is on screen. */
export async function scrollTo(id: string) {
  const e = el(id);
  for (let i = 0; i < 15 && !(await e.isDisplayed().catch(() => false)); i++) {
    await swipeUp();
  }
  await e.waitForDisplayed();
}

export async function swipeUp(fraction = 0.45) {
  const { width, height } = await driver.getWindowSize();
  const x = Math.round(width / 2);
  const from = Math.round(height * 0.75);
  const to = Math.round(height * (0.75 - fraction));
  await driver
    .action('pointer', { parameters: { pointerType: 'touch' } })
    .move({ x, y: from })
    .down()
    .pause(50)
    .move({ duration: 600, x, y: to })
    .pause(150)
    .up()
    .perform();
}
