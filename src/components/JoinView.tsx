export function JoinView() {
  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="bg-gradient-to-br from-navy-900 via-navy-800 to-navy-950 rounded-2xl p-8 text-white shadow-lg">
        <p className="text-xs font-semibold uppercase tracking-widest text-accent-orange">Join Us</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Be part of the movement</h1>
        <p className="mt-3 text-white/75 max-w-xl">
          Get campaign updates first and talk to the team directly in the official WhatsApp group.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-border-hairline p-6 shadow-sm space-y-4">
        <h2 className="text-lg font-bold text-navy-900">Official WhatsApp group</h2>
        <p className="text-sm text-slate-600">
          [Placeholder — paste the WhatsApp group invite link here and it will become a working Join button.]
        </p>
        <a
          href="#"
          className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-accent-orange hover:bg-accent-orange-hover text-white text-sm font-semibold"
        >
          Join the WhatsApp group
        </a>
        <p className="text-xs text-slate-500">Link not added yet — coming shortly.</p>
      </div>
    </div>
  );
}
