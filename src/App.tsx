import { useCallback, useEffect, useState } from 'react';
import {
  Flame,
  Gift,
  Share2,
  ShieldCheck,
  Plus,
  LogOut,
  X,
  ArrowRight,
  Check,
} from 'lucide-react';
import { apiRequest, getOrCreateDeviceId } from './lib/api.ts';
import {
  FORUM_CHANNELS,
  MemberProfile,
  POINT_RULES,
  PostItem,
} from './types.ts';
import { AuthModal } from './components/AuthModal.tsx';
import { ShareSheet } from './components/ShareSheet.tsx';
import { PostCard } from './components/PostCard.tsx';
import { NewPostModal } from './components/NewPostModal.tsx';
import { RewardsView } from './components/RewardsView.tsx';
import { ReferralsView } from './components/ReferralsView.tsx';
import { AdminView } from './components/AdminView.tsx';

type AppTab = 'feed' | 'rewards' | 'referrals' | 'admin';

interface ToastMessage {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'error';
}

const FEED_FILTERS = [
  { id: 'all', label: 'All Posts' },
  { id: 'news', label: 'News' },
  { id: 'community', label: 'Community' },
  { id: 'poll', label: 'Polls' },
  { id: 'feedback', label: 'Feedback' },
  { id: 'following', label: 'Following' },
] as const;

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('feed');
  const [memberToken, setMemberToken] = useState<string | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [member, setMember] = useState<MemberProfile | null>(null);

  const [posts, setPosts] = useState<PostItem[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [channelFilter, setChannelFilter] = useState<string>('all');

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authReason, setAuthReason] = useState('');
  const [sharePost, setSharePost] = useState<PostItem | null>(null);
  const [newPostOpen, setNewPostOpen] = useState(false);
  const [postsVersion, setPostsVersion] = useState(0);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);

  const [referralBanner, setReferralBanner] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((message: string, tone: ToastMessage['tone'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const promptAuth = useCallback((reason: string) => {
    setAuthReason(reason);
    setAuthModalOpen(true);
  }, []);

  const loadPosts = useCallback(async () => {
    setLoadingPosts(true);
    try {
      const params = new URLSearchParams();
      if (categoryFilter !== 'all') params.set('category', categoryFilter);
      if (channelFilter !== 'all') params.set('channelId', channelFilter);
      const query = params.toString();
      const data = await apiRequest<{ posts: PostItem[] }>(
        `/api/posts${query ? `?${query}` : ''}`,
        { token: memberToken },
      );
      setPosts(data.posts);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load forum posts.', 'error');
    } finally {
      setLoadingPosts(false);
    }
  }, [categoryFilter, channelFilter, memberToken, notify]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  // Process incoming tracked referral link (?ref=...&post=...&mode=...) once on load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const refCode = params.get('ref');
    const postId = params.get('post');
    const mode = params.get('mode') === 'public' ? 'public' : 'direct';
    if (!refCode || !postId) return;

    const deviceId = getOrCreateDeviceId();
    // Clean URL params immediately so manual refreshes do not re-trigger tracking
    const cleanUrl = `${window.location.pathname}${window.location.hash}`;
    window.history.replaceState({}, document.title, cleanUrl);

    apiRequest<{
      ok: boolean;
      message: string;
      outcome?: string;
    }>('/api/referrals/click', {
      method: 'POST',
      body: { refCode, postId, mode, deviceId },
    })
      .then((res) => {
        if (res.message) {
          setReferralBanner(res.message);
        }
        loadPosts();
      })
      .catch(() => {
        // Ignore invalid referral query silently
      });
  }, []);

  function handleAuthenticated(token: string, profile: MemberProfile, isNewSignup: boolean) {
    setMemberToken(token);
    setMember(profile);
    if (isNewSignup) {
      notify(
        `Welcome to BOB CEO FORUM! You received +${POINT_RULES.SIGNUP_BONUS} starting points.`,
        'success',
      );
    } else {
      notify(`Signed in as ${profile.handle} · ${profile.pointsBalance} pts`, 'success');
    }
  }

  async function handleLogout() {
    if (memberToken) {
      await apiRequest('/api/auth/logout', { method: 'POST', token: memberToken }).catch(() => {});
    }
    setMemberToken(null);
    setMember(null);
    setAccountSheetOpen(false);
    notify('Signed out. You can still browse the forum as a guest.', 'info');
  }

  async function handleLike(postId: string) {
    if (!memberToken) {
      promptAuth(
        `Sign up to like posts and earn +${POINT_RULES.LIKE_MILESTONE_POINTS} points for every ${POINT_RULES.LIKES_PER_MILESTONE} likes.`,
      );
      return;
    }
    try {
      const res = await apiRequest<{
        liked: boolean;
        likesCount: number;
        pointsAwarded: number;
        milestoneHit: boolean;
        member: MemberProfile;
      }>(`/api/posts/${postId}/like`, { method: 'POST', token: memberToken });

      setMember(res.member);
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? { ...post, likedByMe: res.liked, likesCount: res.likesCount }
            : post,
        ),
      );
      if (res.milestoneHit) {
        notify(
          `+${res.pointsAwarded} pts! You completed ${POINT_RULES.LIKES_PER_MILESTONE} likes.`,
          'success',
        );
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to update like.', 'error');
    }
  }

  async function handleComment(postId: string, body: string): Promise<boolean> {
    if (!memberToken) {
      promptAuth(`Sign up to leave feedback comments and earn +${POINT_RULES.COMMENT_POINTS} point.`);
      return false;
    }
    try {
      const res = await apiRequest<{
        comment: NonNullable<PostItem['comments']>[number];
        pointsAwarded: number;
        member: MemberProfile;
      }>(`/api/posts/${postId}/comments`, {
        method: 'POST',
        token: memberToken,
        body: { body },
      });
      setMember(res.member);
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? {
                ...post,
                commentsCount: post.commentsCount + 1,
                comments: [...(post.comments ?? []), res.comment],
              }
            : post,
        ),
      );
      if (res.pointsAwarded > 0) {
        notify(`+${res.pointsAwarded} pt earned for your feedback comment.`, 'success');
      } else {
        notify('Reply posted to the discussion.', 'info');
      }
      return true;
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not post comment.', 'error');
      return false;
    }
  }

  async function handleVote(postId: string, optionId: string) {
    if (!memberToken) {
      promptAuth('Sign up with your phone number to vote in BOB CEO FORUM polls.');
      return;
    }
    try {
      const res = await apiRequest<{
        pollOptions: NonNullable<PostItem['pollOptions']>;
        votedOptionId: string;
      }>(`/api/posts/${postId}/vote`, {
        method: 'POST',
        token: memberToken,
        body: { optionId },
      });
      setPosts((prev) =>
        prev.map((post) =>
          post.id === postId
            ? { ...post, pollOptions: res.pollOptions, votedOptionId: res.votedOptionId }
            : post,
        ),
      );
      notify('Your poll vote has been recorded.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not submit vote.', 'error');
    }
  }

  async function handleFollowChannel(channelId: string) {
    if (!memberToken) {
      promptAuth('Sign up to follow channels and build your personal feed.');
      return;
    }
    try {
      const res = await apiRequest<{ followed: boolean; member: MemberProfile }>(
        `/api/channels/${channelId}/follow`,
        { method: 'POST', token: memberToken },
      );
      setMember(res.member);
      setPosts((prev) =>
        prev.map((post) =>
          post.channelId === channelId ? { ...post, channelFollowedByMe: res.followed } : post,
        ),
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update follow.', 'error');
    }
  }

  function handleShared(
    updatedMember: MemberProfile,
    postId: string,
    sharesCount: number,
    pointsAwarded: number,
  ) {
    setMember(updatedMember);
    setPosts((prev) =>
      prev.map((post) => (post.id === postId ? { ...post, sharesCount } : post)),
    );
    if (pointsAwarded > 0) {
      notify(`+${pointsAwarded} pts earned for sharing this post.`, 'success');
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface-canvas text-navy-900 pb-20 md:pb-12">
      {/* Top Bar Contract: 3 zones (Brand — 4 single-line links — 1 primary action) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-border-hairline">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setActiveTab('feed')}
            className="font-display text-lg font-extrabold tracking-tight text-navy-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            BOB CEO <span className="text-accent-orange">FORUM</span>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            {(
              [
                { id: 'feed', label: 'Feed' },
                { id: 'rewards', label: 'Rewards' },
                { id: 'referrals', label: 'Referrals' },
                { id: 'admin', label: 'Admin' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === item.id
                    ? 'border-accent-orange text-navy-900 font-semibold'
                    : 'border-transparent hover:text-navy-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            {member ? (
              <button
                type="button"
                onClick={() => setAccountSheetOpen(true)}
                className="min-h-[38px] px-3.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 inline-flex items-center gap-2 cursor-pointer"
              >
                <span className="font-mono tabular-nums text-accent-orange">
                  {member.pointsBalance} pts
                </span>
                <span className="text-white/40">|</span>
                <span>Account</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => promptAuth(`Sign up with your phone number to get +${POINT_RULES.SIGNUP_BONUS} starting points.`)}
                className="min-h-[38px] px-4 rounded-lg bg-accent-orange hover:bg-accent-orange-hover text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Join Forum
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Incoming Share Attribution Banner */}
      {referralBanner && (
        <div className="bg-navy-900 text-white border-b border-navy-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-white/95 leading-snug">
              {referralBanner}{' '}
              {!member && (
                <button
                  type="button"
                  onClick={() => promptAuth(`Join BOB CEO FORUM to earn +${POINT_RULES.SIGNUP_BONUS} starting points.`)}
                  className="font-semibold text-accent-orange hover:underline ml-1 cursor-pointer"
                >
                  Join for +{POINT_RULES.SIGNUP_BONUS} pts
                </button>
              )}
            </p>
            <button
              type="button"
              onClick={() => setReferralBanner(null)}
              aria-label="Dismiss referral notice"
              className="p-1 text-white/70 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'feed' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Sidebar: Channels & Filters (Desktop) */}
            <aside className="hidden lg:block lg:col-span-3 space-y-5 sticky top-24">
              <div className="bg-white rounded-2xl border border-border-hairline p-4 space-y-1">
                <p className="px-2.5 pb-2 text-xs font-semibold text-slate-500">Browse Feed</p>
                {FEED_FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(item.id);
                      setChannelFilter('all');
                    }}
                    className={`w-full min-h-[38px] px-3 rounded-lg text-left text-sm font-medium transition-colors cursor-pointer ${
                      categoryFilter === item.id && channelFilter === 'all'
                        ? 'bg-navy-900 text-white'
                        : 'text-slate-700 hover:bg-navy-50 hover:text-navy-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-border-hairline p-4 space-y-3">
                <p className="px-1 text-xs font-semibold text-slate-500">Channels</p>
                <div className="space-y-2.5">
                  {FORUM_CHANNELS.map((ch) => {
                    const isFollowing = Boolean(member?.followedChannels.includes(ch.id));
                    const isActive = channelFilter === ch.id;
                    return (
                      <div key={ch.id} className="flex items-start justify-between gap-2 px-1">
                        <button
                          type="button"
                          onClick={() => {
                            setChannelFilter(isActive ? 'all' : ch.id);
                            setCategoryFilter('all');
                          }}
                          className={`text-left min-w-0 cursor-pointer ${
                            isActive ? 'text-accent-orange' : 'text-navy-900 hover:text-accent-orange'
                          }`}
                        >
                          <p className="text-sm font-semibold leading-snug">{ch.name}</p>
                          <p className="text-xs text-slate-500 line-clamp-1">{ch.description}</p>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleFollowChannel(ch.id)}
                          aria-label={isFollowing ? `Unfollow ${ch.name}` : `Follow ${ch.name}`}
                          className={`mt-0.5 text-xs font-semibold shrink-0 px-2 py-1 rounded cursor-pointer ${
                            isFollowing
                              ? 'text-accent-orange bg-accent-orange-soft'
                              : 'text-slate-500 hover:text-navy-900'
                          }`}
                        >
                          {isFollowing ? <Check className="w-3.5 h-3.5" /> : 'Follow'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* Center Feed Column */}
            <section className="lg:col-span-6 space-y-5 min-w-0">
              {/* Mobile/Tablet Horizontal Filter Bar */}
              <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1">
                {FEED_FILTERS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setCategoryFilter(item.id);
                      setChannelFilter('all');
                    }}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                      categoryFilter === item.id && channelFilter === 'all'
                        ? 'bg-navy-900 text-white border-navy-900'
                        : 'bg-white text-slate-700 border-border-hairline hover:text-navy-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Compact Feed Header (New Post shown only when Admin is unlocked) */}
              <div className="bg-white rounded-2xl border border-border-hairline p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-navy-900 tracking-tight">
                    Community Feed & Feedback
                  </h1>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Official updates and polls from the admin — like, vote, comment (up to {POINT_RULES.MAX_COMMENT_WORDS} words), and share to earn points.
                  </p>
                </div>
                {adminToken && (
                  <button
                    type="button"
                    onClick={() => setNewPostOpen(true)}
                    className="min-h-[42px] px-4 inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent-orange hover:bg-accent-orange-hover text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>New Post</span>
                  </button>
                )}
              </div>

              {/* Posts List */}
              {loadingPosts ? (
                <div className="space-y-4">
                  {[1, 2].map((key) => (
                    <div
                      key={key}
                      className="bg-white rounded-2xl border border-border-hairline p-6 space-y-3"
                    >
                      <div className="h-4 w-40 bg-navy-50 rounded animate-pulse" />
                      <div className="h-6 w-3/4 bg-navy-50 rounded animate-pulse" />
                      <div className="h-24 w-full bg-navy-50 rounded-lg animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : posts.length === 0 ? (
                <div className="bg-white rounded-2xl border border-border-hairline p-8 text-center space-y-3">
                  <p className="text-base font-bold text-navy-900">
                    {categoryFilter === 'following'
                      ? member
                        ? 'No posts from followed channels yet'
                        : 'Sign in to see your followed channels'
                      : 'No posts match this filter'}
                  </p>
                  <p className="text-sm text-slate-600">
                    {categoryFilter === 'following' && !member
                      ? 'Create an account with your phone number to follow channels and collect points.'
                      : 'Show all posts to continue reading and earning points.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCategoryFilter('all');
                      setChannelFilter('all');
                    }}
                    className="min-h-[40px] px-4 rounded-lg bg-navy-900 text-white text-sm font-semibold cursor-pointer"
                  >
                    View All Posts
                  </button>
                </div>
              ) : (
                <div className="space-y-5">
                  {posts.map((post) => (
                    <PostCard
                      key={post.id}
                      post={post}
                      isSignedIn={Boolean(memberToken)}
                      onLike={handleLike}
                      onComment={handleComment}
                      onVote={handleVote}
                      onShare={(p) => setSharePost(p)}
                      onFollowChannel={handleFollowChannel}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Right Sidebar: Points Wallet & Earning Rules */}
            <aside className="lg:col-span-3 space-y-5 lg:sticky lg:top-24">
              <div className="bg-navy-900 text-white rounded-2xl p-5 space-y-4">
                <div>
                  <p className="text-xs text-white/70 font-medium">
                    {member ? member.handle : 'Guest Reader'}
                  </p>
                  <div className="mt-1 flex items-baseline gap-1.5">
                    <span className="text-3xl font-bold font-mono tabular-nums text-white">
                      {member ? member.pointsBalance : '0'}
                    </span>
                    <span className="text-sm text-accent-orange font-semibold">pts</span>
                  </div>
                </div>

                {member ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-white/80">
                      <span>Like bonus progress</span>
                      <span className="font-mono tabular-nums">
                        {member.likeCycleProgress} / {POINT_RULES.LIKES_PER_MILESTONE}
                      </span>
                    </div>
                    <div className="h-2 bg-navy-950/70 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-accent-orange rounded-full transition-[width] duration-200"
                        style={{
                          width: `${Math.round(
                            (member.likeCycleProgress / POINT_RULES.LIKES_PER_MILESTONE) * 100,
                          )}%`,
                        }}
                      />
                    </div>
                    <p className="text-xs text-white/70">
                      {POINT_RULES.LIKES_PER_MILESTONE - member.likeCycleProgress} more unique likes for{' '}
                      <strong className="text-white">+{POINT_RULES.LIKE_MILESTONE_POINTS} pts</strong>
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-white/80 leading-relaxed">
                    Browse freely as a guest. Sign up with your phone number to start with{' '}
                    <strong className="font-mono text-white">+{POINT_RULES.SIGNUP_BONUS} points</strong>.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => {
                    if (member) {
                      setActiveTab('rewards');
                    } else {
                      promptAuth(`Sign up now to receive +${POINT_RULES.SIGNUP_BONUS} starting points.`);
                    }
                  }}
                  className="w-full min-h-[42px] px-4 rounded-lg bg-accent-orange hover:bg-accent-orange-hover text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>{member ? 'Redeem Rewards' : `Sign Up (+${POINT_RULES.SIGNUP_BONUS} pts)`}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-white rounded-2xl border border-border-hairline p-5 space-y-3">
                <h2 className="text-sm font-bold text-navy-900">How Points Work</h2>
                <ul className="space-y-2.5 text-sm text-slate-700">
                  <li className="flex items-center justify-between gap-2">
                    <span>Sign up bonus</span>
                    <span className="font-mono text-xs font-semibold text-accent-orange tabular-nums">
                      +{POINT_RULES.SIGNUP_BONUS} pts
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Every {POINT_RULES.LIKES_PER_MILESTONE} posts liked</span>
                    <span className="font-mono text-xs font-semibold text-accent-orange tabular-nums">
                      +{POINT_RULES.LIKE_MILESTONE_POINTS} pts
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Comment feedback</span>
                    <span className="font-mono text-xs font-semibold text-accent-orange tabular-nums">
                      +{POINT_RULES.COMMENT_POINTS} pt
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Share a post</span>
                    <span className="font-mono text-xs font-semibold text-accent-orange tabular-nums">
                      +{POINT_RULES.SHARE_POINTS} pts
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Unique friend click</span>
                    <span className="font-mono text-xs font-semibold text-accent-orange tabular-nums">
                      +{POINT_RULES.REFERRAL_CLICK_POINTS} pt
                    </span>
                  </li>
                </ul>
                <p className="text-xs text-slate-500 pt-2 border-t border-border-hairline">
                  Redeem from 40 pts for data bundles or 60 pts for 50 shillings airtime.
                </p>
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'rewards' && (
          <RewardsView
            token={memberToken}
            member={member}
            onRequireAuth={promptAuth}
            onMemberUpdated={setMember}
            onNotify={notify}
          />
        )}

        {activeTab === 'referrals' && (
          <ReferralsView
            token={memberToken}
            onRequireAuth={promptAuth}
            onGoToFeed={() => setActiveTab('feed')}
          />
        )}

        {activeTab === 'admin' && (
          <AdminView
            adminToken={adminToken}
            postsVersion={postsVersion}
            onAdminTokenChange={setAdminToken}
            onPostsMutated={loadPosts}
            onOpenNewPost={() => setNewPostOpen(true)}
            onNotify={notify}
          />
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-border-hairline bg-white mt-8">
        <div className="max-w-7xl mx-auto px-6 py-5 flex items-center justify-between text-xs text-slate-500">
          <span>BOB CEO FORUM · Community News, Polls & Rewards</span>
          <span>Airtime & bundle rewards reviewed through the payout queue</span>
        </div>
      </footer>

      {/* Mobile Bottom Thumb-Zone Navigation (compact height to stay well under 15% cap) */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-border-hairline"
        aria-label="Primary navigation"
      >
        <div className="grid grid-cols-4 h-14">
          {(
            [
              { id: 'feed', label: 'Feed', icon: Flame },
              { id: 'rewards', label: 'Rewards', icon: Gift },
              { id: 'referrals', label: 'Share', icon: Share2 },
              { id: 'admin', label: 'Admin', icon: ShieldCheck },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium cursor-pointer ${
                  active ? 'text-accent-orange' : 'text-slate-500'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Account Drawer Modal */}
      {accountSheetOpen && member && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-navy-950/60 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccountSheetOpen(false);
          }}
        >
          <div className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl border border-border-hairline p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-navy-900">{member.handle}</h2>
                <p className="text-xs text-slate-500 font-mono mt-0.5">{member.maskedPhone}</p>
              </div>
              <button
                type="button"
                onClick={() => setAccountSheetOpen(false)}
                aria-label="Close account sheet"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-navy-50 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="bg-navy-50 rounded-xl border border-border-hairline p-3">
                <p className="text-xs text-slate-500">Balance</p>
                <p className="text-xl font-bold font-mono tabular-nums text-accent-orange mt-0.5">
                  {member.pointsBalance} pts
                </p>
              </div>
              <div className="bg-navy-50 rounded-xl border border-border-hairline p-3">
                <p className="text-xs text-slate-500">Tracking ID</p>
                <p className="text-sm font-bold font-mono text-navy-900 mt-1.5">{member.refCode}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center text-xs text-slate-600">
              <div className="py-2 border-t border-border-hairline">
                <p className="font-mono font-semibold text-navy-900 tabular-nums">{member.totalLikesCount}</p>
                <p>Likes</p>
              </div>
              <div className="py-2 border-t border-border-hairline">
                <p className="font-mono font-semibold text-navy-900 tabular-nums">{member.totalCommentsCount}</p>
                <p>Comments</p>
              </div>
              <div className="py-2 border-t border-border-hairline">
                <p className="font-mono font-semibold text-navy-900 tabular-nums">{member.totalCreditedClicks}</p>
                <p>Friend Clicks</p>
              </div>
            </div>

            <p className="text-xs text-slate-500">
              Optional email recovery will appear here in a future update.
            </p>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[42px] rounded-lg border border-border-hairline hover:bg-navy-50 text-navy-900 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <AuthModal
        open={authModalOpen}
        reasonMessage={authReason}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      <ShareSheet
        post={sharePost}
        token={memberToken}
        onClose={() => setSharePost(null)}
        onRequireAuth={promptAuth}
        onShared={handleShared}
      />

      <NewPostModal
        open={newPostOpen && Boolean(adminToken)}
        token={adminToken}
        onClose={() => setNewPostOpen(false)}
        onCreated={(post) => {
          setPosts((prev) => [post, ...prev]);
          setPostsVersion((v) => v + 1);
          notify('Your official post is live on BOB CEO FORUM.', 'success');
        }}
      />

      {/* Toast Stack */}
      <div className="fixed bottom-16 md:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto px-4 py-3 rounded-xl text-sm font-medium shadow-lg border ${
              toast.tone === 'success'
                ? 'bg-navy-900 text-white border-navy-800'
                : toast.tone === 'error'
                  ? 'bg-red-700 text-white border-red-800'
                  : 'bg-white text-navy-900 border-border-hairline'
            }`}
          >
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}
