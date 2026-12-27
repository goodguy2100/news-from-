import { useSiteContent } from '../lib/content.ts';

export function RoadmapView() {
  const c = useSiteContent();
  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="bg-white rounded-2xl border border-border-hairline p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-orange">Roadmap</p>
        <h1 className="mt-1 text-2xl font-bold text-navy-900 tracking-tight">{c.roadmap.title}</h1>
        <p className="mt-2 text-sm text-slate-600">{c.roadmap.subtitle}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {c.roadmap.milestones.map((m, i) => (
          <div key={i} className="bg-white rounded-2xl border border-border-hairline p-5 shadow-sm">
            <p className="text-xs font-semibold text-accent-orange">{m.phase}</p>
            <h2 className="mt-1 text-lg font-bold text-navy-900">{m.title}</h2>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed whitespace-pre-line">{m.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
