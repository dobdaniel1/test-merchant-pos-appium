# test-merchant-pos-appium

[![appium](https://github.com/dobdaniel1/test-merchant-pos-appium/actions/workflows/ci.yml/badge.svg)](https://github.com/dobdaniel1/test-merchant-pos-appium/actions/workflows/ci.yml)

End-to-end tests for the [test-merchant-pos](https://github.com/dobdaniel1/test-merchant-pos) Android app, driven by Appium and WebdriverIO in TypeScript, against a real [payment-switch-simulator](https://github.com/dobdaniel1/payment-switch-simulator).

Appium 4 with the UiAutomator2 driver, WebdriverIO 10 with Mocha, Node 24. Android only.

## What it checks

104 tests, each named as a "Check that ..." sentence, on an Android emulator against the running switch.

| Area | Tests |
|---|---|
| Terminal setup | 16 |
| Amount keypad | 10 |
| Card entry | 16 |
| Payments | 13 |
| Void | 6 |
| History | 8 |
| Switch faults | 6 |
| Navigation and lifecycle | 8 |
| Security on the device | 5 |
| Accessibility | 11 |
| Issuer hosts and settlement | 5 |

## What it found

| Finding | Fix |
|---|---|
| The delete key's "Delete" description was set on the button and never reached accessibility tools; they saw only "⌫" | In [test-merchant-pos](https://github.com/dobdaniel1/test-merchant-pos), the description moved to the key's label |
| A request whose connection drops before the switch sees it looks the same to the phone as a lost answer. The first version of the test expected a resend; the app reverses by STAN instead, which is the safe outcome, and the switch records nothing charged | The test now expects the reversal |

## How the tests are built

- **The switch is the oracle.** A receipt can look right while the switch holds something else, so payment, void and history tests also ask the switch's API what it recorded: status, amount, STAN, masked PAN, host.
- **Each spec has its own terminal.** It is provisioned on the switch with a random ID, and the app is set up with that terminal's key through the setup screen, so specs never see each other's transactions.
- **Faults come from a proxy, not from luck.** The failure tests point the app at a small TCP proxy in front of the switch. It can let a request through and lose the answer, drop a connection as a request arrives, or stop listening, so a lost reply, a failed reversal and an unreachable switch happen the same way on every run.
- **Elements are found by resource ID.** The app exposes every Compose test tag as a resource ID. Compose tags have no package prefix, so locators use `UiSelector().resourceId(...)` rather than Appium's `id` strategy.
- **Fields are filled in one step.** `mobile: replaceElementValue` sets a field's text through accessibility. WebdriverIO's `setValue` clears and then appends, and on Compose fields the append sometimes read the old text, so the URL ended up typed twice.
- **Device checks go through adb.** Stored files are read with `run-as` (debug build), the log with `logcat`, and the font size is changed with `settings`.
- **Switch-wide state runs last.** Host status and the settlement batch belong to the whole switch, so those tests are in one spec that runs at the end and sets every host back to up.

## Run it

Start the switch, build the app's debug APK, start an emulator, then run the tests:

```bash
cd ../payment-switch-simulator && docker compose -p switchsim up -d --build --wait
cd ../test-merchant-pos && ./gradlew assembleDebug
emulator -avd <your AVD> &
cd ../test-merchant-pos-appium && npm ci && npm test
```

The full run takes about 17 minutes. Keep the test machine awake while it runs (on macOS, `caffeinate -ims npm test`): when it sleeps, the emulator stalls and every hook times out.

Node 24 is required (`.nvmrc`). Appium and the UiAutomator2 driver are project dependencies, so nothing is installed globally. `ANDROID_HOME` and `JAVA_HOME` must be set. One spec: `npx wdio run wdio.conf.ts --spec test/specs/payments.spec.ts`.

| Variable | Default |
|---|---|
| `APP_APK` | `../test-merchant-pos/app/build/outputs/apk/debug/app-debug.apk` |
| `SWITCH_URL` | `http://localhost:8000` |
| `SWITCH_OPERATOR_KEY` | `local-operator-key` |
| `EMULATOR_HOST` | `10.0.2.2`, the emulator's address for the test machine |
| `PROXY_PORT` | `8100` |

CI builds the app from its repo, starts the switch in Docker and runs every spec on an API 35 emulator, on each push and nightly at 06:00 UTC. Screenshots and page sources of failed tests are uploaded. On CI a spec file that fails is run once more in a new session, because the emulator's adb link has dropped mid-run there; the log shows any retry.

## Layout

```
test/
  specs/     one file per area, run in the order set in wdio.conf.ts
  pages/     setup, sale, card, receipt, history and the app bar
  support/   switch API client, fault proxy, adb helpers, element helpers, flows
```
