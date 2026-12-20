import { FormEvent, useState } from 'react';
import { X, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { FORUM_CHANNELS, PostCategory, PostItem } from '../types.ts';

interface NewPostModalProps {
  open: boolean;
  token: string | null;
  onClose: () => void;
  onCreated: (post: PostItem) => void;
}

export function NewPostModal({ open, token, onClose, onCreated }: NewPostModalProps) {
  const [category, setCategory] = useState<PostCategory>('community');
  const [channelId, setChannelId] = useState(FORUM_CHANNELS[1].id);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  function updateOption(index: number, value: string) {
    setPollOptions((prev) => prev.map((item, idx) => (idx === index ? value : item)));
  }

  function addOption() {
    if (pollOptions.length < 5) {
      setPollOptions((prev) => [...prev, '']);
    }
  }

  function removeOption(index: number) {
    if (pollOptions.length > 2) {
      setPollOptions((prev) => prev.filter((_, idx) => idx !== index));
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!token) return;
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest<{ post: PostItem }>('/api/posts', {
        method: 'POST',
        token,
        body: {
          category,
          channelId,
          title,
          body,
          asOfficial: true,
          pollOptions: category === 'poll' ? pollOptions : undefined,
        },
      });
      onCreated(data.post);
      setTitle('');
      setBody('');
      setPollOptions(['', '']);
      setCategory('community');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish post.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-navy-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-post-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-2xl border border-border-hairline shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-border-hairline">
          <div>
            <h2 id="new-post-title" className="text-lg font-bold text-navy-900">
              Publish Official Post or Poll
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Only the administrator can publish new forum posts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new post modal"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-navy-50 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="post-category" className="block text-xs font-semibold text-navy-900">
                Type
              </label>
              <select
                id="post-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as PostCategory)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-border-hairline bg-white text-sm text-navy-900"
              >
                <option value="community">Community Update</option>
                <option value="news">News & Tip</option>
                <option value="poll">Community Poll</option>
                <option value="feedback">Feedback</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="post-channel" className="block text-xs font-semibold text-navy-900">
                Channel
              </label>
              <select
                id="post-channel"
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-lg border border-border-hairline bg-white text-sm text-navy-900"
              >
                {FORUM_CHANNELS.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    {ch.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="post-title" className="block text-xs font-semibold text-navy-900">
              Headline
            </label>
            <input
              id="post-title"
              type="text"
              required
              maxLength={140}
              placeholder="Write a clear headline for the forum"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[42px] px-3.5 rounded-lg border border-border-hairline bg-white text-sm text-navy-900 focus:border-accent-orange focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="post-body" className="block text-xs font-semibold text-navy-900">
              Details
            </label>
            <textarea
              id="post-body"
              required
              rows={4}
              maxLength={2000}
              placeholder="Share news, ask a question, or give feedback..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full p-3.5 rounded-lg border border-border-hairline bg-white text-sm text-navy-900 focus:border-accent-orange focus:outline-none resize-none"
            />
          </div>

          {category === 'poll' && (
            <div className="space-y-2.5 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-navy-900">Poll Options</label>
                {pollOptions.length < 5 && (
                  <button
                    type="button"
                    onClick={addOption}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-accent-orange hover:text-accent-orange-hover cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add option</span>
                  </button>
                )}
              </div>
              {pollOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    maxLength={80}
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChange={(e) => updateOption(idx, e.target.value)}
                    className="flex-1 min-h-[40px] px-3 rounded-lg border border-border-hairline bg-white text-sm text-navy-900"
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeOption(idx)}
                      aria-label={`Remove option ${idx + 1}`}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 rounded-lg border border-border-hairline text-slate-700 hover:bg-navy-50 text-sm font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[42px] px-5 rounded-lg bg-accent-orange hover:bg-accent-orange-hover disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting ? 'Publishing...' : 'Publish Post'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
