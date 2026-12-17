import net from 'node:net';

type Action = 'lose-reply' | 'drop';
type Rule = { match: string; action: Action; times: number };

/**
 * A TCP proxy between the app and the switch that can lose replies, drop requests or go away,
 * so the failure tests get the same faults on every run.
 *
 * - lose-reply: the request reaches the switch, the answer never reaches the app (it times out).
 * - drop: the connection closes as the request arrives, so the switch never sees it.
 * - down(): nothing listens on the port, so the app cannot connect at all.
 */
export class SwitchProxy {
  /** First line of every request seen, such as "POST /v1/reversals HTTP/1.1". */
  readonly requests: string[] = [];
  private server?: net.Server;
  private readonly sockets = new Set<net.Socket>();
  private rules: Rule[] = [];

  constructor(
    private readonly port: number,
    private readonly upstreamPort: number,
    private readonly upstreamHost = '127.0.0.1',
  ) {}

  async up() {
    if (this.server) return;
    const server = net.createServer((client) => this.handle(client));
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(this.port, '127.0.0.1', () => resolve());
    });
    this.server = server;
  }

  async down() {
    const server = this.server;
    this.server = undefined;
    for (const s of this.sockets) s.destroy();
    if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  /** Applies [action] to the next [times] requests whose first line starts with [match]. */
  on(match: string, action: Action, times = 1) {
    this.rules.push({ match, action, times });
  }

  pass() {
    this.rules = [];
  }

  reset() {
    this.rules = [];
    this.requests.length = 0;
  }

  seen(match: string) {
    return this.requests.filter((r) => r.startsWith(match)).length;
  }

  private handle(client: net.Socket) {
    const upstream = net.connect(this.upstreamPort, this.upstreamHost);
    this.sockets.add(client).add(upstream);
    let silenced = false;

    client.on('data', (chunk) => {
      const line = chunk.toString('latin1').split('\r\n', 1)[0];
      if (/^[A-Z]+ \S+ HTTP\/1\.[01]$/.test(line)) {
        this.requests.push(line);
        const rule = this.rules.find((r) => r.times > 0 && line.startsWith(r.match));
        if (rule) {
          rule.times--;
          if (rule.action === 'drop') {
            client.destroy();
            upstream.destroy();
            return;
          }
          silenced = true;
        }
      }
      upstream.write(chunk);
    });
    upstream.on('data', (chunk) => {
      if (!silenced) client.write(chunk);
    });
    // A silenced connection stays open until the app gives up, as a lost reply would.
    upstream.on('close', () => {
      if (!silenced) client.destroy();
    });
    client.on('close', () => upstream.destroy());
    for (const s of [client, upstream]) {
      s.on('error', () => s.destroy());
      s.on('close', () => this.sockets.delete(s));
    }
  }
}
