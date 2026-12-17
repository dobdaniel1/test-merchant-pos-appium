import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { PNG } from 'pngjs';
import { ADB, PACKAGE } from './env.ts';

const run = promisify(execFile);

export async function adb(...args: string[]): Promise<string> {
  const { stdout } = await run(ADB, args, { maxBuffer: 64 * 1024 * 1024 });
  return stdout;
}

export async function shell(...args: string[]) {
  return adb('shell', ...args);
}

/** Wipes the app's data and keys, as a fresh install would. */
export async function clearApp() {
  await driver.execute('mobile: clearApp', { appId: PACKAGE });
}

/** Sends the app home and ends its process, as Android does to free memory. */
export async function endInBackground() {
  await driver.execute('mobile: pressKey', { keycode: 3 });
  for (let i = 0; i < 20; i++) {
    await shell('am', 'kill', PACKAGE);
    if (!(await shell('pidof', PACKAGE).catch(() => '')).trim()) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${PACKAGE} was still running after am kill`);
}

export async function restartApp() {
  await driver.terminateApp(PACKAGE);
  await driver.activateApp(PACKAGE);
}

/** Everything the app keeps on disk, read through run-as (debug builds allow it). */
export async function storedFiles(): Promise<string> {
  const list = await shell('run-as', PACKAGE, 'find', '.', '-type', 'f');
  let all = '';
  for (const file of list.split('\n').map((f) => f.trim()).filter(Boolean)) {
    all += `\n== ${file}\n` + (await shell('run-as', PACKAGE, 'cat', file));
  }
  return all;
}

export async function clearLog() {
  await adb('logcat', '-c');
}

export async function log(): Promise<string> {
  return adb('logcat', '-d');
}

/** Share of the screen's pixels that are pure black, from 0 to 1. */
export async function blackShare(): Promise<number> {
  const png = PNG.sync.read(Buffer.from(await driver.takeScreenshot(), 'base64'));
  let black = 0;
  for (let i = 0; i < png.data.length; i += 4) {
    if (png.data[i] < 8 && png.data[i + 1] < 8 && png.data[i + 2] < 8) black++;
  }
  return black / (png.width * png.height);
}

export async function setFontScale(scale: number) {
  await shell('settings', 'put', 'system', 'font_scale', String(scale));
}

export async function density(): Promise<number> {
  const out = await shell('wm', 'density');
  const dpi = Number((/Override density: (\d+)/.exec(out) ?? /Physical density: (\d+)/.exec(out))?.[1]);
  return dpi / 160;
}

export async function appFlags(): Promise<string> {
  return shell('dumpsys', 'package', PACKAGE);
}
