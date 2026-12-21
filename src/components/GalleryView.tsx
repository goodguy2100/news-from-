const SLOTS = ['Community', 'Restaurants', 'Events', 'Kisumu', 'Meetings', 'Behind the scenes'];

export function GalleryView() {
  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="bg-white rounded-2xl border border-border-hairline p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-orange">Gallery</p>
        <h1 className="mt-1 text-2xl font-bold text-navy-900 tracking-tight">Photos & moments</h1>
        <p className="mt-2 text-sm text-slate-600">
          Photos from the campaign — placeholders for now; real photos go here once Bob sends them.
        </p>
      </div>
      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3">
        {SLOTS.map((s) => (
          <div
            key={s}
            className="aspect-[4/3] rounded-2xl border border-dashed border-border-hairline bg-white/70 flex items-center justify-center text-xs font-semibold text-slate-400"
          >
            {s} — photo coming soon
          </div>
        ))}
      </div>
    </div>
  );
}
