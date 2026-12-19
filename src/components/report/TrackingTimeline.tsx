// Displays the 8-stage civic report tracking timeline and event history from real database records.

import { Check } from 'lucide-react';
import { EIGHT_STAGE_TIMELINE, STATUS_META } from '../../lib/constants/civic';
import type { CaseEvent, CaseStatus } from '../../types/database';

export function TrackingTimeline({
  currentStatus,
  events,
}: {
  currentStatus: CaseStatus;
  events: CaseEvent[];
}) {
  const stageIndex = STATUS_META[currentStatus]?.stageIndex ?? 0;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {EIGHT_STAGE_TIMELINE.map((label, idx) => {
          const completed = idx < stageIndex || (idx === 7 && (currentStatus === 'closed' || currentStatus === 'closed_without_citizen_confirmation'));
          const active = idx === stageIndex && !completed;
          return (
            <div key={label} className="flex flex-col items-start gap-1.5">
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold border ${
                  completed
                    ? 'bg-[#218653] border-[#218653] text-white'
                    : active
                    ? 'bg-[#F47721] border-[#F47721] text-white'
                    : 'bg-white border-[#D4DCE6] text-[#657184]'
                }`}
              >
                {completed ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : idx + 1}
              </div>
              <span className={`text-xs leading-tight ${active || completed ? 'font-semibold text-[#14243B]' : 'text-[#657184]'}`}>
                {label}
              </span>
            </div>
          );
        })}
      </div>

      <div className="border-t border-[#E2E7EE] pt-4 space-y-3">
        <h3 className="text-sm font-semibold text-[#14243B]">Status History</h3>
        {events.length === 0 ? (
          <p className="text-sm text-[#657184]">No timeline events recorded yet.</p>
        ) : (
          <ol className="space-y-3">
            {events.map((ev) => (
              <li key={ev.id} className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1 border-b border-[#F0F3F7] pb-3 last:border-0">
                <div>
                  <p className="text-sm font-medium text-[#14243B]">
                    {STATUS_META[ev.new_status as CaseStatus]?.label ?? ev.new_status.replace(/_/g, ' ')}
                    {ev.is_internal && <span className="ml-2 text-xs font-semibold text-[#9C6A0B]">Internal Note</span>}
                  </p>
                  {ev.remarks && <p className="text-sm text-[#657184] mt-0.5">{ev.remarks}</p>}
                </div>
                <div className="text-xs text-[#657184] tabular-nums shrink-0">
                  {ev.actor_role} · {new Date(ev.created_at).toLocaleString()}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}
