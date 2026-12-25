export type PostCategory = 'news' | 'community' | 'poll' | 'feedback';

export type ShareMode = 'direct' | 'public';

export type ClaimStatus = 'pending' | 'sent' | 'declined';

export type ClickOutcome = 'credited' | 'self_blocked' | 'duplicate_blocked' | 'limit_reached';

export type LedgerReason =
  | 'signup'
  | 'likes_milestone'
  | 'comment'
  | 'share'
  | 'referral_click'
  | 'redemption'
  | 'refund'
  | 'reset';

export interface ForumChannel {
  id: string;
  name: string;
  description: string;
}

export interface RewardTier {
  id: string;
  title: string;
  subtitle: string;
  pointsCost: number;
  valueLabel: string;
  category: 'airtime' | 'bundle';
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface CommentItem {
  id: string;
  postId: string;
  authorId: string;
  authorLabel: string;
  body: string;
  awardedPoint: boolean;
  createdAt: string;
}

export interface PostItem {
  id: string;
  category: PostCategory;
  channelId: string;
  channelName: string;
  authorId: string;
  authorLabel: string;
  isOfficial?: boolean;
  isPinned?: boolean;
  title: string;
  body: string;
  imageUrl?: string;
  imageAlt?: string;
  pollOptions?: PollOption[];
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  referralClicksCount: number;
  createdAt: string;
  // Per-viewer hydrated flags
  likedByMe?: boolean;
  votedOptionId?: string | null;
  channelFollowedByMe?: boolean;
  comments?: CommentItem[];
}

export interface MemberProfile {
  id: string;
  phone: string;
  maskedPhone: string;
  handle: string;
  refCode: string;
  pointsBalance: number;
  lifetimePointsEarned: number;
  likeCycleProgress: number; // 0..4 toward next +3 pts
  totalLikesCount: number;
  totalCommentsCount: number;
  totalSharesCount: number;
  totalCreditedClicks: number;
  followedChannels: string[];
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  memberId: string;
  reason: LedgerReason;
  pointsDelta: number;
  balanceAfter: number;
  label: string;
  postId?: string;
  createdAt: string;
}

export interface ShareLinkRecord {
  id: string;
  memberId: string;
  refCode: string;
  postId: string;
  postTitle: string;
  mode: ShareMode;
  channelHint: string;
  shareUrl: string;
  message: string;
  awardedPoints: number;
  totalClicks: number;
  creditedClicks: number;
  blockedClicks: number;
  createdAt: string;
}

export interface ReferralClickRecord {
  id: string;
  shareLinkId?: string;
  ownerMemberId: string;
  refCode: string;
  postId: string;
  postTitle: string;
  mode: ShareMode;
  outcome: ClickOutcome;
  deviceHashShort: string;
  pointsAwarded: number;
  createdAt: string;
}

export interface RewardClaim {
  id: string;
  memberId: string;
  memberHandle: string;
  memberPhone: string;
  rewardId: string;
  rewardTitle: string;
  valueLabel: string;
  pointsCost: number;
  targetPhone: string;
  status: ClaimStatus;
  adminNote: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface AdminClaimSummary extends RewardClaim {
  breakdown: {
    signup: number;
    likes_milestone: number;
    comment: number;
    share: number;
    referral_click: number;
    refund: number;
    memberBalanceNow: number;
    blockedClicksForMember: number;
  };
}

export interface AdminOverviewResponse {
  stats: {
    pendingClaims: number;
    pointsPending: number;
    totalSentClaims: number;
    totalSentPoints: number;
    totalMembers: number;
    totalPosts: number;
    creditedReferralClicks: number;
    blockedDuplicateClicks: number;
  };
  claims: AdminClaimSummary[];
  recentClicks: ReferralClickRecord[];
  posts: Array<{
    id: string;
    title: string;
    category: PostCategory;
    authorLabel: string;
    isPinned: boolean;
    likesCount: number;
    commentsCount: number;
    sharesCount: number;
    createdAt: string;
  }>;
}

// Edit this list if Bob's area changes.
export const WARDS = [
  'Railways', 'Migosi', 'Shaurimoyo Kaloleni', 'Market Milimani', 'Kondele', 'Nyalenda B', 'Other area',
];
export const PROBLEMS = [
  'Water', 'Roads', 'Street lights', 'Drainage', 'Rubbish', 'Jobs', 'Schools', 'Health', 'Security', 'Market', 'Other',
];
export const NEED_STATUSES = ['Nothing', 'Promised, not done', 'Partly done', 'Done, but not working well'];

export interface NeedAnswer {
  id: string;
  ward: string;
  problem: string;
  details: string;
  status: string;
  promised: string;
  createdAt: string;
}

export interface NeedSummary {
  ward: string;
  problem: string;
  people: number;
  notDone: number;
  latest: string;
  latestAt: string;
}

export interface AdminMember {
  id: string;
  name: string;
  phone: string;
  ward: string;
  points: number;
  resetAllowed: boolean;
  createdAt: string;
}

export const POINT_RULES = {
  SIGNUP_BONUS: 3,
  LIKES_PER_MILESTONE: 5,
  LIKE_MILESTONE_POINTS: 3,
  COMMENT_POINTS: 1,
  MAX_COMMENT_WORDS: 100,
  SHARE_POINTS: 2,
  REFERRAL_CLICK_POINTS: 1,
  MAX_CLICK_POINTS_PER_DAY: 5,
} as const;

export const FORUM_CHANNELS: ForumChannel[] = [
  {
    id: 'general',
    name: 'Announcements',
    description: 'Official BOB CEO FORUM news, releases, and reward updates.',
  },
  {
    id: 'business',
    name: 'Business & Hustle',
    description: 'Practical money tips, SME stories, and market discussions.',
  },
  {
    id: 'tech-mobile',
    name: 'Mobile & Data',
    description: 'Bundles, carrier news, smart tools, and digital tips.',
  },
  {
    id: 'feedback',
    name: 'Member Feedback',
    description: 'Ideas, feature requests, and questions for the team.',
  },
];

export const REWARD_TIERS: RewardTier[] = [
  {
    id: 'bundle-250mb',
    title: '250 MB Daily Bundle',
    subtitle: 'Instant browse & social data pack',
    pointsCost: 40,
    valueLabel: '250 MB',
    category: 'bundle',
  },
  {
    id: 'bundle-500mb-social',
    title: '500 MB Social Bundle',
    subtitle: 'WhatsApp, Facebook & community chats',
    pointsCost: 60,
    valueLabel: '500 MB',
    category: 'bundle',
  },
  {
    id: 'airtime-50',
    title: '50 Shillings Airtime',
    subtitle: 'Direct mobile credit sent to your line',
    pointsCost: 100,
    valueLabel: 'KSh 50',
    category: 'airtime',
  },
  {
    id: 'bundle-1gb-weekly',
    title: '1 GB Weekly Bundle',
    subtitle: '7-day data pack for active members',
    pointsCost: 200,
    valueLabel: '1 GB',
    category: 'bundle',
  },
  {
    id: 'airtime-100',
    title: '100 Shillings Airtime',
    subtitle: 'High-value credit for top contributors',
    pointsCost: 200,
    valueLabel: 'KSh 100',
    category: 'airtime',
  },
];
