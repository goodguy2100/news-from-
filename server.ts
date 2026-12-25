import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { forumStore } from './server/store.ts';
import { isValidHttpUrl } from './server/security.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

function getBearerToken(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : undefined;
}

function getSafeOrigin(req: Request): string {
  const envUrl = process.env.APP_URL;
  if (envUrl && isValidHttpUrl(envUrl)) {
    return new URL(envUrl).origin;
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim();
  const proto = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`)
    .split(',')[0]
    .trim();
  const candidate = `${proto}://${host}`;
  return isValidHttpUrl(candidate) ? new URL(candidate).origin : `http://localhost:${PORT}`;
}

async function startServer() {
  const app = express();
  // One proxy, the host's own. Trusting more would let visitors fake their address.
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Slows down password guessing: 10 wrong tries for a phone (or 30 from one address) locks it for 15 minutes.
  const wrongTries = new Map<string, { count: number; until: number }>();
  app.use(['/api/auth/login', '/api/auth/reset', '/api/admin/login'], (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    for (const [key, entry] of wrongTries) if (entry.until < now) wrongTries.delete(key);
    const phone = String(req.body?.phone ?? '').replace(/\D/g, '').slice(-9);
    const limits: Array<[string, number]> = [[`ip:${req.ip}`, 30]];
    if (phone) limits.push([`phone:${phone}`, 10]);
    if (req.baseUrl === '/api/admin/login') limits.push([`admin:${req.ip}`, 10]);
    if (limits.some(([key, max]) => (wrongTries.get(key)?.count ?? 0) >= max)) {
      res.status(429).json({ error: 'Too many wrong tries. Please wait 15 minutes.' });
      return;
    }
    res.on('finish', () => {
      if (res.statusCode < 400) return;
      for (const [key] of limits) {
        const entry = wrongTries.get(key) ?? { count: 0, until: now + 1000 * 60 * 15 };
        entry.count += 1;
        wrongTries.set(key, entry);
      }
    });
    next();
  });

  // --- Member Auth ---

  app.post('/api/auth/signup', (req: Request, res: Response) => {
    const result = forumStore.signup(req.body?.phone, req.body?.password, req.body?.deviceId, {
      firstName: req.body?.firstName,
      lastName: req.body?.lastName,
      ward: req.body?.ward,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ token: result.token, member: result.member });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const result = forumStore.login(req.body?.phone, req.body?.password, req.body?.deviceId);
    if (!result.ok) {
      res.status(401).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, member: result.member });
  });

  app.post('/api/auth/reset', (req: Request, res: Response) => {
    const result = forumStore.resetAccount(req.body?.phone, req.body?.password, req.body?.deviceId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ token: result.token, member: result.member });
  });

  app.post('/api/needs', (req: Request, res: Response) => {
    const result = forumStore.addNeed(req.body ?? {});
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ ok: true });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const member = forumStore.getMemberByToken(getBearerToken(req));
    if (!member) {
      res.status(401).json({ error: 'Not signed in.' });
      return;
    }
    const profile = forumStore.getMemberProfile(member.id);
    res.json({ member: profile });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    forumStore.logout(getBearerToken(req));
    res.json({ ok: true });
  });

  // --- Public & Member Feed ---

  app.get('/api/posts', (req: Request, res: Response) => {
    const viewer = forumStore.getMemberByToken(getBearerToken(req));
    const category = typeof req.query.category === 'string' ? req.query.category : 'all';
    const channelId = typeof req.query.channelId === 'string' ? req.query.channelId : 'all';
    const posts = forumStore.listPosts(viewer, category, channelId);
    res.json({ posts });
  });

  app.post('/api/posts', (req: Request, res: Response) => {
    const token = getBearerToken(req);
    const isAdmin = forumStore.verifyAdminToken(token);
    if (!isAdmin) {
      res.status(403).json({ error: 'Only the administrator can publish new posts or polls.' });
      return;
    }
    const result = forumStore.createPost(null, true, {
      category: req.body?.category,
      channelId: req.body?.channelId,
      title: req.body?.title,
      body: req.body?.body,
      pollOptions: req.body?.pollOptions,
    });
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ post: result.post });
  });

  app.post('/api/posts/:id/like', (req: Request, res: Response) => {
    const member = forumStore.getMemberByToken(getBearerToken(req));
    if (!member) {
      res.status(401).json({ error: 'Sign in to like posts and collect points.' });
      return;
    }
    const result = forumStore.toggleLike(member, req.params.id);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/posts/:id/comments', (req: Request, res: Response) => {
    const member = forumStore.getMemberByToken(getBearerToken(req));
    if (!member) {
      res.status(401).json({ error: 'Sign in to comment and earn +1 point.' });
      return;
    }
    const result = forumStore.addComment(member, req.params.id, req.body?.body);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.post('/api/posts/:id/vote', (req: Request, res: Response) => {
    const member = forumStore.getMemberByToken(getBearerToken(req));
    if (!member) {
      res.status(401).json({ error: 'Sign in to vote in community polls.' });
      return;
    }
    const optionId = typeof req.body?.optionId === 'string' ? req.body.optionId : '';
    const result = forumStore.votePoll(member, req.params.id, optionId);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/channels/:id/follow', (req: Request, res: Response) => {
    const member = forumStore.getMemberByToken(getBearerToken(req));
    if (!member) {
      res.status(401).json({ error: 'Sign in to follow channels.' });
      return;
    }
    const result = forumStore.toggleFollowChannel(member, req.params.id);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  // --- Sharing & Referral Clicks ---

  app.post('/api/posts/:id/share', (req: Request, res: Response) => {
    const member = forumStore.getMemberByToken(getBearerToken(req));
    if (!member) {
      res.status(401).json({ error: 'Sign in to generate your tracked share link and earn +2 points.' });
      return;
    }
    const mode = req.body?.mode === 'public' ? 'public' : 'direct';
    const channelHint = typeof req.body?.channelHint === 'string' ? req.body.channelHint : mode;
    const result = forumStore.createShareLink(
      member,
      req.params.id,
      mode,
      channelHint,
      getSafeOrigin(req),
      req.body?.deviceId,
    );
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/referrals/click', (req: Request, res: Response) => {
    const result = forumStore.recordReferralClick({
      refCode: req.body?.refCode,
      postId: req.body?.postId,
      mode: req.body?.mode,
      deviceId: req.body?.deviceId,
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  });

  app.get('/api/referrals/me', (req: Request, res: Response) => {
    const member = forumStore.getMemberByToken(getBearerToken(req));
    if (!member) {
      res.status(401).json({ error: 'Sign in to view your referral links and click log.' });
      return;
    }
    res.json(forumStore.getMemberReferrals(member));
  });

  // --- Rewards & Claims ---

  app.get('/api/rewards/me', (req: Request, res: Response) => {
    const member = forumStore.getMemberByToken(getBearerToken(req));
    if (!member) {
      res.status(401).json({ error: 'Sign in to view your points and claims.' });
      return;
    }
    res.json(forumStore.getMemberRewards(member));
  });

  app.post('/api/rewards/redeem', (req: Request, res: Response) => {
    const member = forumStore.getMemberByToken(getBearerToken(req));
    if (!member) {
      res.status(401).json({ error: 'Sign in to redeem your points.' });
      return;
    }
    const rewardId = typeof req.body?.rewardId === 'string' ? req.body.rewardId : '';
    const targetPhone = typeof req.body?.targetPhone === 'string' ? req.body.targetPhone : member.phone;
    const result = forumStore.redeemReward(member, rewardId, targetPhone);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  // --- Admin Review Queue ---

  app.get('/api/admin/status', (req: Request, res: Response) => {
    res.json(forumStore.getAdminStatus(getBearerToken(req)));
  });

  app.post('/api/admin/setup', (req: Request, res: Response) => {
    // Online, the first visitor must not be able to claim the admin panel: set ADMIN_PASSCODE instead.
    const from = req.socket.remoteAddress ?? '';
    const isThisComputer = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(from) && !req.headers['x-forwarded-for'];
    if (!isThisComputer) {
      res.status(403).json({ error: 'Set ADMIN_PASSCODE in the hosting settings, then sign in with it here.' });
      return;
    }
    const result = forumStore.setupAdminPassword(req.body?.password);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json({ token: result.token });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const result = forumStore.loginAdmin(req.body?.password);
    if (!result.ok) {
      res.status(401).json({ error: result.error });
      return;
    }
    res.json({ token: result.token });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    forumStore.logout(getBearerToken(req));
    res.json({ ok: true });
  });

  app.get('/api/admin/overview', (req: Request, res: Response) => {
    if (!forumStore.verifyAdminToken(getBearerToken(req))) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }
    res.json(forumStore.getAdminOverview());
  });

  app.get('/api/admin/people', (req: Request, res: Response) => {
    if (!forumStore.verifyAdminToken(getBearerToken(req))) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }
    res.json(forumStore.getAdminPeople());
  });

  app.post('/api/admin/members/:id/allow-reset', (req: Request, res: Response) => {
    if (!forumStore.verifyAdminToken(getBearerToken(req))) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }
    const result = forumStore.allowReset(req.params.id);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/admin/claims/:id/resolve', (req: Request, res: Response) => {
    if (!forumStore.verifyAdminToken(getBearerToken(req))) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }
    const result = forumStore.resolveClaim(req.params.id, req.body?.status, req.body?.note);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.post('/api/admin/posts/:id/pin', (req: Request, res: Response) => {
    if (!forumStore.verifyAdminToken(getBearerToken(req))) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }
    const result = forumStore.togglePinPost(req.params.id);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.delete('/api/admin/posts/:id', (req: Request, res: Response) => {
    if (!forumStore.verifyAdminToken(getBearerToken(req))) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }
    const result = forumStore.deletePost(req.params.id);
    if (!result.ok) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  // --- Frontend Serving ---

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'API route not found.' });
        return;
      }
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        next();
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BOB CEO FORUM server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BOB CEO FORUM server:', err);
  process.exit(1);
});
