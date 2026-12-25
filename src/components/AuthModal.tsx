import { FormEvent, useEffect, useState } from 'react';
import { X, ArrowRight, ShieldCheck } from 'lucide-react';
import { apiRequest, getOrCreateDeviceId } from '../lib/api.ts';
import { MemberProfile, POINT_RULES, WARDS } from '../types.ts';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'signup' | 'login';
  initialWard?: string;
  reasonMessage?: string;
  onClose: () => void;
  onAuthenticated: (token: string, member: MemberProfile, isNewSignup: boolean) => void;
}

export function AuthModal({
  open,
  initialMode = 'signup',
  initialWard = '',
  reasonMessage,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'signup' | 'login' | 'reset'>(initialMode);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [ward, setWard] = useState(initialWard);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open && initialWard) setWard(initialWard);
  }, [open, initialWard]);

  if (!open) return null;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const deviceId = getOrCreateDeviceId();
      const endpoint = `/api/auth/${mode}`;
      const data = await apiRequest<{ token: string; member: MemberProfile }>(endpoint, {
        method: 'POST',
        body: mode === 'signup' ? { firstName, lastName, ward, phone, password, deviceId } : { phone, password, deviceId },
      });
      onAuthenticated(data.token, data.member, mode === 'signup');
      setPhone('');
      setPassword('');
      setMode('login');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to continue. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-navy-950/60 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md max-h-[100dvh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl border border-border-hairline shadow-xl">
        <div className="bg-navy-900 px-6 pt-5 pb-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 id="auth-modal-title" className="text-xl font-bold tracking-tight text-white">
                {mode === 'signup' ? 'Join BOB CEO FORUM' : mode === 'reset' ? 'Start afresh' : 'Welcome back'}
              </h2>
              <p className="text-sm text-white/80 mt-1">
                {mode === 'signup'
                  ? `It takes less than a minute. Start with ${POINT_RULES.SIGNUP_BONUS} points.`
                  : mode === 'reset'
                    ? 'Choose a new password for your phone number.'
                    : 'Log in quickly with your phone number to check your points.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close sign-in modal"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-1 p-1 bg-navy-950/50 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`min-h-[40px] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'signup'
                  ? 'bg-accent-orange text-white'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`min-h-[40px] text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'login'
                  ? 'bg-white text-navy-900'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              Log In
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {reasonMessage && mode === 'signup' && (
            <p className="text-sm text-navy-900 bg-accent-orange-soft border border-accent-orange/25 rounded-lg px-3.5 py-2.5">
              {reasonMessage}
            </p>
          )}

          {mode === 'signup' && (
            <div className="flex items-start gap-2.5 text-sm text-navy-800 bg-navy-50 rounded-lg px-3.5 py-2.5 border border-border-hairline">
              <ShieldCheck className="w-4 h-4 text-accent-orange shrink-0 mt-0.5" />
              <span>
                Your name and phone number are only seen by Bob's team. You get{' '}
                <strong className="font-mono tabular-nums text-navy-900">
                  +{POINT_RULES.SIGNUP_BONUS} points
                </strong>{' '}
                immediately on sign up.
              </span>
            </div>
          )}

          {mode === 'reset' && (
            <p className="text-sm text-navy-900 bg-accent-orange-soft border border-accent-orange/25 rounded-lg px-3.5 py-2.5">
              We can't recover your old password. Starting afresh sets your points back to zero. Use the phone you signed up with.
            </p>
          )}

          {mode === 'signup' && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="auth-first" className="block text-sm font-medium text-navy-900">First name</label>
                  <input id="auth-first" autoComplete="given-name" required maxLength={40} value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full min-h-[44px] px-3.5 rounded-lg border border-border-hairline bg-white text-navy-900 text-sm focus:border-accent-orange focus:outline-none" />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="auth-last" className="block text-sm font-medium text-navy-900">Last name</label>
                  <input id="auth-last" autoComplete="family-name" required maxLength={40} value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full min-h-[44px] px-3.5 rounded-lg border border-border-hairline bg-white text-navy-900 text-sm focus:border-accent-orange focus:outline-none" />
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="auth-ward" className="block text-sm font-medium text-navy-900">Where are you from?</label>
                <select id="auth-ward" required value={ward} onChange={(e) => setWard(e.target.value)} className="w-full min-h-[44px] px-3.5 rounded-lg border border-border-hairline bg-white text-navy-900 text-sm focus:border-accent-orange focus:outline-none">
                  <option value="">Choose your ward</option>
                  {WARDS.map((w) => <option key={w} value={w}>{w}</option>)}
                </select>
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-phone" className="block text-sm font-medium text-navy-900">
              Phone number
            </label>
            <input
              id="auth-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              placeholder="e.g. 0712 345 678"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-border-hairline bg-white text-navy-900 font-mono text-sm placeholder:font-sans placeholder:text-slate-400 focus:border-accent-orange focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-sm font-medium text-navy-900">
              {mode === 'signup' ? 'Create a simple password' : mode === 'reset' ? 'New password' : 'Password'}
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              required
              minLength={mode === 'login' ? 1 : 4}
              placeholder={mode === 'login' ? 'Enter your password' : 'At least 4 characters'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-border-hairline bg-white text-navy-900 text-sm placeholder:text-slate-400 focus:border-accent-orange focus:outline-none"
            />
          </div>

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] flex items-center justify-center gap-2 rounded-lg bg-accent-orange hover:bg-accent-orange-hover disabled:opacity-60 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            <span>
              {submitting
                ? 'Please wait...'
                : mode === 'signup'
                  ? `Sign Up & Get +${POINT_RULES.SIGNUP_BONUS} Points`
                  : mode === 'reset'
                    ? 'Reset and start afresh'
                    : 'Log In to My Account'}
            </span>
            {!submitting && <ArrowRight className="w-4 h-4" />}
          </button>

          {mode === 'signup' ? (
            <p className="text-xs text-slate-500 text-center">Keep your password safe. We can't send it to you if you forget it.</p>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode(mode === 'reset' ? 'login' : 'reset');
                setPassword('');
                setError('');
              }}
              className="w-full min-h-[40px] text-sm font-semibold text-navy-900 underline cursor-pointer"
            >
              {mode === 'reset' ? 'Back to log in' : 'Forgot your password?'}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}
