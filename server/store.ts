import {
  AdminClaimSummary,
  AdminMember,
  AdminOverviewResponse,
  ClaimStatus,
  ClickOutcome,
  CommentItem,
  FORUM_CHANNELS,
  LedgerEntry,
  LedgerReason,
  MemberProfile,
  NEED_STATUSES,
  NeedAnswer,
  NeedSummary,
  POINT_RULES,
  PROBLEMS,
  PostCategory,
  PostItem,
  REWARD_TIERS,
  ReferralClickRecord,
  RewardClaim,
  ShareLinkRecord,
  ShareMode,
  WARDS,
} from '../src/types.ts';
import {
  constantTimeStringEqual,
  createSessionToken,
  generateId,
  generateRefCode,
  hashDeviceId,
  hashPassword,
  hashToken,
  memberHandleFromPhone,
  maskPhone,
  normalizePhone,
  sanitizeDeviceId,
  sanitizeText,
  verifyPassword,
} from './security.ts';
import { createSeedPosts } from './seed.ts';
import { readFile, writeFile } from './storage.ts';

interface StoredMember {
  id: string;
  phone: string;
  firstName?: string;
  lastName?: string;
  ward?: string;
  resetAllowedUntil?: string;
  passwordHash: string;
  handle: string;
  refCode: string;
  pointsBalance: number;
  lifetimePointsEarned: number;
  likeCycleProgress: number;
  rewardedLikePostIds: string[];
  rewardedCommentPostIds: string[];
  rewardedSharePostIds: string[];
  knownDeviceHashes: string[];
  followedChannels: string[];
  createdAt: string;
}

interface StoredSession {
  tokenHash: string;
  kind: 'member' | 'admin';
  memberId?: string;
  createdAt: string;
  expiresAt: string;
}

interface DatabaseSchema {
  version: number;
  admin: {
    passwordHash: string | null;
    claimedAt: string | null;
  };
  members: StoredMember[];
  sessions: StoredSession[];
  posts: PostItem[];
  comments: CommentItem[];
  likes: Array<{ memberId: string; postId: string; createdAt: string }>;
  pollVotes: Array<{ memberId: string; postId: string; optionId: string; createdAt: string }>;
  shareLinks: ShareLinkRecord[];
  referralClicks: Array<ReferralClickRecord & { dedupeKey: string }>;
  ledger: LedgerEntry[];
  claims: RewardClaim[];
  needs: Array<NeedAnswer & { deviceHash: string }>;
}

const DB_FILE = 'bob-ceo-forum.json';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

function createInitialDb(): DatabaseSchema {
  return {
    version: 1,
    admin: {
      passwordHash: null,
      claimedAt: null,
    },
    members: [],
    sessions: [],
    posts: createSeedPosts(),
    comments: [],
    likes: [],
    pollVotes: [],
    shareLinks: [],
    referralClicks: [],
    ledger: [],
    claims: [],
    needs: [],
  };
}

class ForumStore {
  private db: DatabaseSchema;

  constructor() {
    this.db = this.load();
    this.removeMadeUpActivity();
    this.pruneExpiredSessions();
  }

  // Forget what is in memory and read the saved file again.
  public reload(): void {
    this.db = this.load();
  }

  private load(): DatabaseSchema {
    const raw = readFile(DB_FILE);
    if (raw === null) {
      const fresh = createInitialDb();
      this.persist(fresh);
      return fresh;
    }
    // If the saved file is damaged this stops the site, so it never replaces real members with an empty list.
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    const fresh = createInitialDb();
    return {
      ...fresh,
      ...parsed,
      admin: {
        passwordHash: parsed.admin?.passwordHash ?? null,
        claimedAt: parsed.admin?.claimedAt ?? null,
      },
      members: Array.isArray(parsed.members) ? parsed.members : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
      posts: Array.isArray(parsed.posts) && parsed.posts.length > 0 ? parsed.posts : fresh.posts,
      comments: Array.isArray(parsed.comments) ? parsed.comments : fresh.comments,
      likes: Array.isArray(parsed.likes) ? parsed.likes : [],
      pollVotes: Array.isArray(parsed.pollVotes) ? parsed.pollVotes : [],
      shareLinks: Array.isArray(parsed.shareLinks) ? parsed.shareLinks : [],
      referralClicks: Array.isArray(parsed.referralClicks) ? parsed.referralClicks : [],
      ledger: Array.isArray(parsed.ledger) ? parsed.ledger : [],
      claims: Array.isArray(parsed.claims) ? parsed.claims : [],
      needs: Array.isArray(parsed.needs) ? parsed.needs : [],
    };
  }

  private persist(target: DatabaseSchema = this.db): void {
    writeFile(DB_FILE, JSON.stringify(target));
  }

  // The first version of the site came with invented comments, likes and votes. Real ones are kept.
  private removeMadeUpActivity(): void {
    const db = this.db;
    if (!db.comments.some((c) => c.authorId.startsWith('seed_member_'))) return;
    db.comments = db.comments.filter((c) => !c.authorId.startsWith('seed_member_'));
    const samples = new Map(createSeedPosts().map((p) => [p.id, p]));
    db.posts = db.posts.filter(
      (p) => p.id !== 'post_feedback_email_recovery' || db.comments.some((c) => c.postId === p.id),
    );
    for (const post of db.posts) {
      if (post.authorId !== 'system_bob') continue;
      const sample = samples.get(post.id);
      if (sample) {
        post.title = sample.title;
        post.body = sample.body;
      }
      post.likesCount = db.likes.filter((l) => l.postId === post.id).length;
      post.commentsCount = db.comments.filter((c) => c.postId === post.id).length;
      post.sharesCount = db.shareLinks.filter((l) => l.postId === post.id).length;
      post.referralClicksCount = db.referralClicks.filter(
        (c) => c.postId === post.id && c.outcome === 'credited',
      ).length;
      for (const option of post.pollOptions ?? []) {
        option.votes = db.pollVotes.filter((v) => v.postId === post.id && v.optionId === option.id).length;
      }
    }
    this.persist();
  }

  private pruneExpiredSessions(): void {
    const now = Date.now();
    const before = this.db.sessions.length;
    this.db.sessions = this.db.sessions.filter((s) => Date.parse(s.expiresAt) > now);
    if (this.db.sessions.length !== before) {
      this.persist();
    }
  }

  private toMemberProfile(member: StoredMember): MemberProfile {
    const totalLikesCount = this.db.likes.filter((l) => l.memberId === member.id).length;
    const totalCommentsCount = this.db.comments.filter((c) => c.authorId === member.id).length;
    const totalSharesCount = this.db.shareLinks.filter((s) => s.memberId === member.id).length;
    const totalCreditedClicks = this.db.referralClicks.filter(
      (c) => c.ownerMemberId === member.id && c.outcome === 'credited',
    ).length;

    return {
      id: member.id,
      phone: member.phone,
      maskedPhone: maskPhone(member.phone),
      handle: member.handle,
      refCode: member.refCode,
      pointsBalance: member.pointsBalance,
      lifetimePointsEarned: member.lifetimePointsEarned,
      likeCycleProgress: member.likeCycleProgress,
      totalLikesCount,
      totalCommentsCount,
      totalSharesCount,
      totalCreditedClicks,
      followedChannels: [...member.followedChannels],
      createdAt: member.createdAt,
    };
  }

  private appendLedger(
    member: StoredMember,
    reason: LedgerReason,
    pointsDelta: number,
    label: string,
    postId?: string,
  ): LedgerEntry {
    member.pointsBalance += pointsDelta;
    if (pointsDelta > 0 && reason !== 'refund') {
      member.lifetimePointsEarned += pointsDelta;
    }
    const entry: LedgerEntry = {
      id: generateId('ldg'),
      memberId: member.id,
      reason,
      pointsDelta,
      balanceAfter: member.pointsBalance,
      label,
      postId,
      createdAt: new Date().toISOString(),
    };
    this.db.ledger.unshift(entry);
    return entry;
  }

  private issueSession(kind: 'member' | 'admin', memberId?: string): string {
    const token = createSessionToken();
    const now = Date.now();
    this.db.sessions.push({
      tokenHash: hashToken(token),
      kind,
      memberId,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
    });
    return token;
  }

  private recordDevice(member: StoredMember, rawDeviceId: unknown): void {
    const deviceId = sanitizeDeviceId(rawDeviceId);
    if (!deviceId) return;
    const hashed = hashDeviceId(deviceId);
    if (!member.knownDeviceHashes.includes(hashed)) {
      member.knownDeviceHashes.push(hashed);
    }
  }

  // --- Auth ---

  public signup(
    rawPhone: string,
    rawPassword: string,
    rawDeviceId: unknown,
    details: { firstName?: unknown; lastName?: unknown; ward?: unknown } = {},
  ): { ok: true; token: string; member: MemberProfile } | { ok: false; error: string } {
    const firstName = sanitizeText(details.firstName, 40);
    const lastName = sanitizeText(details.lastName, 40);
    if (!firstName || !lastName) {
      return { ok: false, error: 'Enter your first and last name.' };
    }
    const ward = String(details.ward ?? '');
    if (!WARDS.includes(ward)) {
      return { ok: false, error: 'Choose where you are from.' };
    }
    const phone = normalizePhone(rawPhone);
    if (!phone) {
      return { ok: false, error: 'Enter a valid phone number (7 to 15 digits).' };
    }
    const password = String(rawPassword || '');
    if (password.length < 4 || password.length > 72) {
      return { ok: false, error: 'Create a password between 4 and 72 characters.' };
    }
    const existing = this.db.members.find((m) => m.phone === phone);
    if (existing) {
      return { ok: false, error: 'This phone number is already registered. Please log in.' };
    }

    let refCode = generateRefCode();
    while (this.db.members.some((m) => m.refCode === refCode)) {
      refCode = generateRefCode();
    }

    const member: StoredMember = {
      id: generateId('mem'),
      phone,
      firstName,
      lastName,
      ward,
      passwordHash: hashPassword(password),
      handle: memberHandleFromPhone(phone),
      refCode,
      pointsBalance: 0,
      lifetimePointsEarned: 0,
      likeCycleProgress: 0,
      rewardedLikePostIds: [],
      rewardedCommentPostIds: [],
      rewardedSharePostIds: [],
      knownDeviceHashes: [],
      followedChannels: ['general'],
      createdAt: new Date().toISOString(),
    };

    this.recordDevice(member, rawDeviceId);
    this.appendLedger(
      member,
      'signup',
      POINT_RULES.SIGNUP_BONUS,
      'Welcome bonus for joining BOB CEO FORUM',
    );

    this.db.members.push(member);
    const token = this.issueSession('member', member.id);
    this.persist();

    return { ok: true, token, member: this.toMemberProfile(member) };
  }

  public login(
    rawPhone: string,
    rawPassword: string,
    rawDeviceId: unknown,
  ): { ok: true; token: string; member: MemberProfile } | { ok: false; error: string } {
    const phone = normalizePhone(rawPhone);
    if (!phone) {
      return { ok: false, error: 'Enter a valid phone number.' };
    }
    const password = String(rawPassword || '');
    const member = this.db.members.find((m) => m.phone === phone);
    if (!member || !verifyPassword(password, member.passwordHash)) {
      return { ok: false, error: 'Phone number or password does not match.' };
    }

    this.recordDevice(member, rawDeviceId);
    const token = this.issueSession('member', member.id);
    this.persist();
    return { ok: true, token, member: this.toMemberProfile(member) };
  }

  // No SMS here, so a forgotten password means starting afresh with zero points. It only works on a phone
  // that has used the account, or after the admin allows it: a phone number alone must not wipe an account.
  public resetAccount(
    rawPhone: string,
    rawPassword: string,
    rawDeviceId: unknown,
  ): { ok: true; token: string; member: MemberProfile } | { ok: false; error: string } {
    const phone = normalizePhone(rawPhone);
    const password = String(rawPassword || '');
    if (!phone) return { ok: false, error: 'Enter a valid phone number.' };
    if (password.length < 4 || password.length > 72) {
      return { ok: false, error: 'Create a password between 4 and 72 characters.' };
    }
    const deviceId = sanitizeDeviceId(rawDeviceId);
    const member = this.db.members.find((m) => m.phone === phone);
    const allowedByAdmin = Boolean(member?.resetAllowedUntil && Date.parse(member.resetAllowedUntil) > Date.now());
    const knownDevice = Boolean(member && deviceId && member.knownDeviceHashes.includes(hashDeviceId(deviceId)));
    if (!member || (!allowedByAdmin && !knownDevice)) {
      return {
        ok: false,
        error: 'We could not reset it from this phone. Use the phone you signed up with, or ask the team to allow a reset.',
      };
    }
    if (member.pointsBalance > 0) {
      this.appendLedger(member, 'reset', -member.pointsBalance, 'Account started afresh after a forgotten password');
    }
    member.likeCycleProgress = 0;
    member.passwordHash = hashPassword(password);
    delete member.resetAllowedUntil;
    this.db.sessions = this.db.sessions.filter((s) => s.memberId !== member.id);
    this.recordDevice(member, rawDeviceId);
    const token = this.issueSession('member', member.id);
    this.persist();
    return { ok: true, token, member: this.toMemberProfile(member) };
  }

  public allowReset(memberId: string): { ok: true } | { ok: false; error: string } {
    const member = this.db.members.find((m) => m.id === memberId);
    if (!member) return { ok: false, error: 'Member not found.' };
    member.resetAllowedUntil = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
    this.persist();
    return { ok: true };
  }

  // --- Ward needs ---

  public addNeed(input: Record<string, unknown>): { ok: true } | { ok: false; error: string } {
    const ward = String(input.ward ?? '');
    const problem = String(input.problem ?? '');
    const status = String(input.status ?? '');
    if (!WARDS.includes(ward) || !PROBLEMS.includes(problem) || !NEED_STATUSES.includes(status)) {
      return { ok: false, error: 'Please answer all three questions.' };
    }
    const deviceId = sanitizeDeviceId(input.deviceId);
    if (!deviceId) return { ok: false, error: 'Could not send from this browser. Please try another one.' };
    const deviceHash = hashDeviceId(deviceId);
    const dayAgo = Date.now() - 1000 * 60 * 60 * 24;
    if (this.db.needs.filter((n) => n.deviceHash === deviceHash && Date.parse(n.createdAt) > dayAgo).length >= 5) {
      return { ok: false, error: 'You have sent 5 answers today. Please come back tomorrow.' };
    }
    this.db.needs.unshift({
      id: generateId('need'),
      ward,
      problem,
      status,
      details: sanitizeText(input.details, 300),
      promised: sanitizeText(input.promised, 300),
      createdAt: new Date().toISOString(),
      deviceHash,
    });
    this.persist();
    return { ok: true };
  }

  public getAdminPeople(): { summary: NeedSummary[]; answers: NeedAnswer[]; members: AdminMember[] } {
    const groups = new Map<string, NeedSummary & { devices: Set<string> }>();
    // Newest first, so each phone's latest answer is the one counted.
    for (const n of this.db.needs) {
      const key = `${n.ward}|${n.problem}`;
      const g = groups.get(key) ?? {
        ward: n.ward, problem: n.problem, people: 0, notDone: 0, latest: '', latestAt: n.createdAt, devices: new Set<string>(),
      };
      groups.set(key, g);
      if (!g.latest && (n.details || n.promised)) {
        g.latest = n.details || n.promised;
        g.latestAt = n.createdAt;
      }
      if (g.devices.has(n.deviceHash)) continue;
      g.devices.add(n.deviceHash);
      g.people += 1;
      if (n.status === 'Nothing' || n.status === 'Promised, not done') g.notDone += 1;
    }
    return {
      summary: [...groups.values()].map(({ devices: _devices, ...rest }) => rest).sort((a, b) => b.people - a.people),
      answers: this.db.needs.map(({ deviceHash: _hash, ...rest }) => rest),
      members: this.db.members.map((m) => ({
        id: m.id,
        name: [m.firstName, m.lastName].filter(Boolean).join(' '),
        phone: m.phone,
        ward: m.ward ?? '',
        points: m.pointsBalance,
        resetAllowed: Boolean(m.resetAllowedUntil && Date.parse(m.resetAllowedUntil) > Date.now()),
        createdAt: m.createdAt,
      })),
    };
  }

  public getMemberByToken(token: string | undefined): StoredMember | null {
    if (!token) return null;
    this.pruneExpiredSessions();
    const hashed = hashToken(token);
    const session = this.db.sessions.find((s) => s.tokenHash === hashed && s.kind === 'member');
    if (!session || !session.memberId) return null;
    return this.db.members.find((m) => m.id === session.memberId) ?? null;
  }

  public getMemberProfile(memberId: string): MemberProfile | null {
    const member = this.db.members.find((m) => m.id === memberId);
    return member ? this.toMemberProfile(member) : null;
  }

  public logout(token: string | undefined): void {
    if (!token) return;
    const hashed = hashToken(token);
    this.db.sessions = this.db.sessions.filter((s) => s.tokenHash !== hashed);
    this.persist();
  }

  // --- Feed & Posts ---

  public listPosts(viewer: StoredMember | null, category?: string, channelId?: string): PostItem[] {
    let posts = [...this.db.posts];
    if (category && category !== 'all') {
      if (category === 'following') {
        if (viewer) {
          const followed = new Set(viewer.followedChannels);
          posts = posts.filter((p) => followed.has(p.channelId));
        } else {
          posts = [];
        }
      } else {
        posts = posts.filter((p) => p.category === category);
      }
    }
    if (channelId && channelId !== 'all') {
      posts = posts.filter((p) => p.channelId === channelId);
    }

    posts.sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
        return a.isPinned ? -1 : 1;
      }
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });

    const viewerLiked = new Set(
      viewer ? this.db.likes.filter((l) => l.memberId === viewer.id).map((l) => l.postId) : [],
    );
    const viewerVotes = new Map<string, string>();
    if (viewer) {
      for (const v of this.db.pollVotes) {
        if (v.memberId === viewer.id) {
          viewerVotes.set(v.postId, v.optionId);
        }
      }
    }
    const viewerChannels = new Set(viewer ? viewer.followedChannels : []);

    return posts.map((post) => {
      const comments = this.db.comments
        .filter((c) => c.postId === post.id)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

      return {
        ...post,
        commentsCount: comments.length,
        likedByMe: viewerLiked.has(post.id),
        votedOptionId: viewerVotes.get(post.id) ?? null,
        channelFollowedByMe: viewerChannels.has(post.channelId),
        comments,
      };
    });
  }

  public createPost(
    author: StoredMember | null,
    isAdminAuthor: boolean,
    input: {
      category: unknown;
      channelId: unknown;
      title: unknown;
      body: unknown;
      pollOptions?: unknown;
    },
  ): { ok: true; post: PostItem } | { ok: false; error: string } {
    const allowedCategories: PostCategory[] = ['news', 'community', 'poll', 'feedback'];
    const rawCat = String(input.category || 'community') as PostCategory;
    if (!allowedCategories.includes(rawCat)) {
      return { ok: false, error: 'Select a valid post category.' };
    }

    const channel = FORUM_CHANNELS.find((c) => c.id === String(input.channelId || 'general'));
    if (!channel) {
      return { ok: false, error: 'Select a valid forum channel.' };
    }

    const title = sanitizeText(input.title, 140);
    const body = sanitizeText(input.body, 2000);
    if (title.length < 6) {
      return { ok: false, error: 'Title must be at least 6 characters.' };
    }
    if (body.length < 12) {
      return { ok: false, error: 'Share a bit more detail in your post (min 12 characters).' };
    }

    let pollOptions: PostItem['pollOptions'];
    if (rawCat === 'poll') {
      const rawArr = Array.isArray(input.pollOptions) ? input.pollOptions : [];
      const cleaned = rawArr
        .map((opt) => sanitizeText(opt, 80))
        .filter((opt) => opt.length > 0)
        .slice(0, 6);
      if (cleaned.length < 2) {
        return { ok: false, error: 'Polls require at least 2 options.' };
      }
      pollOptions = cleaned.map((label, idx) => ({
        id: `opt_${Date.now().toString(36)}_${idx}`,
        label,
        votes: 0,
      }));
    }

    const post: PostItem = {
      id: generateId('post'),
      category: rawCat,
      channelId: channel.id,
      channelName: channel.name,
      authorId: isAdminAuthor ? 'admin_bob' : author ? author.id : 'system_bob',
      authorLabel: isAdminAuthor ? 'BOB CEO FORUM Team' : author ? author.handle : 'Guest',
      isOfficial: isAdminAuthor,
      isPinned: false,
      title,
      body,
      pollOptions,
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      referralClicksCount: 0,
      createdAt: new Date().toISOString(),
    };

    this.db.posts.unshift(post);
    this.persist();
    return {
      ok: true,
      post: {
        ...post,
        likedByMe: false,
        votedOptionId: null,
        channelFollowedByMe: author ? author.followedChannels.includes(channel.id) : false,
        comments: [],
      },
    };
  }

  public toggleLike(
    member: StoredMember,
    postId: string,
  ):
    | {
        ok: true;
        liked: boolean;
        likesCount: number;
        pointsAwarded: number;
        milestoneHit: boolean;
        member: MemberProfile;
      }
    | { ok: false; error: string } {
    const post = this.db.posts.find((p) => p.id === postId);
    if (!post) return { ok: false, error: 'Post not found.' };

    const existingIdx = this.db.likes.findIndex(
      (l) => l.memberId === member.id && l.postId === postId,
    );

    let liked = false;
    let pointsAwarded = 0;
    let milestoneHit = false;

    if (existingIdx >= 0) {
      this.db.likes.splice(existingIdx, 1);
      post.likesCount = Math.max(0, post.likesCount - 1);
      liked = false;
    } else {
      this.db.likes.push({
        memberId: member.id,
        postId,
        createdAt: new Date().toISOString(),
      });
      post.likesCount += 1;
      liked = true;

      if (!member.rewardedLikePostIds.includes(postId)) {
        member.rewardedLikePostIds.push(postId);
        member.likeCycleProgress += 1;
        if (member.likeCycleProgress >= POINT_RULES.LIKES_PER_MILESTONE) {
          member.likeCycleProgress = 0;
          pointsAwarded = POINT_RULES.LIKE_MILESTONE_POINTS;
          milestoneHit = true;
          this.appendLedger(
            member,
            'likes_milestone',
            pointsAwarded,
            `Liked ${POINT_RULES.LIKES_PER_MILESTONE} community posts`,
            postId,
          );
        }
      }
    }

    this.persist();
    return {
      ok: true,
      liked,
      likesCount: post.likesCount,
      pointsAwarded,
      milestoneHit,
      member: this.toMemberProfile(member),
    };
  }

  public addComment(
    member: StoredMember,
    postId: string,
    rawBody: unknown,
  ):
    | {
        ok: true;
        comment: CommentItem;
        pointsAwarded: number;
        member: MemberProfile;
      }
    | { ok: false; error: string } {
    const post = this.db.posts.find((p) => p.id === postId);
    if (!post) return { ok: false, error: 'Post not found.' };

    const body = sanitizeText(rawBody, 1200);
    if (body.length < 2) {
      return { ok: false, error: 'Write a short comment before posting.' };
    }
    const wordCount = body.split(/\s+/).filter(Boolean).length;
    if (wordCount > POINT_RULES.MAX_COMMENT_WORDS) {
      return {
        ok: false,
        error: `Comments are limited to ${POINT_RULES.MAX_COMMENT_WORDS} words (currently ${wordCount}).`,
      };
    }

    let awardedPoint = false;
    let pointsAwarded = 0;
    if (!member.rewardedCommentPostIds.includes(postId)) {
      member.rewardedCommentPostIds.push(postId);
      awardedPoint = true;
      pointsAwarded = POINT_RULES.COMMENT_POINTS;
      this.appendLedger(
        member,
        'comment',
        pointsAwarded,
        `Feedback comment on "${post.title.slice(0, 42)}"`,
        postId,
      );
    }

    const comment: CommentItem = {
      id: generateId('cmt'),
      postId,
      authorId: member.id,
      authorLabel: member.handle,
      body,
      awardedPoint,
      createdAt: new Date().toISOString(),
    };
    this.db.comments.push(comment);
    post.commentsCount = this.db.comments.filter((c) => c.postId === postId).length;
    this.persist();

    return {
      ok: true,
      comment,
      pointsAwarded,
      member: this.toMemberProfile(member),
    };
  }

  public votePoll(
    member: StoredMember,
    postId: string,
    optionId: string,
  ):
    | {
        ok: true;
        pollOptions: NonNullable<PostItem['pollOptions']>;
        votedOptionId: string;
      }
    | { ok: false; error: string } {
    const post = this.db.posts.find((p) => p.id === postId);
    if (!post || post.category !== 'poll' || !post.pollOptions) {
      return { ok: false, error: 'Poll not found.' };
    }
    const existing = this.db.pollVotes.find(
      (v) => v.memberId === member.id && v.postId === postId,
    );
    if (existing) {
      return { ok: false, error: 'You already voted in this poll.' };
    }
    const option = post.pollOptions.find((o) => o.id === optionId);
    if (!option) {
      return { ok: false, error: 'Invalid poll option.' };
    }

    option.votes += 1;
    this.db.pollVotes.push({
      memberId: member.id,
      postId,
      optionId,
      createdAt: new Date().toISOString(),
    });
    this.persist();

    return {
      ok: true,
      pollOptions: post.pollOptions,
      votedOptionId: optionId,
    };
  }

  public toggleFollowChannel(
    member: StoredMember,
    channelId: string,
  ): { ok: true; followed: boolean; member: MemberProfile } | { ok: false; error: string } {
    if (!FORUM_CHANNELS.some((c) => c.id === channelId)) {
      return { ok: false, error: 'Channel not found.' };
    }
    const idx = member.followedChannels.indexOf(channelId);
    let followed = false;
    if (idx >= 0) {
      member.followedChannels.splice(idx, 1);
      followed = false;
    } else {
      member.followedChannels.push(channelId);
      followed = true;
    }
    this.persist();
    return { ok: true, followed, member: this.toMemberProfile(member) };
  }

  // --- Sharing & Referral Tracking ---

  public createShareLink(
    member: StoredMember,
    postId: string,
    mode: ShareMode,
    channelHint: string,
    originUrl: string,
    rawDeviceId: unknown,
  ):
    | {
        ok: true;
        shareLink: ShareLinkRecord;
        pointsAwarded: number;
        sharesCount: number;
        member: MemberProfile;
      }
    | { ok: false; error: string } {
    const post = this.db.posts.find((p) => p.id === postId);
    if (!post) return { ok: false, error: 'Post not found.' };

    const safeMode: ShareMode = mode === 'public' ? 'public' : 'direct';
    const safeChannel = sanitizeText(channelHint, 32) || (safeMode === 'public' ? 'facebook' : 'direct');
    this.recordDevice(member, rawDeviceId);

    const shareUrlObj = new URL(originUrl);
    shareUrlObj.pathname = '/';
    shareUrlObj.search = '';
    shareUrlObj.hash = '';
    shareUrlObj.searchParams.set('ref', member.refCode);
    shareUrlObj.searchParams.set('post', post.id);
    shareUrlObj.searchParams.set('mode', safeMode);
    const shareUrl = shareUrlObj.toString();

    const message =
      safeMode === 'public'
        ? `Shared from BOB CEO FORUM — "${post.title}". Read the full discussion, leave feedback, and earn airtime rewards: ${shareUrl}`
        : `Check this out on BOB CEO FORUM — "${post.title}". Open the link to join in: ${shareUrl}`;

    let pointsAwarded = 0;
    if (!member.rewardedSharePostIds.includes(post.id)) {
      member.rewardedSharePostIds.push(post.id);
      pointsAwarded = POINT_RULES.SHARE_POINTS;
      this.appendLedger(
        member,
        'share',
        pointsAwarded,
        `Shared "${post.title.slice(0, 38)}" (${safeMode === 'public' ? 'Public post' : 'Direct to friend'})`,
        post.id,
      );
      post.sharesCount += 1;
    }

    const existingLink = this.db.shareLinks.find(
      (s) => s.memberId === member.id && s.postId === post.id && s.mode === safeMode,
    );

    let shareLink: ShareLinkRecord;
    if (existingLink) {
      existingLink.channelHint = safeChannel;
      existingLink.shareUrl = shareUrl;
      existingLink.message = message;
      existingLink.awardedPoints += pointsAwarded;
      shareLink = existingLink;
    } else {
      shareLink = {
        id: generateId('shr'),
        memberId: member.id,
        refCode: member.refCode,
        postId: post.id,
        postTitle: post.title,
        mode: safeMode,
        channelHint: safeChannel,
        shareUrl,
        message,
        awardedPoints: pointsAwarded,
        totalClicks: 0,
        creditedClicks: 0,
        blockedClicks: 0,
        createdAt: new Date().toISOString(),
      };
      this.db.shareLinks.unshift(shareLink);
    }

    this.persist();
    return {
      ok: true,
      shareLink,
      pointsAwarded,
      sharesCount: post.sharesCount,
      member: this.toMemberProfile(member),
    };
  }

  public recordReferralClick(input: {
    refCode: unknown;
    postId: unknown;
    mode: unknown;
    deviceId: unknown;
  }): {
    ok: boolean;
    outcome?: ClickOutcome;
    postTitle?: string;
    pointsAwarded: number;
    sharerHandle?: string;
    message: string;
  } {
    const refCode = sanitizeText(input.refCode, 20).toUpperCase();
    const postId = sanitizeText(input.postId, 64);
    const mode: ShareMode = input.mode === 'public' ? 'public' : 'direct';
    const deviceId = sanitizeDeviceId(input.deviceId);

    if (!refCode || !postId || !deviceId) {
      return {
        ok: false,
        pointsAwarded: 0,
        message: 'Invalid referral link details.',
      };
    }

    const owner = this.db.members.find((m) => m.refCode === refCode);
    const post = this.db.posts.find((p) => p.id === postId);
    if (!owner || !post) {
      return {
        ok: false,
        pointsAwarded: 0,
        message: 'Shared post link could not be matched.',
      };
    }

    const deviceHash = hashDeviceId(deviceId);
    const dedupeKey = `${refCode}::${postId}::${deviceHash}`;

    let outcome: ClickOutcome = 'credited';
    let pointsAwarded = 0;

    if (owner.knownDeviceHashes.includes(deviceHash)) {
      outcome = 'self_blocked';
    } else if (this.db.referralClicks.some((c) => c.dedupeKey === dedupeKey)) {
      outcome = 'duplicate_blocked';
    } else if (
      // Anyone can invent new devices, so a daily limit keeps fake clicks from being worth much.
      this.db.referralClicks.filter(
        (c) => c.ownerMemberId === owner.id && c.pointsAwarded > 0 && Date.parse(c.createdAt) > Date.now() - 1000 * 60 * 60 * 24,
      ).length >= POINT_RULES.MAX_CLICK_POINTS_PER_DAY
    ) {
      outcome = 'limit_reached';
    } else {
      outcome = 'credited';
      pointsAwarded = POINT_RULES.REFERRAL_CLICK_POINTS;
      this.appendLedger(
        owner,
        'referral_click',
        pointsAwarded,
        `Unique ${mode === 'public' ? 'public post' : 'friend'} link click on "${post.title.slice(0, 32)}"`,
        post.id,
      );
      post.referralClicksCount += 1;
    }

    const shareLink = this.db.shareLinks.find(
      (s) => s.memberId === owner.id && s.postId === post.id && s.mode === mode,
    );
    if (shareLink) {
      shareLink.totalClicks += 1;
      if (outcome === 'credited') shareLink.creditedClicks += 1;
      else shareLink.blockedClicks += 1;
    }

    this.db.referralClicks.unshift({
      id: generateId('clk'),
      shareLinkId: shareLink?.id,
      ownerMemberId: owner.id,
      refCode,
      postId: post.id,
      postTitle: post.title,
      mode,
      outcome,
      deviceHashShort: deviceHash.slice(0, 10),
      pointsAwarded,
      dedupeKey,
      createdAt: new Date().toISOString(),
    });

    this.persist();

    if (outcome === 'credited') {
      return {
        ok: true,
        outcome,
        postTitle: post.title,
        sharerHandle: owner.handle,
        pointsAwarded,
        message: `You opened "${post.title}" shared from BOB CEO FORUM by ${owner.handle}.`,
      };
    }

    return {
      ok: true,
      outcome,
      postTitle: post.title,
      sharerHandle: owner.handle,
      pointsAwarded: 0,
      message: `Opened "${post.title}" from BOB CEO FORUM.`,
    };
  }

  public getMemberReferrals(member: StoredMember): {
    refCode: string;
    links: ShareLinkRecord[];
    clicks: ReferralClickRecord[];
    totals: {
      totalLinks: number;
      directClicks: number;
      publicClicks: number;
      creditedClicks: number;
      blockedClicks: number;
      pointsFromReferrals: number;
    };
  } {
    const links = this.db.shareLinks.filter((s) => s.memberId === member.id);
    const clicks = this.db.referralClicks
      .filter((c) => c.ownerMemberId === member.id)
      .slice(0, 40)
      .map(({ dedupeKey: _ignored, ...rest }) => rest);

    const directClicks = clicks.filter((c) => c.mode === 'direct' && c.outcome === 'credited').length;
    const publicClicks = clicks.filter((c) => c.mode === 'public' && c.outcome === 'credited').length;
    const creditedClicks = clicks.filter((c) => c.outcome === 'credited').length;
    const blockedClicks = clicks.filter((c) => c.outcome !== 'credited').length;

    return {
      refCode: member.refCode,
      links,
      clicks,
      totals: {
        totalLinks: links.length,
        directClicks,
        publicClicks,
        creditedClicks,
        blockedClicks,
        pointsFromReferrals: creditedClicks * POINT_RULES.REFERRAL_CLICK_POINTS,
      },
    };
  }

  // --- Rewards & Ledger ---

  public getMemberRewards(member: StoredMember): {
    member: MemberProfile;
    ledger: LedgerEntry[];
    claims: RewardClaim[];
  } {
    const ledger = this.db.ledger.filter((l) => l.memberId === member.id).slice(0, 60);
    const claims = this.db.claims
      .filter((c) => c.memberId === member.id)
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    return {
      member: this.toMemberProfile(member),
      ledger,
      claims,
    };
  }

  public redeemReward(
    member: StoredMember,
    rewardId: string,
    rawTargetPhone: string,
  ):
    | { ok: true; claim: RewardClaim; member: MemberProfile }
    | { ok: false; error: string } {
    const tier = REWARD_TIERS.find((t) => t.id === rewardId);
    if (!tier) {
      return { ok: false, error: 'Reward tier not found.' };
    }

    const targetPhone = normalizePhone(rawTargetPhone || member.phone);
    if (!targetPhone) {
      return { ok: false, error: 'Enter a valid mobile number to receive your reward.' };
    }

    if (member.pointsBalance < tier.pointsCost) {
      return {
        ok: false,
        error: `You need ${tier.pointsCost - member.pointsBalance} more points to claim ${tier.title}.`,
      };
    }

    this.appendLedger(
      member,
      'redemption',
      -tier.pointsCost,
      `Claimed ${tier.title} (${maskPhone(targetPhone)})`,
    );

    const claim: RewardClaim = {
      id: generateId('clm'),
      memberId: member.id,
      memberHandle: member.handle,
      memberPhone: member.phone,
      rewardId: tier.id,
      rewardTitle: tier.title,
      valueLabel: tier.valueLabel,
      pointsCost: tier.pointsCost,
      targetPhone,
      status: 'pending',
      adminNote: '',
      createdAt: new Date().toISOString(),
    };

    this.db.claims.unshift(claim);
    this.persist();

    return {
      ok: true,
      claim,
      member: this.toMemberProfile(member),
    };
  }

  // --- Admin Auth & Review Queue ---

  private getEnvAdminPasscode(): string {
    return (process.env.ADMIN_PASSCODE || '').trim();
  }

  public getAdminStatus(token: string | undefined): {
    setupRequired: boolean;
    authenticated: boolean;
    envManaged: boolean;
  } {
    const envPasscode = this.getEnvAdminPasscode();
    const envManaged = envPasscode.length > 0;
    const setupRequired = !envManaged && !this.db.admin.passwordHash;
    const authenticated = this.verifyAdminToken(token);
    return { setupRequired, authenticated, envManaged };
  }

  public verifyAdminToken(token: string | undefined): boolean {
    if (!token) return false;
    this.pruneExpiredSessions();
    const hashed = hashToken(token);
    return this.db.sessions.some((s) => s.tokenHash === hashed && s.kind === 'admin');
  }

  public setupAdminPassword(
    rawPassword: string,
  ): { ok: true; token: string } | { ok: false; error: string } {
    if (this.getEnvAdminPasscode().length > 0) {
      return {
        ok: false,
        error: 'Admin passcode is managed by server environment configuration. Please sign in.',
      };
    }
    if (this.db.admin.passwordHash) {
      return { ok: false, error: 'Admin password has already been claimed. Please sign in.' };
    }
    const password = String(rawPassword || '');
    if (password.length < 6 || password.length > 72) {
      return { ok: false, error: 'Choose an admin password between 6 and 72 characters.' };
    }

    this.db.admin.passwordHash = hashPassword(password);
    this.db.admin.claimedAt = new Date().toISOString();
    const token = this.issueSession('admin');
    this.persist();
    return { ok: true, token };
  }

  public loginAdmin(
    rawPassword: string,
  ): { ok: true; token: string } | { ok: false; error: string } {
    const password = String(rawPassword || '');
    const envPasscode = this.getEnvAdminPasscode();
    if (envPasscode.length > 0) {
      if (!constantTimeStringEqual(password, envPasscode)) {
        return { ok: false, error: 'Incorrect admin passcode.' };
      }
    } else if (!this.db.admin.passwordHash) {
      return { ok: false, error: 'Admin password has not been set up yet.' };
    } else if (!verifyPassword(password, this.db.admin.passwordHash)) {
      return { ok: false, error: 'Incorrect admin password.' };
    }

    const token = this.issueSession('admin');
    this.persist();
    return { ok: true, token };
  }

  public getAdminOverview(): AdminOverviewResponse {
    const pendingClaimsList = this.db.claims.filter((c) => c.status === 'pending');
    const sentClaimsList = this.db.claims.filter((c) => c.status === 'sent');

    const claims: AdminClaimSummary[] = this.db.claims
      .slice()
      .sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return Date.parse(b.createdAt) - Date.parse(a.createdAt);
      })
      .map((claim) => {
        const entries = this.db.ledger.filter((l) => l.memberId === claim.memberId);
        const sumBy = (reason: LedgerReason) =>
          entries.filter((e) => e.reason === reason).reduce((acc, e) => acc + e.pointsDelta, 0);
        const member = this.db.members.find((m) => m.id === claim.memberId);
        const blockedClicksForMember = this.db.referralClicks.filter(
          (c) => c.ownerMemberId === claim.memberId && c.outcome !== 'credited',
        ).length;

        return {
          ...claim,
          breakdown: {
            signup: sumBy('signup'),
            likes_milestone: sumBy('likes_milestone'),
            comment: sumBy('comment'),
            share: sumBy('share'),
            referral_click: sumBy('referral_click'),
            refund: sumBy('refund'),
            memberBalanceNow: member?.pointsBalance ?? 0,
            blockedClicksForMember,
          },
        };
      });

    const recentClicks: ReferralClickRecord[] = this.db.referralClicks
      .slice(0, 30)
      .map(({ dedupeKey: _ignored, ...rest }) => rest);

    return {
      stats: {
        pendingClaims: pendingClaimsList.length,
        pointsPending: pendingClaimsList.reduce((sum, c) => sum + c.pointsCost, 0),
        totalSentClaims: sentClaimsList.length,
        totalSentPoints: sentClaimsList.reduce((sum, c) => sum + c.pointsCost, 0),
        totalMembers: this.db.members.length,
        totalPosts: this.db.posts.length,
        creditedReferralClicks: this.db.referralClicks.filter((c) => c.outcome === 'credited').length,
        blockedDuplicateClicks: this.db.referralClicks.filter((c) => c.outcome !== 'credited').length,
      },
      claims,
      recentClicks,
      posts: this.db.posts.map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        authorLabel: p.authorLabel,
        isPinned: Boolean(p.isPinned),
        likesCount: p.likesCount,
        commentsCount: this.db.comments.filter((c) => c.postId === p.id).length,
        sharesCount: p.sharesCount,
        createdAt: p.createdAt,
      })),
    };
  }

  public resolveClaim(
    claimId: string,
    decision: ClaimStatus,
    rawNote: unknown,
  ): { ok: true; claim: RewardClaim } | { ok: false; error: string } {
    if (decision !== 'sent' && decision !== 'declined') {
      return { ok: false, error: 'Choose either Sent or Declined.' };
    }
    const claim = this.db.claims.find((c) => c.id === claimId);
    if (!claim) {
      return { ok: false, error: 'Claim not found.' };
    }
    if (claim.status !== 'pending') {
      return { ok: false, error: 'This claim has already been processed.' };
    }

    const note = sanitizeText(rawNote, 240);
    claim.status = decision;
    claim.adminNote = note;
    claim.resolvedAt = new Date().toISOString();

    if (decision === 'declined') {
      const member = this.db.members.find((m) => m.id === claim.memberId);
      if (member) {
        this.appendLedger(
          member,
          'refund',
          claim.pointsCost,
          `Refund: ${claim.rewardTitle} declined${note ? ` (${note})` : ''}`,
        );
      }
    }

    this.persist();
    return { ok: true, claim };
  }

  public togglePinPost(postId: string): { ok: true; isPinned: boolean } | { ok: false; error: string } {
    const post = this.db.posts.find((p) => p.id === postId);
    if (!post) return { ok: false, error: 'Post not found.' };
    post.isPinned = !post.isPinned;
    this.persist();
    return { ok: true, isPinned: Boolean(post.isPinned) };
  }

  public deletePost(postId: string): { ok: true } | { ok: false; error: string } {
    const idx = this.db.posts.findIndex((p) => p.id === postId);
    if (idx < 0) return { ok: false, error: 'Post not found.' };
    this.db.posts.splice(idx, 1);
    this.db.comments = this.db.comments.filter((c) => c.postId !== postId);
    this.db.likes = this.db.likes.filter((l) => l.postId !== postId);
    this.db.pollVotes = this.db.pollVotes.filter((v) => v.postId !== postId);
    this.persist();
    return { ok: true };
  }
}

export const forumStore = new ForumStore();
