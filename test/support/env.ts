import os from 'node:os';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');

export const PACKAGE = 'io.github.dobdaniel1.merchantpos';

/** Debug build of test-merchant-pos: it has the test card button and allows run-as for storage checks. */
export const APK =
  process.env.APP_APK ?? path.resolve(root, '../test-merchant-pos/app/build/outputs/apk/debug/app-debug.apk');

/** The switch as the tests reach it, and as the emulator reaches the same machine. */
export const SWITCH_URL = process.env.SWITCH_URL ?? 'http://localhost:8000';
export const SWITCH_PORT = Number(new URL(SWITCH_URL).port || 80);
export const EMULATOR_HOST = process.env.EMULATOR_HOST ?? '10.0.2.2';
export const APP_SWITCH_URL = `http://${EMULATOR_HOST}:${SWITCH_PORT}`;

export const OPERATOR_KEY = process.env.SWITCH_OPERATOR_KEY ?? 'local-operator-key';

/** Port of the fault-injecting proxy the failure tests put between the app and the switch. */
export const PROXY_PORT = Number(process.env.PROXY_PORT ?? 8100);
export const APP_PROXY_URL = `http://${EMULATOR_HOST}:${PROXY_PORT}`;

const sdk = process.env.ANDROID_HOME ?? process.env.ANDROID_SDK_ROOT ?? path.join(os.homedir(), 'Library/Android/sdk');
export const ADB = path.join(sdk, 'platform-tools', 'adb');
