import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Gift, Smartphone, ArrowUpRight, CheckCircle2, Clock, RotateCcw } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatDateTime } from '../lib/format.ts';
import {
  LedgerEntry,
  MemberProfile,
  POINT_RULES,
  REWARD_TIERS,
  RewardClaim,
  RewardTier,
} from '../types.ts';

interface RewardsViewProps {
  token: string | null;
  member: MemberProfile | null;
  onRequireAuth: (message: string) => void;
  onMemberUpdated: (member: MemberProfile) => void;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

function claimStatusDisplay(status: RewardClaim['status']) {
  if (status === 'sent') {
    return { label: 'Sent', className: 'text-emerald-700 bg-emerald-50 border-emerald-200', icon: CheckCircle2 };
  }
  if (status === 'declined') {
    return { label: 'Declined · Refunded', className: 'text-red-700 bg-red-50 border-red-200', icon: RotateCcw };
  }
  return { label: 'Pending Review', className: 'text-accent-orange bg-accent-orange-soft border-accent-orange/30', icon: Clock };
}

export function RewardsView({
  token,
  member,
  onRequireAuth,
  onMemberUpdated,
  onNotify,
}: RewardsViewProps) {
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [claims, setClaims] = useState<RewardClaim[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedTier, setSelectedTier] = useState<RewardTier | null>(null);
  const [targetPhone, setTargetPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const loadRewards = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await apiRequest<{
        member: MemberProfile;
        ledger: LedgerEntry[];
        claims: RewardClaim[];
      }>('/api/rewards/me', { token });
      onMemberUpdated(data.member);
      setLedger(data.ledger);
      setClaims(data.claims);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load rewards.', 'error');
    } finally {
      setLoading(false);
    }
  }, [token, onMemberUpdated, onNotify]);

  useEffect(() => {
    if (token) {
      loadRewards();
    } else {
      setLedger([]);
      setClaims([]);
    }
  }, [token, loadRewards]);

  function openRedeem(tier: RewardTier) {
    if (!token || !member) {
      onRequireAuth(`Sign up with your phone number to collect points and claim ${tier.title}.`);
      return;
    }
    setSelectedTier(tier);
    setTargetPhone(member.phone);
    setFormError('');
  }

  async function handleConfirmRedeem(event: FormEvent) {
    event.preventDefault();
    if (!token || !selectedTier) return;
    setFormError('');
    setSubmitting(true);
    try {
      const data = await apiRequest<{ claim: RewardClaim; member: MemberProfile }>(
        '/api/rewards/redeem',
        {
          method: 'POST',
          token,
          body: {
            rewardId: selectedTier.id,
            targetPhone,
          },
        },
      );
      onMemberUpdated(data.member);
      setClaims((prev) => [data.claim, ...prev]);
      setSelectedTier(null);
      onNotify(`${selectedTier.title} claim submitted for admin review.`, 'success');
      loadRewards();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not redeem reward.');
    } finally {
      setSubmitting(false);
    }
  }

  const balance = member?.pointsBalance ?? 0;

  return (
    <div className="space-y-8">
      {/* Header Summary */}
      <section className="bg-navy-900 text-white rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="space-y-2 max-w-xl">
          <p className="text-xs font-medium text-white/70">BOB CEO FORUM Rewards</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Turn your points into airtime and data bundles
          </h1>
          <p className="text-sm text-white/80 leading-relaxed">
            Every claim enters the pending payout queue where our team reviews and dispatches your
            credit or bundle. Once redeemed, you can keep liking, commenting, and sharing to earn
            points back anytime.
          </p>
        </div>

        <div className="bg-navy-950/60 border border-white/15 rounded-xl px-6 py-4 shrink-0 min-w-[210px]">
          <p className="text-xs text-white/70">Available Balance</p>
          <p className="mt-1 text-3xl font-bold font-mono tabular-nums text-white">
            {token ? balance : '—'}{' '}
            <span className="text-sm font-sans font-medium text-accent-orange">pts</span>
          </p>
          {token && member ? (
            <p className="mt-1.5 text-xs text-white/70 tabular-nums">
              {member.likeCycleProgress} / {POINT_RULES.LIKES_PER_MILESTONE} likes to next +{POINT_RULES.LIKE_MILESTONE_POINTS} pts
            </p>
          ) : (
            <button
              type="button"
              onClick={() => onRequireAuth(`Sign up now to receive +${POINT_RULES.SIGNUP_BONUS} starting points.`)}
              className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-accent-orange hover:underline cursor-pointer"
            >
              <span>Sign up for +{POINT_RULES.SIGNUP_BONUS} pts</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* Reward Tiers Grid */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-navy-900">Available Rewards</h2>
            <p className="text-sm text-slate-600">Select airtime or data bundles when you reach the threshold.</p>
          </div>
          <p className="text-xs text-slate-500 tabular-nums">
            100 pts = 50 shillings airtime · Bundles start at 40 pts
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {REWARD_TIERS.map((tier) => {
            const canAfford = token ? balance >= tier.pointsCost : false;
            const progress = token ? Math.min(100, Math.round((balance / tier.pointsCost) * 100)) : 0;
            const needed = Math.max(0, tier.pointsCost - balance);

            return (
              <div
                key={tier.id}
                className="bg-white rounded-2xl border border-border-hairline p-5 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5 font-medium text-navy-800">
                      {tier.category === 'airtime' ? (
                        <Smartphone className="w-3.5 h-3.5 text-accent-orange" />
                      ) : (
                        <Gift className="w-3.5 h-3.5 text-accent-orange" />
                      )}
                      {tier.category === 'airtime' ? 'Mobile Airtime' : 'Data Bundle'}
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-navy-900">
                      {tier.pointsCost} pts
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-navy-900">{tier.title}</h3>
                  <p className="text-sm text-slate-600">{tier.subtitle}</p>
                </div>

                <div className="space-y-3">
                  {token && (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full bg-navy-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            canAfford ? 'bg-accent-orange' : 'bg-navy-800'
                          }`}
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {canAfford ? 'Ready to redeem' : `${needed} more points needed`}
                      </p>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={token ? !canAfford : false}
                    onClick={() => openRedeem(tier)}
                    className={`w-full min-h-[42px] rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                      !token
                        ? 'bg-navy-900 hover:bg-navy-800 text-white cursor-pointer'
                        : canAfford
                          ? 'bg-accent-orange hover:bg-accent-orange-hover text-white cursor-pointer'
                          : 'bg-navy-50 text-slate-400 border border-border-hairline cursor-not-allowed'
                    }`}
                  >
                    {!token ? 'Sign In to Redeem' : canAfford ? `Claim ${tier.valueLabel}` : `Need ${needed} pts`}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Confirm Redemption Form Modal */}
      {selectedTier && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-navy-950/60 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedTier(null);
          }}
        >
          <form
            onSubmit={handleConfirmRedeem}
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-border-hairline p-6 space-y-4 shadow-xl"
          >
            <div>
              <h3 className="text-lg font-bold text-navy-900">Confirm {selectedTier.title}</h3>
              <p className="text-sm text-slate-600 mt-1">
                This deducts{' '}
                <strong className="font-mono tabular-nums text-navy-900">
                  {selectedTier.pointsCost} pts
                </strong>{' '}
                and queues your reward for admin payout review.
              </p>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="redeem-phone" className="block text-sm font-medium text-navy-900">
                Phone number to receive credit or bundle
              </label>
              <input
                id="redeem-phone"
                type="tel"
                required
                value={targetPhone}
                onChange={(e) => setTargetPhone(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-border-hairline font-mono text-sm text-navy-900 focus:border-accent-orange focus:outline-none"
              />
            </div>

            {formError && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedTier(null)}
                className="min-h-[42px] px-4 rounded-lg border border-border-hairline text-slate-700 hover:bg-navy-50 text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[42px] px-5 rounded-lg bg-accent-orange hover:bg-accent-orange-hover disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {submitting ? 'Submitting...' : 'Submit Claim'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Member Claims & Ledger */}
      {token && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white rounded-2xl border border-border-hairline overflow-hidden">
            <div className="px-5 py-4 border-b border-border-hairline">
              <h2 className="text-base font-bold text-navy-900">My Redemption Claims</h2>
              <p className="text-xs text-slate-500 mt-0.5">Live status from the payout review queue.</p>
            </div>
            {loading && claims.length === 0 ? (
              <div className="p-5 space-y-3">
                <div className="h-12 bg-navy-50 rounded-lg animate-pulse" />
                <div className="h-12 bg-navy-50 rounded-lg animate-pulse" />
              </div>
            ) : claims.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                No reward claims yet. Keep earning points to redeem your first bundle or airtime.
              </div>
            ) : (
              <ul className="divide-y divide-border-hairline">
                {claims.map((claim) => {
                  const statusInfo = claimStatusDisplay(claim.status);
                  const StatusIcon = statusInfo.icon;
                  return (
                    <li key={claim.id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-navy-900">{claim.rewardTitle}</p>
                        <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                          {claim.targetPhone} · -{claim.pointsCost} pts · {formatDateTime(claim.createdAt)}
                        </p>
                        {claim.adminNote && (
                          <p className="text-xs text-slate-600 mt-1">Note: {claim.adminNote}</p>
                        )}
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium whitespace-nowrap shrink-0 ${statusInfo.className}`}
                      >
                        <StatusIcon className="w-3.5 h-3.5" />
                        <span>{statusInfo.label}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-border-hairline overflow-hidden">
            <div className="px-5 py-4 border-b border-border-hairline">
              <h2 className="text-base font-bold text-navy-900">Points Activity Ledger</h2>
              <p className="text-xs text-slate-500 mt-0.5">Every earned point, redemption, and refund.</p>
            </div>
            {ledger.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                Your point history will appear here as you participate.
              </div>
            ) : (
              <ul className="divide-y divide-border-hairline max-h-[420px] overflow-y-auto">
                {ledger.map((entry) => (
                  <li key={entry.id} className="px-5 py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-navy-900">{entry.label}</p>
                      <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                        {formatDateTime(entry.createdAt)} · Balance {entry.balanceAfter} pts
                      </p>
                    </div>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums whitespace-nowrap shrink-0 ${
                        entry.pointsDelta >= 0 ? 'text-accent-orange' : 'text-navy-900'
                      }`}
                    >
                      {entry.pointsDelta >= 0 ? `+${entry.pointsDelta}` : entry.pointsDelta}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
