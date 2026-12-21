import { FormEvent, useState } from 'react';
import { Heart, MessageSquare, Share2, Check, Pin, Send, UserPlus, UserCheck } from 'lucide-react';
import { categoryLabel, formatRelativeTime } from '../lib/format.ts';
import { POINT_RULES, PostItem } from '../types.ts';
import { SafeImage } from './SafeImage.tsx';

interface PostCardProps {
  post: PostItem;
  isSignedIn: boolean;
  onLike: (postId: string) => void;
  onComment: (postId: string, body: string) => Promise<boolean>;
  onVote: (postId: string, optionId: string) => void;
  onShare: (post: PostItem) => void;
  onFollowChannel: (channelId: string) => void;
}

export function PostCard({
  post,
  isSignedIn,
  onLike,
  onComment,
  onVote,
  onShare,
  onFollowChannel,
}: PostCardProps) {
  const [commentsOpen, setCommentsOpen] = useState(post.isPinned === true);
  const [draftComment, setDraftComment] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  const totalVotes = post.pollOptions
    ? post.pollOptions.reduce((sum, opt) => sum + opt.votes, 0)
    : 0;

  const commentWordCount = draftComment.trim()
    ? draftComment.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const overWordLimit = commentWordCount > POINT_RULES.MAX_COMMENT_WORDS;

  async function handleCommentSubmit(event: FormEvent) {
    event.preventDefault();
    if (!draftComment.trim() || overWordLimit) return;
    setSubmittingComment(true);
    const ok = await onComment(post.id, draftComment);
    setSubmittingComment(false);
    if (ok) {
      setDraftComment('');
    }
  }

  return (
    <article className="bg-white rounded-2xl border border-border-hairline overflow-hidden transition-all hover:shadow-[0_8px_30px_rgba(15,35,66,0.08)] hover:border-navy-100">
      <div className="p-5 sm:p-6">
        {/* Clean zero-pill inline metadata */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              {post.isPinned && (
                <>
                  <span className="inline-flex items-center gap-1 font-semibold text-accent-orange">
                    <Pin className="w-3 h-3" />
                    Pinned
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="font-semibold text-navy-900">{categoryLabel(post.category)}</span>
              <span aria-hidden="true">·</span>
              <span>{post.channelName}</span>
              <span aria-hidden="true">·</span>
              <span>{post.authorLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatRelativeTime(post.createdAt)}</span>
            </div>
            <h2 className="mt-2 text-lg sm:text-xl font-bold text-navy-900 leading-snug tracking-tight">
              {post.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => onFollowChannel(post.channelId)}
            className={`min-h-[36px] px-3 inline-flex items-center gap-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              post.channelFollowedByMe
                ? 'bg-navy-50 text-navy-900 border border-border-hairline'
                : 'text-navy-800 hover:bg-navy-50 border border-transparent hover:border-border-hairline'
            }`}
            aria-label={post.channelFollowedByMe ? `Following ${post.channelName}` : `Follow ${post.channelName}`}
          >
            {post.channelFollowedByMe ? (
              <>
                <UserCheck className="w-3.5 h-3.5 text-accent-orange" />
                <span>Following</span>
              </>
            ) : (
              <>
                <UserPlus className="w-3.5 h-3.5" />
                <span>Follow</span>
              </>
            )}
          </button>
        </div>

        {/* Body Prose */}
        <div className="mt-3 text-[15px] leading-relaxed text-slate-700 whitespace-pre-line">
          {post.body}
        </div>
      </div>

      {/* Editorial Photography (optional) */}
      {post.imageUrl && (
        <div className="border-y border-border-hairline bg-navy-50">
          <SafeImage
            src={post.imageUrl}
            alt={post.imageAlt || post.title}
            title={post.title}
            className="w-full h-56 sm:h-72 object-cover"
          />
        </div>
      )}

      {/* Interactive Poll Block */}
      {post.category === 'poll' && post.pollOptions && post.pollOptions.length > 0 && (
        <div className="px-5 sm:px-6 pt-4 pb-2 space-y-2.5">
          {post.pollOptions.map((option) => {
            const pct = totalVotes > 0 ? Math.round((option.votes / totalVotes) * 100) : 0;
            const isSelected = post.votedOptionId === option.id;
            const showResults = Boolean(post.votedOptionId) || !isSignedIn;

            return (
              <button
                key={option.id}
                type="button"
                disabled={Boolean(post.votedOptionId)}
                onClick={() => onVote(post.id, option.id)}
                className={`relative w-full min-h-[44px] text-left rounded-lg border overflow-hidden transition-colors ${
                  isSelected
                    ? 'border-accent-orange bg-accent-orange-soft/60'
                    : 'border-border-hairline bg-navy-50/50 hover:border-navy-700/40'
                } ${post.votedOptionId ? 'cursor-default' : 'cursor-pointer'}`}
              >
                {showResults && (
                  <div
                    className={`absolute inset-y-0 left-0 transition-[transform] duration-300 ${
                      isSelected ? 'bg-accent-orange/20' : 'bg-navy-100/80'
                    }`}
                    style={{ width: `${pct}%` }}
                    aria-hidden="true"
                  />
                )}
                <div className="relative z-10 flex items-center justify-between gap-3 px-3.5 py-2.5">
                  <span className="text-sm font-medium text-navy-900 flex items-center gap-2">
                    {isSelected && <Check className="w-4 h-4 text-accent-orange shrink-0" />}
                    <span>{option.label}</span>
                  </span>
                  {showResults && (
                    <span className="text-xs font-mono font-semibold tabular-nums text-navy-900 shrink-0">
                      {pct}%
                    </span>
                  )}
                </div>
              </button>
            );
          })}
          <p className="text-xs text-slate-500 tabular-nums pt-0.5">
            {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
            {post.votedOptionId ? ' · Your vote is recorded' : ' · Tap an option to vote'}
          </p>
        </div>
      )}

      {/* Engagement & Feedback Action Bar */}
      <div className="px-4 sm:px-6 py-3 flex items-center justify-between gap-2 border-t border-border-hairline/80 mt-3">
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => onLike(post.id)}
            className={`min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              post.likedByMe
                ? 'bg-accent-orange-soft text-accent-orange'
                : 'text-slate-600 hover:bg-navy-50 hover:text-navy-900'
            }`}
            aria-pressed={Boolean(post.likedByMe)}
          >
            <Heart
              className="w-4 h-4 shrink-0"
              fill={post.likedByMe ? 'currentColor' : 'none'}
            />
            <span className="font-mono tabular-nums text-xs">{post.likesCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setCommentsOpen((open) => !open)}
            className={`min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
              commentsOpen
                ? 'bg-navy-50 text-navy-900'
                : 'text-slate-600 hover:bg-navy-50 hover:text-navy-900'
            }`}
            aria-expanded={commentsOpen}
          >
            <MessageSquare className="w-4 h-4 shrink-0" />
            <span className="font-mono tabular-nums text-xs">{post.commentsCount}</span>
          </button>

          <button
            type="button"
            onClick={() => onShare(post)}
            className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-lg text-sm font-medium text-navy-900 hover:bg-accent-orange-soft hover:text-accent-orange transition-colors whitespace-nowrap cursor-pointer"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>Share</span>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {post.sharesCount}
            </span>
          </button>
        </div>

        <span className="hidden sm:inline text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
          {post.referralClicksCount} friend clicks
        </span>
      </div>

      {/* Expandable Feedback & Comment Thread */}
      {commentsOpen && (
        <div className="bg-navy-50/70 border-t border-border-hairline px-5 sm:px-6 py-4 space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
            <span className="font-semibold text-navy-900">Feedback & Comments</span>
            <span>First comment on this post earns +{POINT_RULES.COMMENT_POINTS} pt</span>
          </div>

          {post.comments && post.comments.length > 0 ? (
            <div className="space-y-3">
              {post.comments.map((comment) => (
                <div
                  key={comment.id}
                  className="bg-white rounded-xl border border-border-hairline px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-navy-900">{comment.authorLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatRelativeTime(comment.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700 leading-relaxed break-words">
                    {comment.body}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No comments yet. Share the first feedback below.</p>
          )}

          <form onSubmit={handleCommentSubmit} className="space-y-2">
            <textarea
              rows={2}
              maxLength={1200}
              value={draftComment}
              onChange={(e) => setDraftComment(e.target.value)}
              placeholder={
                isSignedIn
                  ? `Write your feedback (up to ${POINT_RULES.MAX_COMMENT_WORDS} words)...`
                  : `Sign in to leave feedback (+${POINT_RULES.COMMENT_POINTS} pt, up to ${POINT_RULES.MAX_COMMENT_WORDS} words)`
              }
              className={`w-full px-3.5 py-2.5 rounded-lg border bg-white text-sm text-navy-900 placeholder:text-slate-400 focus:outline-none resize-none ${
                overWordLimit
                  ? 'border-red-400 focus:border-red-500'
                  : 'border-border-hairline focus:border-accent-orange'
              }`}
            />
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-xs font-mono tabular-nums ${
                  overWordLimit ? 'text-red-700 font-semibold' : 'text-slate-500'
                }`}
              >
                {commentWordCount} / {POINT_RULES.MAX_COMMENT_WORDS} words
                {overWordLimit ? ' — shorten to post' : ''}
              </span>
              <button
                type="submit"
                disabled={
                  submittingComment ||
                  overWordLimit ||
                  (isSignedIn && draftComment.trim().length === 0)
                }
                className="min-h-[38px] px-4 inline-flex items-center gap-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Post Comment</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </article>
  );
}
