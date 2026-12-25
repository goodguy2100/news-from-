import { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { apiRequest } from '../lib/api.ts';
import { formatDateTime } from '../lib/format.ts';
import { AdminMember, NeedAnswer, NeedSummary } from '../types.ts';

interface Props {
  section: 'needs' | 'members';
  adminToken: string;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

// Quotes every cell, and stops spreadsheet apps from running a cell as a formula.
function cell(value: unknown): string {
  const text = String(value ?? '');
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replace(/"/g, '""')}"`;
}

const TH = 'px-5 py-2.5 font-semibold';
const TD = 'px-5 py-3 text-sm text-slate-700 align-top';

export function AdminPeople({ section, adminToken, onNotify }: Props) {
  const [summary, setSummary] = useState<NeedSummary[]>([]);
  const [answers, setAnswers] = useState<NeedAnswer[]>([]);
  const [members, setMembers] = useState<AdminMember[]>([]);

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<{ summary: NeedSummary[]; answers: NeedAnswer[]; members: AdminMember[] }>(
        '/api/admin/people',
        { token: adminToken },
      );
      setSummary(data.summary);
      setAnswers(data.answers);
      setMembers(data.members);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not load this list.', 'error');
    }
  }, [adminToken, onNotify]);

  useEffect(() => {
    load();
  }, [load]);

  function downloadAnswers() {
    const rows = [
      ['Date', 'Ward', 'Problem', 'Details', 'Done so far', 'Promised but not done'],
      ...answers.map((a) => [a.createdAt, a.ward, a.problem, a.details, a.status, a.promised]),
    ];
    const blob = new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `ward-needs-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function allowReset(member: AdminMember) {
    try {
      await apiRequest(`/api/admin/members/${member.id}/allow-reset`, { method: 'POST', token: adminToken });
      onNotify(`${member.name || member.phone} can now start afresh from any phone, within 24 hours.`, 'success');
      load();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not allow the reset.', 'error');
    }
  }

  if (section === 'members') {
    return (
      <section className="bg-white rounded-2xl border border-border-hairline overflow-hidden">
        <div className="px-5 py-4 border-b border-border-hairline">
          <h2 className="text-base font-bold text-navy-900">Members</h2>
          <p className="text-xs text-slate-500 mt-0.5">Forgot password on a new phone? Check it's really them, then allow a fresh start.</p>
        </div>
        {members.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No members yet.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-navy-50 text-xs text-slate-600"><tr><th className={TH}>Name</th><th className={TH}>Phone</th><th className={TH}>Ward</th><th className={TH}>Points</th><th className={TH}>Password</th></tr></thead>
              <tbody className="divide-y divide-border-hairline">
                {members.map((m) => (
                  <tr key={m.id}>
                    <td className={TD}>{m.name || 'Not given'}</td>
                    <td className={`${TD} font-mono`}>{m.phone}</td>
                    <td className={TD}>{m.ward || 'Not given'}</td>
                    <td className={TD}>{m.points}</td>
                    <td className={TD}>
                      {m.resetAllowed ? 'Reset allowed' : (
                        <button type="button" onClick={() => allowReset(m)} className="min-h-[36px] px-3 rounded-lg border border-border-hairline text-xs font-medium text-navy-900 hover:bg-navy-50 cursor-pointer whitespace-nowrap">Allow reset</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="bg-white rounded-2xl border border-border-hairline overflow-hidden">
      <div className="px-5 py-4 border-b border-border-hairline flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-navy-900">What each ward needs</h2>
          <p className="text-xs text-slate-500 mt-0.5">{answers.length} answers. Each phone counts once per problem in a ward.</p>
        </div>
        <button type="button" disabled={answers.length === 0} onClick={downloadAnswers} className="min-h-[38px] px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-accent-orange disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
          <Download className="w-3.5 h-3.5" /> Download for Excel
        </button>
      </div>
      {summary.length === 0 ? <p className="p-8 text-center text-sm text-slate-500">No answers yet.</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-navy-50 text-xs text-slate-600"><tr><th className={TH}>Ward</th><th className={TH}>Problem</th><th className={TH}>People</th><th className={TH}>Say nothing or only promises</th><th className={TH}>Latest detail</th></tr></thead>
            <tbody className="divide-y divide-border-hairline">
              {summary.map((s) => (
                <tr key={`${s.ward}-${s.problem}`}>
                  <td className={TD}>{s.ward}</td>
                  <td className={`${TD} font-semibold text-navy-900`}>{s.problem}</td>
                  <td className={TD}>{s.people}</td>
                  <td className={TD}>{s.notDone}</td>
                  <td className={TD}>{s.latest}{s.latest && <span className="block text-xs text-slate-400">{formatDateTime(s.latestAt)}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
