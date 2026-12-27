import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Lock, CheckCircle2, RotateCcw, Pin, Trash2, LogOut, Shield, Plus } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { categoryLabel, formatDateTime } from '../lib/format.ts';
import { AdminPeople } from './AdminPeople.tsx';
import { SiteContentEditor } from './SiteContentEditor.tsx';
import { AdminClaimSummary, AdminOverviewResponse, ClaimStatus } from '../types.ts';

interface AdminViewProps {
  adminToken: string | null;
  postsVersion: number;
  onAdminTokenChange: (token: string | null) => void;
  onPostsMutated: () => void;
  onOpenNewPost: () => void;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

export function AdminView({
  adminToken,
  postsVersion,
  onAdminTokenChange,
  onPostsMutated,
  onOpenNewPost,
  onNotify,
}: AdminViewProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);
  const [envManaged, setEnvManaged] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [filter, setFilter] = useState<'all' | ClaimStatus>('pending');
  const [activeClaimId, setActiveClaimId] = useState<string | null>(null);
  const [resolutionNote, setResolutionNote] = useState('');
  const [resolving, setResolving] = useState(false);
  const [section, setSection] = useState<'needs' | 'members' | 'payouts' | 'posts' | 'clicks' | 'content'>('needs');

  const checkStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const status = await apiRequest<{
        setupRequired: boolean;
        authenticated: boolean;
        envManaged: boolean;
      }>('/api/admin/status', { token: adminToken });
      setSetupRequired(status.setupRequired);
      setEnvManaged(status.envManaged);
      if (!status.authenticated && adminToken) {
        onAdminTokenChange(null);
      }
    } catch {
      setSetupRequired(false);
    } finally {
      setStatusLoading(false);
    }
  }, [adminToken, onAdminTokenChange]);

  const loadOverview = useCallback(async () => {
    if (!adminToken) return;
    try {
      const data = await apiRequest<AdminOverviewResponse>('/api/admin/overview', {
        token: adminToken,
      });
      setOverview(data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load admin review queue.', 'error');
    }
  }, [adminToken, onNotify]);

  useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  useEffect(() => {
    if (adminToken) {
      loadOverview();
    } else {
      setOverview(null);
    }
  }, [adminToken, postsVersion, loadOverview]);

  async function handleAdminAuth(event: FormEvent) {
    event.preventDefault();
    setAuthError('');
    setAuthSubmitting(true);
    try {
      const endpoint = setupRequired ? '/api/admin/setup' : '/api/admin/login';
      const data = await apiRequest<{ token: string }>(endpoint, {
        method: 'POST',
        body: { password },
      });
      onAdminTokenChange(data.token);
      setSetupRequired(false);
      setPassword('');
      onNotify(
        setupRequired ? 'Admin password created and review queue unlocked.' : 'Admin review queue unlocked.',
        'success',
      );
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to unlock admin queue.');
    } finally {
      setAuthSubmitting(false);
    }
  }

  async function handleLogout() {
    if (adminToken) {
      await apiRequest('/api/admin/logout', { method: 'POST', token: adminToken }).catch(() => {});
    }
    onAdminTokenChange(null);
    setOverview(null);
  }

  async function handleResolveClaim(claim: AdminClaimSummary, decision: 'sent' | 'declined') {
    if (!adminToken) return;
    setResolving(true);
    try {
      await apiRequest(`/api/admin/claims/${claim.id}/resolve`, {
        method: 'POST',
        token: adminToken,
        body: { status: decision, note: resolutionNote },
      });
      setActiveClaimId(null);
      setResolutionNote('');
      onNotify(
        decision === 'sent'
          ? `Marked ${claim.rewardTitle} as sent.`
          : `Declined claim and refunded ${claim.pointsCost} pts to ${claim.memberHandle}.`,
        'success',
      );
      loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update claim.', 'error');
    } finally {
      setResolving(false);
    }
  }

  async function handleTogglePin(postId: string) {
    if (!adminToken) return;
    try {
      await apiRequest(`/api/admin/posts/${postId}/pin`, { method: 'POST', token: adminToken });
      loadOverview();
      onPostsMutated();
      onNotify('Post pin status updated.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not update post.', 'error');
    }
  }

  async function handleDeletePost(postId: string) {
    if (!adminToken) return;
    try {
      await apiRequest(`/api/admin/posts/${postId}`, { method: 'DELETE', token: adminToken });
      loadOverview();
      onPostsMutated();
      onNotify('Post removed from the forum.', 'info');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not remove post.', 'error');
    }
  }

  if (statusLoading) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-border-hairline p-8">
        <div className="h-6 w-40 bg-navy-50 rounded animate-pulse" />
        <div className="h-12 w-full bg-navy-50 rounded-lg animate-pulse mt-4" />
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="max-w-md mx-auto bg-white rounded-2xl border border-border-hairline overflow-hidden shadow-sm">
        <div className="bg-navy-900 px-6 py-5 text-white">
          <div className="flex items-center gap-2.5">
            {setupRequired ? (
              <Shield className="w-5 h-5 text-accent-orange" />
            ) : (
              <Lock className="w-5 h-5 text-accent-orange" />
            )}
            <h1 className="text-lg font-bold text-white">
              {setupRequired ? 'Set Up Admin Review Password' : 'Admin Review Queue'}
            </h1>
          </div>
          <p className="text-sm text-white/80 mt-1.5 leading-relaxed">
            {setupRequired
              ? 'First-run setup: create a private admin password to protect the payout approval queue. This form locks itself once saved.'
              : envManaged
                ? 'Enter the configured server admin passcode to review pending airtime and bundle claims.'
                : 'Sign in with your admin password to approve payouts, issue refunds, and moderate posts.'}
          </p>
        </div>

        <form onSubmit={handleAdminAuth} className="p-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-password" className="block text-sm font-medium text-navy-900">
              {setupRequired ? 'Create admin password (min 6 characters)' : 'Admin password'}
            </label>
            <input
              id="admin-password"
              type="password"
              required
              minLength={setupRequired ? 6 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={setupRequired ? 'Choose a strong password' : 'Enter admin password'}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-border-hairline text-sm text-navy-900 focus:border-accent-orange focus:outline-none"
            />
          </div>

          {authError && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {authError}
            </p>
          )}

          <button
            type="submit"
            disabled={authSubmitting}
            className="w-full min-h-[44px] rounded-lg bg-accent-orange hover:bg-accent-orange-hover disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            {authSubmitting
              ? 'Please wait...'
              : setupRequired
                ? 'Save Password & Open Queue'
                : 'Unlock Admin Queue'}
          </button>
        </form>
      </div>
    );
  }

  const filteredClaims = (overview?.claims ?? []).filter((c) =>
    filter === 'all' ? true : c.status === filter,
  );

  return (
    <div className="space-y-6">
      {/* Admin Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-navy-900 text-white rounded-2xl p-6">
        <div>
          <p className="text-xs text-white/70 font-medium">BOB CEO FORUM Operations</p>
          <h1 className="text-2xl font-bold text-white mt-0.5">Payout Review & Moderation</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenNewPost}
            className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-lg bg-accent-orange hover:bg-accent-orange-hover text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Official Post</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[40px] px-4 inline-flex items-center gap-2 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Lock Queue</span>
          </button>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl border border-border-hairline p-4">
          <p className="text-xs text-slate-500">Pending Claims</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-accent-orange">
            {overview?.stats.pendingClaims ?? 0}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {overview?.stats.pointsPending ?? 0} pts queued
          </p>
        </div>
        <div className="bg-white rounded-xl border border-border-hairline p-4">
          <p className="text-xs text-slate-500">Total Sent</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-navy-900">
            {overview?.stats.totalSentClaims ?? 0}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {overview?.stats.totalSentPoints ?? 0} pts paid
          </p>
        </div>
        <div className="bg-white rounded-xl border border-border-hairline p-4">
          <p className="text-xs text-slate-500">Registered Members</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-navy-900">
            {overview?.stats.totalMembers ?? 0}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {overview?.stats.totalPosts ?? 0} active posts
          </p>
        </div>
        <div className="bg-white rounded-xl border border-border-hairline p-4">
          <p className="text-xs text-slate-500">Blocked Duplicate Clicks</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-700">
            {overview?.stats.blockedDuplicateClicks ?? 0}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums mt-0.5">
            {overview?.stats.creditedReferralClicks ?? 0} credited
          </p>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-border-hairline rounded-xl w-fit">
        {(['needs', 'members', 'payouts', 'posts', 'clicks', 'content'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setSection(tab)}
            className={`min-h-[38px] px-4 rounded-lg text-sm font-semibold whitespace-nowrap cursor-pointer ${
              section === tab ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-navy-900'
            }`}
          >
            {tab === 'needs' ? 'Ward Needs' : tab === 'members' ? 'Members' : tab === 'payouts' ? 'Payout Queue' : tab === 'posts' ? 'Manage Posts' : tab === 'clicks' ? 'Click Audit' : 'Page Text'}
          </button>
        ))}
      </div>

      {(section === 'needs' || section === 'members') && (
        <AdminPeople section={section} adminToken={adminToken} onNotify={onNotify} />
      )}

      {/* Payout Queue */}
      {section === 'payouts' && (
        <section className="bg-white rounded-2xl border border-border-hairline overflow-hidden">
          <div className="px-5 py-4 border-b border-border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-navy-900">Airtime & Bundle Requests</h2>
              <p className="text-xs text-slate-500 mt-0.5">Review earned-point breakdown before sending payout.</p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-navy-50 rounded-lg border border-border-hairline">
              {(['pending', 'sent', 'declined', 'all'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setFilter(status)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold capitalize whitespace-nowrap cursor-pointer ${
                    filter === status ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-600 hover:text-navy-900'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {filteredClaims.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No {filter === 'all' ? '' : filter} payout claims right now.
            </div>
          ) : (
            <div className="divide-y divide-border-hairline">
              {filteredClaims.map((claim) => {
                const isExpanded = activeClaimId === claim.id;
                return (
                  <div key={claim.id} className="p-5 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-semibold text-navy-900">{claim.memberHandle}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{claim.targetPhone}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{formatDateTime(claim.createdAt)}</span>
                        </div>
                        <p className="text-base font-bold text-navy-900">
                          {claim.rewardTitle}{' '}
                          <span className="font-mono text-sm font-semibold text-accent-orange tabular-nums">
                            ({claim.pointsCost} pts)
                          </span>
                        </p>
                        <p className="text-xs text-slate-600 font-mono tabular-nums">
                          Earned breakdown: Signup +{claim.breakdown.signup} · Likes +{claim.breakdown.likes_milestone} · Comments +{claim.breakdown.comment} · Shares +{claim.breakdown.share} · Clicks +{claim.breakdown.referral_click} · Blocked {claim.breakdown.blockedClicksForMember}
                        </p>
                        {claim.adminNote && (
                          <p className="text-xs text-slate-600">Resolution note: {claim.adminNote}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {claim.status === 'pending' ? (
                          <button
                            type="button"
                            onClick={() => {
                              setActiveClaimId(isExpanded ? null : claim.id);
                              setResolutionNote('');
                            }}
                            className="min-h-[40px] px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                          >
                            {isExpanded ? 'Close Review' : 'Review & Decide'}
                          </button>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md border text-xs font-semibold ${
                              claim.status === 'sent'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-red-50 border-red-200 text-red-700'
                            }`}
                          >
                            {claim.status === 'sent' ? (
                              <>
                                <CheckCircle2 className="w-3.5 h-3.5" /> Sent
                              </>
                            ) : (
                              <>
                                <RotateCcw className="w-3.5 h-3.5" /> Declined · Refunded
                              </>
                            )}
                          </span>
                        )}
                      </div>
                    </div>

                    {isExpanded && claim.status === 'pending' && (
                      <div className="bg-navy-50 rounded-xl border border-border-hairline p-4 space-y-3">
                        <div className="space-y-1">
                          <label htmlFor={`note-${claim.id}`} className="block text-xs font-semibold text-navy-900">
                            Optional reference or reason (e.g. M-Pesa ref code or refund reason)
                          </label>
                          <input
                            id={`note-${claim.id}`}
                            type="text"
                            maxLength={240}
                            value={resolutionNote}
                            onChange={(e) => setResolutionNote(e.target.value)}
                            placeholder="e.g. Sent KSh 50 airtime ref #SJK82..."
                            className="w-full min-h-[40px] px-3 rounded-lg border border-border-hairline bg-white text-sm text-navy-900"
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={resolving}
                            onClick={() => handleResolveClaim(claim, 'sent')}
                            className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-lg bg-accent-orange hover:bg-accent-orange-hover disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Mark as Sent</span>
                          </button>
                          <button
                            type="button"
                            disabled={resolving}
                            onClick={() => handleResolveClaim(claim, 'declined')}
                            className="min-h-[40px] px-4 inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white hover:bg-red-50 disabled:opacity-60 text-red-700 text-xs font-semibold cursor-pointer"
                          >
                            <RotateCcw className="w-4 h-4" />
                            <span>Decline & Refund {claim.pointsCost} pts</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Post Moderation */}
      {section === 'posts' && (
        <section className="bg-white rounded-2xl border border-border-hairline overflow-hidden">
          <div className="px-5 py-4 border-b border-border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-navy-900">Forum Posts Moderation</h2>
              <p className="text-xs text-slate-500 mt-0.5">Only the administrator can publish new posts or polls.</p>
            </div>
            <button
              type="button"
              onClick={onOpenNewPost}
              className="min-h-[38px] px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-accent-orange hover:bg-accent-orange-hover text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Publish Post / Poll</span>
            </button>
          </div>
          <div className="divide-y divide-border-hairline">
            {(overview?.posts ?? []).map((p) => (
              <div key={p.id} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    {p.isPinned && <span className="font-semibold text-accent-orange">Pinned</span>}
                    <span>{categoryLabel(p.category)}</span>
                    <span aria-hidden="true">·</span>
                    <span>{p.authorLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {p.likesCount} likes · {p.commentsCount} cmts · {p.sharesCount} shares
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-navy-900 mt-0.5 line-clamp-1">{p.title}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTogglePin(p.id)}
                    className="min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-border-hairline text-xs font-medium text-navy-900 hover:bg-navy-50 cursor-pointer"
                  >
                    <Pin className="w-3.5 h-3.5" />
                    <span>{p.isPinned ? 'Unpin' : 'Pin'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePost(p.id)}
                    className="min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Recent Click Audit */}
      {section === 'content' && <SiteContentEditor adminToken={adminToken} onNotify={onNotify} />}

      {section === 'clicks' && (
        <section className="bg-white rounded-2xl border border-border-hairline overflow-hidden">
          <div className="px-5 py-4 border-b border-border-hairline">
            <h2 className="text-base font-bold text-navy-900">Recent Referral Click Log</h2>
            <p className="text-xs text-slate-500 mt-0.5">Monitors unique visits versus same-device duplicates.</p>
          </div>
          {!overview || overview.recentClicks.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No referral link clicks logged yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-navy-50 text-xs text-slate-600 border-b border-border-hairline">
                  <tr>
                    <th className="px-5 py-2.5 font-semibold">Ref Code</th>
                    <th className="px-5 py-2.5 font-semibold">Post</th>
                    <th className="px-5 py-2.5 font-semibold">Mode</th>
                    <th className="px-5 py-2.5 font-semibold">Device</th>
                    <th className="px-5 py-2.5 font-semibold">Outcome</th>
                    <th className="px-5 py-2.5 font-semibold text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline">
                  {overview.recentClicks.map((click) => (
                    <tr key={click.id}>
                      <td className="px-5 py-3 font-mono text-xs text-navy-900">{click.refCode}</td>
                      <td className="px-5 py-3 text-xs text-slate-700 max-w-[260px] truncate">{click.postTitle}</td>
                      <td className="px-5 py-3 text-xs text-slate-600 capitalize">{click.mode}</td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-500">{click.deviceHashShort}</td>
                      <td className="px-5 py-3 text-xs font-medium whitespace-nowrap">
                        {click.outcome === 'credited' ? (
                          <span className="text-accent-orange">Credited (+1 pt)</span>
                        ) : click.outcome === 'self_blocked' ? (
                          <span className="text-slate-500">Self-click blocked</span>
                        ) : click.outcome === 'limit_reached' ? (
                          <span className="text-slate-500">Daily limit reached</span>
                        ) : (
                          <span className="text-slate-500">Duplicate blocked</span>
                        )}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-500 text-right tabular-nums whitespace-nowrap">
                        {formatDateTime(click.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
