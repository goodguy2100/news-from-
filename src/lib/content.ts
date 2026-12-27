import { useEffect, useState } from 'react';
import { apiRequest } from './api.ts';

export interface SiteContent {
  about: { kicker: string; title: string; intro: string; sections: Array<{ title: string; text: string }> };
  roadmap: { title: string; subtitle: string; milestones: Array<{ phase: string; title: string; text: string }> };
  impacts: { title: string; subtitle: string; items: Array<{ stat: string; label: string }> };
  gallery: { title: string; subtitle: string; photos: Array<{ url: string; caption: string }> };
  join: { kicker: string; title: string; subtitle: string; whatsappUrl: string; note: string };
}

export const DEFAULT_CONTENT: SiteContent = {
  about: {
    kicker: 'About Us',
    title: 'Bob — Kisumu',
    intro: '',
    sections: [],
  },
  roadmap: { title: '', subtitle: '', milestones: [] },
  impacts: { title: '', subtitle: '', items: [] },
  gallery: { title: '', subtitle: '', photos: [] },
  join: { kicker: 'Join Us', title: '', subtitle: '', whatsappUrl: '', note: '' },
};

export function useSiteContent(): SiteContent {
  const [content, setContent] = useState<SiteContent>(DEFAULT_CONTENT);
  useEffect(() => {
    let alive = true;
    apiRequest<SiteContent>('/api/content')
      .then((c) => { if (alive && c && c.about) setContent(c); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  return content;
}
