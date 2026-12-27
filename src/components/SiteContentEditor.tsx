import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../lib/api.ts';
import { DEFAULT_CONTENT, SiteContent } from '../lib/content.ts';

interface Props {
  adminToken: string | null;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

const inputCls = 'w-full rounded-lg border border-border-hairline px-3 py-2 text-sm text-navy-900 bg-white focus:outline-none focus:ring-2 focus:ring-accent-orange/40';
const labelCls = 'text-xs font-semibold text-slate-500';

export function SiteContentEditor({ adminToken, onNotify }: Props) {
  const [content, setContent] = useState<SiteContent>(DEFAULT_CONTENT);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const c = await apiRequest<SiteContent>('/api/content');
      setContent(c);
      setLoaded(true);
    } catch {
      // Do not show empty boxes: saving them would wipe the real page text.
      onNotify('Could not load the page text. Refresh and try again.', 'error');
    }
  }, [onNotify]);

  useEffect(() => { if (!loaded) load(); }, [load, loaded]);

  const patch = (fn: (c: SiteContent) => SiteContent) => setContent((c) => fn(structuredClone(c)));

  async function handleSave() {
    if (!adminToken) { onNotify('Admin sign-in required.', 'error'); return; }
    setSaving(true);
    try {
      const r = await apiRequest<{ ok: boolean; content: SiteContent }>('/api/admin/content', {
        method: 'POST', body: content, token: adminToken,
      });
      setContent(r.content);
      onNotify('Site content saved.', 'success');
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'Save failed', 'error');
    } finally { setSaving(false); }
  }

  if (!loaded) return <div className="bg-white rounded-2xl border border-border-hairline p-6 text-sm text-slate-500">Loading content…</div>;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 bg-white rounded-2xl border border-border-hairline p-4">
        <div>
          <h2 className="text-base font-bold text-navy-900">Page Text</h2>
          <p className="text-xs text-slate-500">Edit what visitors see on About, Roadmap, Impacts, Gallery and Join Us.</p>
        </div>
        <button type="button" onClick={handleSave} disabled={saving}
          className="min-h-[40px] px-5 rounded-lg bg-accent-orange hover:bg-accent-orange-hover text-white text-sm font-semibold disabled:opacity-60 cursor-pointer">
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>

      {/* ABOUT */}
      <section className="bg-white rounded-2xl border border-border-hairline p-5 space-y-3">
        <h3 className="text-sm font-bold text-navy-900 uppercase tracking-wide">About Us</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1"><span className={labelCls}>Kicker</span>
            <input className={inputCls} value={content.about.kicker} onChange={(e) => patch((c) => { c.about.kicker = e.target.value; return c; })} /></label>
          <label className="space-y-1"><span className={labelCls}>Title</span>
            <input className={inputCls} value={content.about.title} onChange={(e) => patch((c) => { c.about.title = e.target.value; return c; })} /></label>
        </div>
        <label className="block space-y-1"><span className={labelCls}>Intro (shown in the blue hero)</span>
          <textarea className={inputCls} rows={3} value={content.about.intro} onChange={(e) => patch((c) => { c.about.intro = e.target.value; return c; })} /></label>
        {content.about.sections.map((s, i) => (
          <div key={i} className="rounded-xl border border-border-hairline p-3 space-y-2 bg-navy-50/40">
            <div className="flex gap-2">
              <input className={inputCls} placeholder="Section title" value={s.title} onChange={(e) => patch((c) => { c.about.sections[i].title = e.target.value; return c; })} />
              <button type="button" className="text-xs text-red-600 px-2 cursor-pointer" onClick={() => patch((c) => { c.about.sections.splice(i, 1); return c; })}>Remove</button>
            </div>
            <textarea className={inputCls} rows={3} placeholder="Section text" value={s.text} onChange={(e) => patch((c) => { c.about.sections[i].text = e.target.value; return c; })} />
          </div>
        ))}
        <button type="button" className="text-xs font-semibold text-accent-orange cursor-pointer" onClick={() => patch((c) => { c.about.sections.push({ title: 'New section', text: '' }); return c; })}>+ Add section</button>
      </section>

      {/* ROADMAP */}
      <section className="bg-white rounded-2xl border border-border-hairline p-5 space-y-3">
        <h3 className="text-sm font-bold text-navy-900 uppercase tracking-wide">Roadmap</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1"><span className={labelCls}>Title</span>
            <input className={inputCls} value={content.roadmap.title} onChange={(e) => patch((c) => { c.roadmap.title = e.target.value; return c; })} /></label>
          <label className="space-y-1"><span className={labelCls}>Subtitle</span>
            <input className={inputCls} value={content.roadmap.subtitle} onChange={(e) => patch((c) => { c.roadmap.subtitle = e.target.value; return c; })} /></label>
        </div>
        {content.roadmap.milestones.map((m, i) => (
          <div key={i} className="rounded-xl border border-border-hairline p-3 space-y-2 bg-navy-50/40">
            <div className="grid sm:grid-cols-2 gap-2">
              <input className={inputCls} placeholder="Phase (e.g. Phase 1)" value={m.phase} onChange={(e) => patch((c) => { c.roadmap.milestones[i].phase = e.target.value; return c; })} />
              <input className={inputCls} placeholder="Title" value={m.title} onChange={(e) => patch((c) => { c.roadmap.milestones[i].title = e.target.value; return c; })} />
            </div>
            <textarea className={inputCls} rows={2} placeholder="Text" value={m.text} onChange={(e) => patch((c) => { c.roadmap.milestones[i].text = e.target.value; return c; })} />
            <button type="button" className="text-xs text-red-600 cursor-pointer" onClick={() => patch((c) => { c.roadmap.milestones.splice(i, 1); return c; })}>Remove</button>
          </div>
        ))}
        <button type="button" className="text-xs font-semibold text-accent-orange cursor-pointer" onClick={() => patch((c) => { c.roadmap.milestones.push({ phase: 'Phase', title: '', text: '' }); return c; })}>+ Add milestone</button>
      </section>

      {/* IMPACTS */}
      <section className="bg-white rounded-2xl border border-border-hairline p-5 space-y-3">
        <h3 className="text-sm font-bold text-navy-900 uppercase tracking-wide">Impacts</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1"><span className={labelCls}>Title</span>
            <input className={inputCls} value={content.impacts.title} onChange={(e) => patch((c) => { c.impacts.title = e.target.value; return c; })} /></label>
          <label className="space-y-1"><span className={labelCls}>Subtitle</span>
            <input className={inputCls} value={content.impacts.subtitle} onChange={(e) => patch((c) => { c.impacts.subtitle = e.target.value; return c; })} /></label>
        </div>
        {content.impacts.items.map((it, i) => (
          <div key={i} className="flex gap-2 items-center">
            <input className={inputCls + ' max-w-[120px]'} placeholder="Stat" value={it.stat} onChange={(e) => patch((c) => { c.impacts.items[i].stat = e.target.value; return c; })} />
            <input className={inputCls} placeholder="Label" value={it.label} onChange={(e) => patch((c) => { c.impacts.items[i].label = e.target.value; return c; })} />
            <button type="button" className="text-xs text-red-600 px-2 cursor-pointer" onClick={() => patch((c) => { c.impacts.items.splice(i, 1); return c; })}>Remove</button>
          </div>
        ))}
        <button type="button" className="text-xs font-semibold text-accent-orange cursor-pointer" onClick={() => patch((c) => { c.impacts.items.push({ stat: '', label: '' }); return c; })}>+ Add impact</button>
      </section>

      {/* GALLERY */}
      <section className="bg-white rounded-2xl border border-border-hairline p-5 space-y-3">
        <h3 className="text-sm font-bold text-navy-900 uppercase tracking-wide">Gallery</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1"><span className={labelCls}>Title</span>
            <input className={inputCls} value={content.gallery.title} onChange={(e) => patch((c) => { c.gallery.title = e.target.value; return c; })} /></label>
          <label className="space-y-1"><span className={labelCls}>Subtitle</span>
            <input className={inputCls} value={content.gallery.subtitle} onChange={(e) => patch((c) => { c.gallery.subtitle = e.target.value; return c; })} /></label>
        </div>
        {content.gallery.photos.map((p, i) => (
          <div key={i} className="rounded-xl border border-border-hairline p-3 space-y-2 bg-navy-50/40">
            <input className={inputCls} placeholder="Image URL (https://...)" value={p.url} onChange={(e) => patch((c) => { c.gallery.photos[i].url = e.target.value; return c; })} />
            <input className={inputCls} placeholder="Caption" value={p.caption} onChange={(e) => patch((c) => { c.gallery.photos[i].caption = e.target.value; return c; })} />
            <button type="button" className="text-xs text-red-600 cursor-pointer" onClick={() => patch((c) => { c.gallery.photos.splice(i, 1); return c; })}>Remove</button>
          </div>
        ))}
        <button type="button" className="text-xs font-semibold text-accent-orange cursor-pointer" onClick={() => patch((c) => { c.gallery.photos.push({ url: '', caption: '' }); return c; })}>+ Add photo</button>
      </section>

      {/* JOIN */}
      <section className="bg-white rounded-2xl border border-border-hairline p-5 space-y-3">
        <h3 className="text-sm font-bold text-navy-900 uppercase tracking-wide">Join Us</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          <label className="space-y-1"><span className={labelCls}>Kicker</span>
            <input className={inputCls} value={content.join.kicker} onChange={(e) => patch((c) => { c.join.kicker = e.target.value; return c; })} /></label>
          <label className="space-y-1"><span className={labelCls}>Title</span>
            <input className={inputCls} value={content.join.title} onChange={(e) => patch((c) => { c.join.title = e.target.value; return c; })} /></label>
        </div>
        <label className="block space-y-1"><span className={labelCls}>Subtitle</span>
          <textarea className={inputCls} rows={2} value={content.join.subtitle} onChange={(e) => patch((c) => { c.join.subtitle = e.target.value; return c; })} /></label>
        <label className="block space-y-1"><span className={labelCls}>WhatsApp group link (https://chat.whatsapp.com/...)</span>
          <input className={inputCls} value={content.join.whatsappUrl} onChange={(e) => patch((c) => { c.join.whatsappUrl = e.target.value; return c; })} /></label>
        <label className="block space-y-1"><span className={labelCls}>Note (shown when no link)</span>
          <input className={inputCls} value={content.join.note} onChange={(e) => patch((c) => { c.join.note = e.target.value; return c; })} /></label>
      </section>

      <div className="flex justify-end">
        <button type="button" onClick={handleSave} disabled={saving}
          className="min-h-[44px] px-6 rounded-lg bg-accent-orange hover:bg-accent-orange-hover text-white text-sm font-semibold disabled:opacity-60 cursor-pointer">
          {saving ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </div>
  );
}
