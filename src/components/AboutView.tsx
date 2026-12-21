interface SectionProps { title: string; children: React.ReactNode }
function Card({ title, children }: SectionProps) {
  return (
    <section className="bg-white rounded-2xl border border-border-hairline p-6 shadow-sm">
      <h2 className="text-lg font-bold text-navy-900 tracking-tight">{title}</h2>
      <div className="mt-2 text-sm leading-relaxed text-slate-700 space-y-3">{children}</div>
    </section>
  );
}

export function AboutView() {
  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 rounded-2xl p-8 text-white shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-orange">About Us</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Bob — Kisumu</h1>
        <p className="mt-3 text-white/75 max-w-2xl">
          Businessman, restaurant owner and candidate for Member of Parliament in Kisumu.
          This page is where his story, his vision and his work live.
        </p>
      </div>

      <Card title="Who is Bob?">
        <p>
          [Placeholder — Bob's own words go here: where he comes from, how he built his restaurant
          business in Kisumu, and why he is running for MP.]
        </p>
      </Card>

      <Card title="Why he is running">
        <p>
          [Placeholder — the reason he is vying: the issues he wants to fix for Kisumu residents
          and what he wants to change.]
        </p>
      </Card>
    </div>
  );
}
