import { useSiteContent } from '../lib/content.ts';

export function AboutView() {
  const c = useSiteContent();
  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 rounded-2xl p-8 text-white shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-orange">{c.about.kicker}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{c.about.title}</h1>
        <p className="mt-3 text-white/75 max-w-2xl whitespace-pre-line">{c.about.intro}</p>
      </div>
      {c.about.sections.map((s, i) => (
        <section key={i} className="bg-white rounded-2xl border border-border-hairline p-6 shadow-sm">
          <h2 className="text-lg font-bold text-navy-900 tracking-tight">{s.title}</h2>
          <div className="mt-2 text-sm leading-relaxed text-slate-700 whitespace-pre-line">{s.text}</div>
        </section>
      ))}
    </div>
  );
}
