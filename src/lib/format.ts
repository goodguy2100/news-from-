import { PostCategory } from '../types.ts';

export function formatRelativeTime(iso: string): string {
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  const timestamp = Date.parse(iso);
  if (Number.isNaN(timestamp)) return '';
  return new Date(timestamp).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function categoryLabel(category: PostCategory): string {
  switch (category) {
    case 'news':
      return 'News';
    case 'community':
      return 'Community';
    case 'poll':
      return 'Poll';
    case 'feedback':
      return 'Feedback';
  }
}

export function buildFacebookShareUrl(shareUrl: string, quote: string): string {
  const url = new URL('https://www.facebook.com/sharer/sharer.php');
  url.searchParams.set('u', shareUrl);
  url.searchParams.set('quote', quote);
  return url.toString();
}

export function buildWhatsAppShareUrl(message: string): string {
  const url = new URL('https://wa.me/');
  url.searchParams.set('text', message);
  return url.toString();
}
