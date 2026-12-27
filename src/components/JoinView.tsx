import { useSiteContent } from '../lib/content.ts';

export function JoinView() {
  const c = useSiteContent();
  const hasLink = c.join.whatsappUrl.trim().length > 0;
  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 rounded-2xl p-8 text-white shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-orange">{c.join.kicker}</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">{c.join.title}</h1>
        <p className="mt-3 text-white/75 max-w-xl">{c.join.subtitle}</p>
      </div>
      <div className="bg-white rounded-2xl border border-border-hairline p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-navy-900">Official WhatsApp group</h2>
        {hasLink ? (
          <a href={c.join.whatsappUrl} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-accent-orange hover:bg-accent-orange-hover text-white text-sm font-semibold">
            Join the WhatsApp group
          </a>
        ) : (
          <p className="text-sm text-slate-600">{c.join.note || 'Link coming shortly.'}</p>
        )}
      </div>
    </div>
  );
}
