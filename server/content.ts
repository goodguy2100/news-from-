import { isValidHttpUrl } from './security.ts';
import { readFile, writeFile } from './storage.ts';

export interface SiteContent {
  about: {
    kicker: string;
    title: string;
    intro: string;
    sections: Array<{ title: string; text: string }>;
  };
  roadmap: {
    title: string;
    subtitle: string;
    milestones: Array<{ phase: string; title: string; text: string }>;
  };
  impacts: {
    title: string;
    subtitle: string;
    items: Array<{ stat: string; label: string }>;
  };
  gallery: {
    title: string;
    subtitle: string;
    photos: Array<{ url: string; caption: string }>;
  };
  join: {
    kicker: string;
    title: string;
    subtitle: string;
    whatsappUrl: string;
    note: string;
  };
}

export const DEFAULT_CONTENT: SiteContent = {
  about: {
    kicker: 'About Us',
    title: 'Bob — Kisumu',
    intro: 'Businessman, restaurant owner and candidate for Member of Parliament in Kisumu. This page is where his story, his vision and his work live.',
    sections: [
      { title: 'Who is Bob?', text: '[Placeholder — Bob\'s own words go here: where he comes from, how he built his restaurant business in Kisumu, and why he is running for MP.]' },
      { title: 'Why he is running', text: '[Placeholder — the reason he is vying: the issues he wants to fix for Kisumu residents and what he wants to change.]' },
    ],
  },
  roadmap: {
    title: 'What we will do, step by step',
    subtitle: 'Objectives and timeline — milestones can be edited from the admin panel.',
    milestones: [
      { phase: 'Phase 1', title: 'Listen', text: 'Meet residents across all wards and collect their priorities.' },
      { phase: 'Phase 2', title: 'Plan', text: 'Turn the priorities into a clear five-year plan for Kisumu.' },
      { phase: 'Phase 3', title: 'Deliver', text: 'Jobs, youth programmes, better markets and working services.' },
    ],
  },
  impacts: {
    title: 'What has already been done',
    subtitle: 'Real projects and numbers — edit from the admin panel.',
    items: [
      { stat: '—', label: 'Jobs supported through his restaurants' },
      { stat: '—', label: 'Community projects completed' },
      { stat: '—', label: 'People reached per update' },
    ],
  },
  gallery: {
    title: 'Photos & moments',
    subtitle: 'Photos from the campaign — add image links and captions from the admin panel.',
    photos: [],
  },
  join: {
    kicker: 'Join Us',
    title: 'Be part of the movement',
    subtitle: 'Get campaign updates first and talk to the team directly in the official WhatsApp group.',
    whatsappUrl: '',
    note: 'Link not added yet — coming shortly.',
  },
};

function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v.slice(0, 4000) : fallback;
}

export function sanitizeContent(raw: any): SiteContent {
  const d = DEFAULT_CONTENT;
  const r = raw && typeof raw === 'object' ? raw : {};
  return {
    about: {
      kicker: str(r.about?.kicker, d.about.kicker),
      title: str(r.about?.title, d.about.title),
      intro: str(r.about?.intro, d.about.intro),
      sections: Array.isArray(r.about?.sections)
        ? r.about.sections.slice(0, 20).map((s: any) => ({ title: str(s?.title).slice(0, 200), text: str(s?.text) }))
        : d.about.sections,
    },
    roadmap: {
      title: str(r.roadmap?.title, d.roadmap.title),
      subtitle: str(r.roadmap?.subtitle, d.roadmap.subtitle),
      milestones: Array.isArray(r.roadmap?.milestones)
        ? r.roadmap.milestones.slice(0, 20).map((m: any) => ({ phase: str(m?.phase).slice(0, 80), title: str(m?.title).slice(0, 200), text: str(m?.text) }))
        : d.roadmap.milestones,
    },
    impacts: {
      title: str(r.impacts?.title, d.impacts.title),
      subtitle: str(r.impacts?.subtitle, d.impacts.subtitle),
      items: Array.isArray(r.impacts?.items)
        ? r.impacts.items.slice(0, 24).map((i: any) => ({ stat: str(i?.stat).slice(0, 60), label: str(i?.label).slice(0, 200) }))
        : d.impacts.items,
    },
    gallery: {
      title: str(r.gallery?.title, d.gallery.title),
      subtitle: str(r.gallery?.subtitle, d.gallery.subtitle),
      photos: Array.isArray(r.gallery?.photos)
        ? r.gallery.photos.slice(0, 60).map((p: any) => ({ url: str(p?.url).slice(0, 2000), caption: str(p?.caption).slice(0, 300) })).filter((p: any) => isValidHttpUrl(p.url))
        : d.gallery.photos,
    },
    join: {
      kicker: str(r.join?.kicker, d.join.kicker),
      title: str(r.join?.title, d.join.title),
      subtitle: str(r.join?.subtitle, d.join.subtitle),
      whatsappUrl: isValidHttpUrl(str(r.join?.whatsappUrl)) ? str(r.join.whatsappUrl).slice(0, 500) : '',
      note: str(r.join?.note, d.join.note),
    },
  };
}

export function loadContent(): SiteContent {
  try {
    return sanitizeContent(JSON.parse(readFile('site-content.json') ?? '{}'));
  } catch {
    return DEFAULT_CONTENT;
  }
}

export function saveContent(next: unknown): SiteContent {
  const clean = sanitizeContent(next);
  writeFile('site-content.json', JSON.stringify(clean, null, 2));
  return clean;
}
