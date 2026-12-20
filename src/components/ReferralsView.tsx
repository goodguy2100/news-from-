import { useCallback, useEffect, useState } from 'react';
import { Copy, Check, Users, Megaphone, ShieldAlert, ArrowUpRight } from 'lucide-react';
import { apiRequest, copyToClipboard } from '../lib/api.ts';
import { formatDateTime } from '../lib/format.ts';
import { POINT_RULES, ReferralClickRecord, ShareLinkRecord } from '../types.ts';

interface ReferralsViewProps {
  token: string | null;
  onRequireAuth: (message: string) => void;
  onGoToFeed: () => void;
}

interface ReferralsResponse {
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
}

export function ReferralsView({ token, onRequireAuth, onGoToFeed }: ReferralsViewProps) {
  const [data, setData] = useState<ReferralsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadReferrals = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await apiRequest<ReferralsResponse>('/api/referrals/me', { token });
      setData(res);
    } catch {
      // Handled gracefully with empty state
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      loadReferrals();
    } else {
      setData(null);
    }
  }, [token, loadReferrals]);

  async function handleCopy(url: string, id: string) {
    const ok = await copyToClipboard(url);
    if (ok) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  }

  if (!token) {
    return (
      <div className="bg-white rounded-2xl border border-border-hairline p-8 sm:p-10 text-center max-w-2xl mx-auto space-y-4">
        <h1 className="text-2xl font-bold text-navy-900">Track your shared links & clicks</h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-lg mx-auto">
          Sign up with your phone number to receive a personal referral ID. Every post you share
          carries your ID — whether sent directly to a friend or posted publicly to Facebook or a
          story. Unique clicks from other devices earn +{POINT_RULES.REFERRAL_CLICK_POINTS} point each.
        </p>
        <button
          type="button"
          onClick={() => onRequireAuth('Sign up to get your personal share ID and track clicks.')}
          className="min-h-[44px] px-6 rounded-lg bg-accent-orange hover:bg-accent-orange-hover text-white text-sm font-semibold cursor-pointer"
        >
          Sign Up & Get +{POINT_RULES.SIGNUP_BONUS} Starting Points
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="bg-white rounded-2xl border border-border-hairline p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500 font-medium">Personal Tracking ID</p>
          <h1 className="text-2xl font-bold text-navy-900 mt-0.5 flex items-center gap-3">
            <span className="font-mono tracking-wide">{data?.refCode || '—'}</span>
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-xl">
            Every link you share separates private friend shares from public story/Facebook posts.
            Self-clicks and duplicate clicks from the same device are automatically filtered out.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToFeed}
          className="min-h-[42px] px-4 inline-flex items-center gap-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Pick a Post to Share</span>
          <ArrowUpRight className="w-4 h-4" />
        </button>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-xl border border-border-hairline p-4">
          <p className="text-xs text-slate-500">Referral Points Earned</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-accent-orange">
            +{data?.totals.pointsFromReferrals ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-border-hairline p-4">
          <p className="text-xs text-slate-500">Direct Friend Clicks</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-navy-900">
            {data?.totals.directClicks ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-border-hairline p-4">
          <p className="text-xs text-slate-500">Public Story / Post Clicks</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-navy-900">
            {data?.totals.publicClicks ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-border-hairline p-4">
          <p className="text-xs text-slate-500">Same-Device Filtered</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-600">
            {data?.totals.blockedClicks ?? 0}
          </p>
        </div>
      </div>

      {/* Share Links + Click Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-border-hairline overflow-hidden">
          <div className="px-5 py-4 border-b border-border-hairline">
            <h2 className="text-base font-bold text-navy-900">My Tracked Share Links</h2>
            <p className="text-xs text-slate-500 mt-0.5">Direct 1-to-1 links vs. public story broadcasts.</p>
          </div>
          {loading && !data ? (
            <div className="p-5 space-y-3">
              <div className="h-14 bg-navy-50 rounded-lg animate-pulse" />
              <div className="h-14 bg-navy-50 rounded-lg animate-pulse" />
            </div>
          ) : !data || data.links.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              No tracked links yet. Tap <strong>Share</strong> on any post in the feed to create your first link and earn +{POINT_RULES.SHARE_POINTS} points.
            </div>
          ) : (
            <ul className="divide-y divide-border-hairline">
              {data.links.map((link) => (
                <li key={link.id} className="p-4 sm:px-5 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        {link.mode === 'public' ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-accent-orange">
                            <Megaphone className="w-3.5 h-3.5" />
                            Public Post
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-navy-900">
                            <Users className="w-3.5 h-3.5" />
                            Direct Friend
                          </span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{link.creditedClicks} credited</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{link.blockedClicks} filtered</span>
                      </div>
                      <p className="text-sm font-semibold text-navy-900 mt-0.5 line-clamp-1">
                        {link.postTitle}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(link.shareUrl, link.id)}
                      className="min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-border-hairline text-xs font-semibold text-navy-900 hover:bg-navy-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedId === link.id ? (
                        <Check className="w-3.5 h-3.5 text-accent-orange" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === link.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white rounded-2xl border border-border-hairline overflow-hidden">
          <div className="px-5 py-4 border-b border-border-hairline">
            <h2 className="text-base font-bold text-navy-900">Device Click Audit</h2>
            <p className="text-xs text-slate-500 mt-0.5">Shows credited visits and same-device protections.</p>
          </div>
          {!data || data.clicks.length === 0 ? (
            <div className="p-6 text-sm text-slate-500">
              When someone opens one of your tracked links, the visit appears here with its device deduplication status.
            </div>
          ) : (
            <ul className="divide-y divide-border-hairline max-h-[420px] overflow-y-auto">
              {data.clicks.map((click) => (
                <li key={click.id} className="px-5 py-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-navy-900 line-clamp-1">{click.postTitle}</p>
                    <p className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      {click.mode === 'public' ? 'Public' : 'Direct'} · Device {click.deviceHashShort} ·{' '}
                      {formatDateTime(click.createdAt)}
                    </p>
                  </div>
                  {click.outcome === 'credited' ? (
                    <span className="text-xs font-mono font-semibold text-accent-orange whitespace-nowrap shrink-0">
                      +{click.pointsAwarded} pt Credited
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap shrink-0">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      {click.outcome === 'self_blocked' ? 'Own device' : 'Duplicate'}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
