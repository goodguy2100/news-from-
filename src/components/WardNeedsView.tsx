import { FormEvent, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { apiRequest, getOrCreateDeviceId } from '../lib/api.ts';
import { NEED_STATUSES, PROBLEMS, WARDS } from '../types.ts';

interface WardNeedsViewProps {
  isSignedIn: boolean;
  onSignUp: (ward: string) => void;
}

const FIELD =
  'w-full min-h-[46px] px-3.5 rounded-lg border border-border-hairline bg-white text-navy-900 text-base focus:border-accent-orange focus:outline-none';

export function WardNeedsView({ isSignedIn, onSignUp }: WardNeedsViewProps) {
  const [ward, setWard] = useState('');
  const [problem, setProblem] = useState('');
  const [details, setDetails] = useState('');
  const [status, setStatus] = useState('');
  const [promised, setPromised] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (!problem || !status) {
      setError('Please answer all three questions.');
      return;
    }
    setSending(true);
    try {
      await apiRequest('/api/needs', {
        method: 'POST',
        body: { ward, problem, details, status, promised, deviceId: getOrCreateDeviceId() },
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send. Please try again.');
    } finally {
      setSending(false);
    }
  }

  function startAgain() {
    setProblem('');
    setDetails('');
    setStatus('');
    setPromised('');
    setDone(false);
  }

  if (done) {
    return (
      <section className="max-w-xl mx-auto bg-white rounded-2xl border border-border-hairline p-8 text-center space-y-4">
        <CheckCircle2 className="w-10 h-10 text-accent-orange mx-auto" />
        <h1 className="text-2xl font-bold text-navy-900">Thank you, we got it</h1>
        <p className="text-sm text-slate-600">
          Your answer is counted with others from {ward}.
          {!isSignedIn && ' Create an account to follow updates.'}
        </p>
        {!isSignedIn && (
          <button
            type="button"
            onClick={() => onSignUp(ward)}
            className="w-full min-h-[46px] rounded-lg bg-accent-orange hover:bg-accent-orange-hover text-white font-semibold text-sm cursor-pointer"
          >
            Create my account
          </button>
        )}
        <button type="button" onClick={startAgain} className="min-h-[44px] text-sm font-semibold text-navy-900 underline cursor-pointer">
          Report another problem
        </button>
      </section>
    );
  }

  const choice = (selected: boolean) =>
    `min-h-[44px] px-3.5 rounded-lg border text-sm font-medium cursor-pointer transition-colors ${
      selected
        ? 'bg-navy-900 text-white border-navy-900'
        : 'bg-white text-slate-700 border-border-hairline hover:border-navy-900'
    }`;

  return (
    <form onSubmit={handleSubmit} className="max-w-xl mx-auto bg-white rounded-2xl border border-border-hairline p-6 sm:p-8 space-y-7">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 tracking-tight">What does your ward need?</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Three quick questions from Bob's team. No name needed. We count the answers to see what each ward is missing.
        </p>
      </div>

      <div className="space-y-2">
        <label htmlFor="need-ward" className="block font-semibold text-navy-900">1. Which ward do you live in?</label>
        <select id="need-ward" required value={ward} onChange={(e) => setWard(e.target.value)} className={FIELD}>
          <option value="">Choose your ward</option>
          {WARDS.map((w) => <option key={w} value={w}>{w}</option>)}
        </select>
      </div>

      <fieldset className="space-y-2">
        <legend className="font-semibold text-navy-900 mb-2">2. What is the biggest problem there right now?</legend>
        <div className="flex flex-wrap gap-2">
          {PROBLEMS.map((p) => (
            <button key={p} type="button" aria-pressed={problem === p} onClick={() => setProblem(p)} className={choice(problem === p)}>{p}</button>
          ))}
        </div>
        <label htmlFor="need-details" className="block pt-2 text-sm text-slate-600">Tell us more, like the road or estate (optional)</label>
        <textarea id="need-details" rows={2} maxLength={300} value={details} onChange={(e) => setDetails(e.target.value)} className={`${FIELD} py-2.5`} />
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="font-semibold text-navy-900 mb-2">3. What has been done about it?</legend>
        <div className="flex flex-wrap gap-2">
          {NEED_STATUSES.map((s) => (
            <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)} className={choice(status === s)}>{s}</button>
          ))}
        </div>
        <label htmlFor="need-promised" className="block pt-2 text-sm text-slate-600">What was promised but not done? (optional)</label>
        <textarea id="need-promised" rows={2} maxLength={300} value={promised} onChange={(e) => setPromised(e.target.value)} className={`${FIELD} py-2.5`} />
      </fieldset>

      {error && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">{error}</p>}

      <button type="submit" disabled={sending} className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-lg bg-accent-orange hover:bg-accent-orange-hover disabled:opacity-60 text-white font-semibold cursor-pointer">
        <span>{sending ? 'Sending...' : 'Send my answer'}</span>
        {!sending && <ArrowRight className="w-4 h-4" />}
      </button>
    </form>
  );
}
