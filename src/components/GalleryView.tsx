import { useSiteContent } from '../lib/content.ts';

export function GalleryView() {
  const c = useSiteContent();
  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="bg-white rounded-2xl border border-border-hairline p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-orange">Gallery</p>
        <h1 className="mt-1 text-2xl font-bold text-navy-900 tracking-tight">{c.gallery.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{c.gallery.subtitle}</p>
      </div>
      {c.gallery.photos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-hairline bg-white/70 p-10 text-center text-sm text-slate-500">
          No photos yet — add them in the admin panel.
        </div>
      ) : (
        <div className="grid gap-4 grid-cols-2 sm:grid-cols-3">
          {c.gallery.photos.map((p, i) => (
            <figure key={i} className="bg-white rounded-2xl border border-border-hairline overflow-hidden shadow-sm">
              <img src={p.url} alt={p.caption || 'Gallery photo'} className="w-full aspect-[4/3] object-cover" />
              {p.caption && <figcaption className="p-3 text-xs text-slate-600">{p.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}
