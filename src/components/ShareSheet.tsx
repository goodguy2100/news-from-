import { useEffect, useState } from 'react';
import { X, Copy, Check, Share2, Users, Megaphone, ExternalLink } from 'lucide-react';
import { apiRequest, copyToClipboard, getOrCreateDeviceId } from '../lib/api.ts';
import { buildFacebookShareUrl, buildWhatsAppShareUrl } from '../lib/format.ts';
import { MemberProfile, POINT_RULES, PostItem, ShareLinkRecord, ShareMode } from '../types.ts';

interface ShareSheetProps {
  post: PostItem | null;
  token: string | null;
  onClose: () => void;
  onRequireAuth: (message: string) => void;
  onShared: (updatedMember: MemberProfile, postId: string, sharesCount: number, pointsAwarded: number) => void;
}

export function ShareSheet({ post, token, onClose, onRequireAuth, onShared }: ShareSheetProps) {
  const [mode, setMode] = useState<ShareMode>('public');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [shareRecord, setShareRecord] = useState<ShareLinkRecord | null>(null);
  const [pointsJustEarned, setPointsJustEarned] = useState(0);
  const [copiedKey, setCopiedKey] = useState<'url' | 'message' | null>(null);

  useEffect(() => {
    if (!post) {
      setShareRecord(null);
      setError('');
      setPointsJustEarned(0);
      setCopiedKey(null);
    }
  }, [post]);

  useEffect(() => {
    if (!post || !token) return;
    let active = true;

    async function generateLink() {
      setLoading(true);
      setError('');
      try {
        const res = await apiRequest<{
          shareLink: ShareLinkRecord;
          pointsAwarded: number;
          sharesCount: number;
          member: MemberProfile;
        }>(`/api/posts/${post!.id}/share`, {
          method: 'POST',
          token,
          body: {
            mode,
            channelHint: mode === 'public' ? 'facebook' : 'direct',
            deviceId: getOrCreateDeviceId(),
          },
        });
        if (!active) return;
        setShareRecord(res.shareLink);
        if (res.pointsAwarded > 0) {
          setPointsJustEarned(res.pointsAwarded);
        }
        onShared(res.member, post!.id, res.sharesCount, res.pointsAwarded);
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Could not prepare your share link.');
      } finally {
        if (active) setLoading(false);
      }
    }

    generateLink();
    return () => {
      active = false;
    };
  }, [post, token, mode]);

  if (!post) return null;

  if (!token) {
    return (
      <div
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-navy-950/60 backdrop-blur-[2px] p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-border-hairline p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-lg font-bold text-navy-900">Share & Earn Points</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close share sheet"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-navy-50 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="text-sm text-slate-600 leading-relaxed">
            Sign up with your phone number to attach your unique tracking ID to every link you share.
            You earn <strong className="font-mono text-navy-900">+{POINT_RULES.SHARE_POINTS} pts</strong> for
            sharing and <strong className="font-mono text-navy-900">+{POINT_RULES.REFERRAL_CLICK_POINTS} pt</strong>{' '}
            for each unique friend click from another device.
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRequireAuth(`Sign up to get your tracked share link and earn +${POINT_RULES.SHARE_POINTS} points.`);
            }}
            className="w-full min-h-[44px] rounded-lg bg-accent-orange hover:bg-accent-orange-hover text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            Sign Up & Get +{POINT_RULES.SIGNUP_BONUS} Starting Points
          </button>
        </div>
      </div>
    );
  }

  async function handleCopy(text: string, key: 'url' | 'message') {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    }
  }

  const fbUrl = shareRecord
    ? buildFacebookShareUrl(shareRecord.shareUrl, shareRecord.message)
    : '#';
  const waUrl = shareRecord ? buildWhatsAppShareUrl(shareRecord.message) : '#';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-navy-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-sheet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-border-hairline shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-border-hairline">
          <div>
            <h2 id="share-sheet-title" className="text-lg font-bold text-navy-900">
              Share this post
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">{post.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close share sheet"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-navy-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          {pointsJustEarned > 0 && (
            <div className="bg-accent-orange-soft border border-accent-orange/30 rounded-lg px-4 py-2.5 text-sm font-medium text-navy-900">
              Earned <span className="font-mono tabular-nums text-accent-orange">+{pointsJustEarned} pts</span> for
              sharing this post. Every unique click from another device adds{' '}
              <span className="font-mono tabular-nums">+{POINT_RULES.REFERRAL_CLICK_POINTS} pt</span>.
            </div>
          )}

          {/* Mode Toggle: Direct Friend vs Public Story / Post */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-navy-50 rounded-xl border border-border-hairline">
            <button
              type="button"
              onClick={() => setMode('direct')}
              className={`min-h-[42px] px-3 flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'direct'
                  ? 'bg-navy-900 text-white'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Share to Friend</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('public')}
              className={`min-h-[42px] px-3 flex items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'public'
                  ? 'bg-accent-orange text-white'
                  : 'text-slate-600 hover:text-navy-900'
              }`}
            >
              <Megaphone className="w-4 h-4 shrink-0" />
              <span>Story / Public Post</span>
            </button>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed">
            {mode === 'public'
              ? 'Public posts and stories include a full BOB CEO FORUM origin message inside your link so everyone sees where the discussion came from and can click through.'
              : 'Direct sharing creates a compact personal link carrying your member ID — ideal for sending straight to a friend on WhatsApp or DM.'}
          </p>

          {loading ? (
            <div className="h-28 rounded-xl bg-navy-50 border border-border-hairline animate-pulse" />
          ) : error ? (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          ) : shareRecord ? (
            <div className="space-y-4">
              {/* Public Attribution Card Preview */}
              <div className="rounded-xl border border-border-hairline bg-navy-50 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-navy-900">
                    {mode === 'public' ? 'Post Caption Preview' : 'Direct Message Preview'}
                  </span>
                  <span className="font-mono tabular-nums">ID: {shareRecord.refCode}</span>
                </div>
                <p className="text-sm text-navy-900 leading-relaxed break-words">
                  {shareRecord.message}
                </p>
              </div>

              {/* Tracked URL field */}
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-600">
                  Your tracked link (records unique clicks from other devices)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareRecord.shareUrl}
                    className="flex-1 min-h-[42px] px-3 rounded-lg border border-border-hairline bg-white font-mono text-xs text-navy-900 truncate"
                  />
                  <button
                    type="button"
                    onClick={() => handleCopy(shareRecord.shareUrl, 'url')}
                    className="min-h-[42px] px-3.5 flex items-center gap-1.5 rounded-lg border border-navy-900 text-navy-900 hover:bg-navy-50 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedKey === 'url' ? <Check className="w-3.5 h-3.5 text-accent-orange" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedKey === 'url' ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>

              {/* Platform Share Actions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {mode === 'public' ? (
                  <a
                    href={fbUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 flex items-center justify-center gap-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold whitespace-nowrap transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Share to Facebook</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                  </a>
                ) : (
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 flex items-center justify-center gap-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold whitespace-nowrap transition-colors"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Send via WhatsApp</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => handleCopy(shareRecord.message, 'message')}
                  className="min-h-[44px] px-4 flex items-center justify-center gap-2 rounded-lg bg-accent-orange hover:bg-accent-orange-hover text-white text-sm font-semibold whitespace-nowrap transition-colors cursor-pointer"
                >
                  {copiedKey === 'message' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedKey === 'message' ? 'Message Copied' : 'Copy With Message'}</span>
                </button>
              </div>
            </div>
          ) : null}

          <p className="text-xs text-slate-500">
            Clicks from your own device or repeat clicks from the same device are automatically filtered out.
          </p>
        </div>
      </div>
    </div>
  );
}
