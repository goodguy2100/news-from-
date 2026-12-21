const MILESTONES = [
  { phase: 'Phase 1', title: 'Listen', text: 'Meet residents across all wards and collect their priorities.' },
  { phase: 'Phase 2', title: 'Plan', text: 'Turn the priorities into a clear five-year plan for Kisumu.' },
  { phase: 'Phase 3', title: 'Deliver', text: 'Jobs, youth programmes, better markets and working services.' },
];

export function RoadmapView() {
  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="bg-white rounded-2xl border border-border-hairline p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-orange">Roadmap</p>
        <h1 className="mt-1 text-2xl font-bold text-navy-900 tracking-tight">What we will do, step by step</h1>
        <p className="mt-2 text-sm text-slate-600">
          Objectives and timeline — placeholder milestones until Bob confirms his plan.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {MILESTONES.map((m) => (
          <div key={m.phase} className="bg-white rounded-2xl border border-border-hairline p-5 shadow-sm">
            <p className="text-xs font-semibold text-accent-orange">{m.phase}</p>
            <h2 className="mt-1 text-lg font-bold text-navy-900">{m.title}</h2>
            <p className="mt-1 text-sm text-slate-600 leading-relaxed">{m.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
