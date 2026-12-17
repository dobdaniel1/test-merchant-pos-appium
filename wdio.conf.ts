import fs from 'node:fs';
import path from 'node:path';
import { APK, PACKAGE } from './test/support/env.ts';

const root = import.meta.dirname;
const logs = path.join(root, 'logs');
fs.mkdirSync(logs, { recursive: true });

// Specs that change switch-wide state (hosts, settlement) run last.
const order = [
  'setup', 'sale', 'card-entry', 'payments', 'void', 'history',
  'failures', 'navigation', 'security', 'accessibility', 'global',
];

export const config: WebdriverIO.Config = {
  runner: 'local',
  specs: order.map((name) => path.join(root, `test/specs/${name}.spec.ts`)),
  // One emulator, so one spec at a time.
  maxInstances: 1,
  // On CI the emulator's adb link has dropped mid-spec, taking Appium's server with it. A spec that
  // fails is run once more in a new session; the report shows the retry.
  specFileRetries: process.env.CI ? 1 : 0,
  capabilities: [
    {
      platformName: 'Android',
      'appium:automationName': 'UiAutomator2',
      'appium:app': APK,
      'appium:appPackage': PACKAGE,
      'appium:appActivity': '.MainActivity',
      // Each spec sets the app up itself; a reinstall between sessions would only slow things down.
      'appium:noReset': true,
      'appium:disableWindowAnimation': true,
      'appium:newCommandTimeout': 300,
      // CI emulators run without a GPU and start slowly.
      'appium:uiautomator2ServerLaunchTimeout': 90_000,
      'appium:adbExecTimeout': 60_000,
    },
  ],
  services: [['appium', { args: { log: path.join(logs, 'appium.log') }, appiumStartTimeout: 60_000 }]],
  logLevel: 'warn',
  outputDir: logs,
  waitforTimeout: 15_000,
  connectionRetryTimeout: 180_000,
  framework: 'mocha',
  reporters: ['spec'],
  mochaOpts: { ui: 'bdd', timeout: 180_000 },

  afterTest: async (test, _context, { passed }) => {
    if (passed) return;
    const name = `${test.parent} ${test.title}`.replace(/[^\w.-]+/g, '_').slice(0, 150);
    await driver.saveScreenshot(path.join(logs, `${name}.png`)).catch(() => undefined);
    fs.writeFileSync(path.join(logs, `${name}.xml`), await driver.getPageSource().catch(() => ''));
  },
};
