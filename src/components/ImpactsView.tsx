const IMPACTS = [
  { stat: '—', label: 'Jobs supported through his restaurants' },
  { stat: '—', label: 'Community projects completed' },
  { stat: '—', label: 'People reached per update' },
];

export function ImpactsView() {
  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="bg-white rounded-2xl border border-border-hairline p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-orange">Impacts</p>
        <h1 className="mt-1 text-2xl font-bold text-navy-900 tracking-tight">What has already been done</h1>
        <p className="mt-2 text-sm text-slate-600">
          Real projects and numbers — placeholders until Bob sends the list.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {IMPACTS.map((it) => (
          <div key={it.label} className="bg-white rounded-2xl border border-border-hairline p-5 shadow-sm">
            <p className="text-3xl font-bold font-mono text-accent-orange">{it.stat}</p>
            <p className="mt-1 text-sm text-slate-600">{it.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
