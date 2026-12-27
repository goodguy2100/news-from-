// Runs the forum on Cloudflare. All members share one Forum object, so two people saving at once cannot overwrite each other.
import { createServer } from 'node:http';
import { DurableObject } from 'cloudflare:workers';
import { httpServerHandler } from 'cloudflare:node';
import { useDisk } from './server/storage.ts';

const PART = 500_000; // Cloudflare allows 2 MB per saved value, so long files are saved in parts.

// Cloudflare can close the Forum object when it is quiet and open a new one in the same program.
let handler: any;

export class Forum extends DurableObject<any> {
  constructor(ctx: any, env: any) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(() => this.start());
  }

  private read(name: string): string | null {
    const kv = this.ctx.storage.kv;
    const parts = kv.get(`${name}:parts`) as number | undefined;
    if (parts === undefined) return null;
    let text = '';
    for (let i = 0; i < parts; i++) text += kv.get(`${name}:${i}`);
    return text;
  }

  private write(name: string, text: string): void {
    const kv = this.ctx.storage.kv;
    this.ctx.storage.transactionSync(() => {
      const before = (kv.get(`${name}:parts`) as number | undefined) ?? 0;
      const parts = Math.ceil(text.length / PART);
      for (let i = 0; i < parts; i++) kv.put(`${name}:${i}`, text.slice(i * PART, (i + 1) * PART));
      for (let i = parts; i < before; i++) kv.delete(`${name}:${i}`);
      kv.put(`${name}:parts`, parts);
    });
  }

  private async start(): Promise<void> {
    // First run only: bring over everything saved by the older version. The old copy is left as it was.
    if (this.read('bob-ceo-forum.json') === null) {
      const [db, content] = await Promise.all([this.env.FORUM_KV.get('db'), this.env.FORUM_KV.get('content')]);
      if (content) this.write('site-content.json', content);
      if (db) {
        JSON.parse(db); // If the old copy cannot be read, stop here instead of starting empty.
        this.write('bob-ceo-forum.json', db);
      }
    }
    useDisk({ read: (name) => this.read(name), write: (name, text) => this.write(name, text) });
    if (handler) {
      const { forumStore } = await import('./server/store.ts');
      forumStore.reload();
      return;
    }
    const { buildApp } = await import('./server/app.ts');
    createServer(buildApp()).listen(8080);
    handler = httpServerHandler({ port: 8080 });
  }

  async fetch(request: Request): Promise<Response> {
    return handler.fetch(request, this.env, this.ctx);
  }
}

export default {
  async fetch(request: Request, env: any): Promise<Response> {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    const headers = new Headers(request.headers);
    // The visitor's real address, set by Cloudflare. Used to slow down password guessing.
    headers.set('x-forwarded-for', request.headers.get('cf-connecting-ip') ?? 'unknown');
    headers.set('x-forwarded-proto', url.protocol.replace(':', ''));
    headers.delete('x-forwarded-host');
    const forum = env.FORUM.get(env.FORUM.idFromName('forum'));
    return forum.fetch(new Request(request, { headers }));
  },
};
