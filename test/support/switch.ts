import { expiry, VISA } from './cards.ts';
import { OPERATOR_KEY, SWITCH_URL } from './env.ts';

export type Transaction = {
  id: string;
  type: 'purchase' | 'refund';
  stan: string;
  rrn: string;
  terminal_id: string;
  merchant_id: string;
  pan_masked: string;
  amount: number;
  currency: string;
  host_id: string | null;
  response_code: string;
  auth_code: string | null;
  status: string;
  batch_id: string | null;
  duplicate: boolean;
};

export type Terminal = { terminalId: string; merchantId: string; key: string };

async function call<T>(key: string, method: string, path: string, body?: unknown): Promise<{ status: number; body: T }> {
  const res = await fetch(SWITCH_URL + path, {
    method,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, body: (text ? JSON.parse(text) : undefined) as T };
}

async function ok<T>(key: string, method: string, path: string, body?: unknown): Promise<T> {
  const r = await call<T>(key, method, path, body);
  if (r.status >= 300) throw new Error(`${method} ${path} answered ${r.status}: ${JSON.stringify(r.body)}`);
  return r.body;
}

const random = (n: number) =>
  Array.from({ length: n }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

/** A new terminal for one spec, so specs never see each other's transactions. */
export async function newTerminal(prefix = 'AP'): Promise<Terminal> {
  const terminalId = (prefix + random(8)).slice(0, 8);
  const merchantId = ('APPIUMMERCH' + random(4)).slice(0, 15);
  return provision(terminalId, merchantId);
}

/** Issues a key for the terminal; a key issued earlier stops working. */
export async function provision(terminalId: string, merchantId: string): Promise<Terminal> {
  const r = await ok<{ api_key: string }>(OPERATOR_KEY, 'PUT', `/v1/terminals/${terminalId}`, { merchant_id: merchantId });
  return { terminalId, merchantId, key: r.api_key };
}

export async function deleteTerminal(t: Terminal) {
  await ok(OPERATOR_KEY, 'DELETE', `/v1/terminals/${t.terminalId}`);
}

/** Every transaction the terminal's key can see, newest first, paged by cursor. */
export async function transactions(t: Terminal): Promise<Transaction[]> {
  const all: Transaction[] = [];
  for (;;) {
    const before = all.length ? `&before=${all[all.length - 1].id}` : '';
    const page = await ok<Transaction[]>(t.key, 'GET', `/v1/transactions?limit=200${before}`);
    all.push(...page);
    if (page.length < 200) return all;
  }
}

export async function latest(t: Terminal): Promise<Transaction | undefined> {
  return (await ok<Transaction[]>(t.key, 'GET', '/v1/transactions?limit=1'))[0];
}

export async function byRrn(t: Terminal, rrn: string): Promise<Transaction> {
  const found = (await transactions(t)).find((x) => x.rrn === rrn);
  if (!found) throw new Error(`no transaction with RRN ${rrn} for ${t.terminalId}`);
  return found;
}

export async function byStan(t: Terminal, stan: string): Promise<Transaction | undefined> {
  return (await transactions(t)).find((x) => x.stan === stan);
}

/** Sends a purchase as the terminal, for seeding history. STANs from 900000 keep clear of the app's own. */
export async function seed(t: Terminal, count: number, firstStan = 900_001): Promise<Transaction[]> {
  const sent: Transaction[] = [];
  for (let i = 0; i < count; i++) {
    sent.push(
      await ok<Transaction>(t.key, 'POST', '/v1/transactions', {
        type: 'purchase', pan: VISA, expiry: yymm(), amount: 1000 + i, currency: '566',
        stan: String(firstStan + i).padStart(6, '0'), terminal_id: t.terminalId, merchant_id: t.merchantId,
      }),
    );
  }
  return sent;
}

function yymm() {
  const mmyy = expiry();
  return mmyy.slice(2) + mmyy.slice(0, 2);
}

export type HostStatus = 'up' | 'down' | 'timeout';

export async function setHost(hostId: string, status: HostStatus) {
  await ok(OPERATOR_KEY, 'PATCH', `/v1/hosts/${hostId}`, { status });
}

export async function allHostsUp() {
  for (const id of ['host-a', 'host-b', 'host-c', 'host-d']) await setHost(id, 'up');
}

export async function retryReversals() {
  return ok<{ delivered: string[]; still_pending: string[] }>(OPERATOR_KEY, 'POST', '/v1/reversals/retry');
}

/** Settles every approved transaction on the switch, for all terminals. */
export async function closeBatch() {
  return ok<{ id: string; transaction_count: number }>(OPERATOR_KEY, 'POST', '/v1/settlement/batches', {});
}
