// Shared Track a Report lookup view showing 8-stage timeline, photos, and privacy-safe community actions.

import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CivicLensLogo } from '../../components/brand/CivicLensLogo';
import { CommunityActions } from '../../components/community/CommunityActions';
import { TrackingTimeline } from '../../components/report/TrackingTimeline';
import { Button, Card, ErrorBanner, Input, LoadingState, SeverityText, StatusText } from '../../components/ui/Primitives';
import { apiRequest } from '../../lib/api';
import { getClosureLabel } from '../../lib/logic/verification';
import type { CaseEvent, PublicCase } from '../../types/database';

interface TrackResponse {
  case: PublicCase;
  events: CaseEvent[];
  isOwnerOrStaff: boolean;
  verificationDueAt?: string | null;
}

export function TrackReportPanel({ basePath = '/track' }: { basePath?: string }) {
  const { trackingCode } = useParams();
  const navigate = useNavigate();
  const [inputCode, setInputCode] = useState(trackingCode ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TrackResponse | null>(null);

  useEffect(() => {
    if (!trackingCode) return;
    setInputCode(trackingCode);
    setLoading(true);
    setError(null);
    void apiRequest<TrackResponse>(`/api/track/${encodeURIComponent(trackingCode)}`).then((res) => {
      setLoading(false);
      if (!res.ok) {
        setResult(null);
        setError(res.error);
      } else {
        setResult(res.data);
      }
    });
  }, [trackingCode]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = inputCode.trim().toUpperCase();
    if (cleaned) navigate(`${basePath}/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="space-y-6">
      <Card>
        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
          <Input
            value={inputCode}
            onChange={(e) => setInputCode(e.target.value)}
            placeholder="Enter tracking code (e.g. CL-ISB-2026-000123)"
            aria-label="Tracking code"
          />
          <Button type="submit">Track Report</Button>
        </form>
      </Card>

      {loading && <LoadingState label="Looking up tracking code..." />}
      {error && <ErrorBanner message={error} />}

      {result && (
        <div className="space-y-6">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold text-[#657184]">{result.case.tracking_code}</p>
                <h2 className="mt-1 text-xl font-bold text-[#14243B]">{result.case.title}</h2>
                <p className="mt-1 text-sm text-[#657184]">
                  {result.case.category_name} · {result.case.area_name}, {result.case.city_name}
                  {result.case.department_name ? ` · ${result.case.department_name}` : ' · Needs Routing'}
                </p>
              </div>
              <div className="text-right space-y-1">
                <StatusText status={result.case.status} />
                <div><SeverityText level={result.case.severity} /></div>
              </div>
            </div>

            <p className="text-sm text-[#14243B] leading-relaxed">{result.case.description}</p>
            <p className="text-xs text-[#657184]">
              Submitted {new Date(result.case.created_at).toLocaleString()} ·{' '}
              {result.case.is_anonymous ? 'Reported anonymously' : 'Public civic report'}
              {result.case.closure_reason ? ` · Outcome: ${getClosureLabel(result.case.closure_reason)}` : ''}
            </p>

            {(result.case.primary_photo_path || result.case.repair_photo_path) && (
              <div className="grid sm:grid-cols-2 gap-4 pt-2">
                {result.case.primary_photo_path && (
                  <figure className="space-y-1.5">
                    <img
                      src={result.case.primary_photo_path}
                      alt="Reported civic issue"
                      referrerPolicy="no-referrer"
                      className="h-56 w-full rounded-lg object-cover border border-[#E2E7EE]"
                    />
                    <figcaption className="text-xs text-[#657184]">Before repair (reported photo)</figcaption>
                  </figure>
                )}
                {result.case.repair_photo_path && (
                  <figure className="space-y-1.5">
                    <img
                      src={result.case.repair_photo_path}
                      alt="After-repair evidence"
                      referrerPolicy="no-referrer"
                      className="h-56 w-full rounded-lg object-cover border border-[#E2E7EE]"
                    />
                    <figcaption className="text-xs text-[#657184]">After repair (officer evidence)</figcaption>
                  </figure>
                )}
              </div>
            )}

            {result.isOwnerOrStaff && result.case.status === 'citizen_verification' && (
              <div className="pt-2">
                <Link to={`/citizen/verify/${result.case.id}`}>
                  <Button size="sm">Review & Verify Repair</Button>
                </Link>
              </div>
            )}
          </Card>

          <Card>
            <h3 className="text-base font-bold text-[#14243B] mb-4">Eight-Stage Progress Timeline</h3>
            <TrackingTimeline currentStatus={result.case.status} events={result.events} />
          </Card>

          <Card>
            <CommunityActions
              caseId={result.case.id}
              initialSupportCount={result.case.support_count}
              initialConfirmationCount={result.case.confirmation_count}
            />
          </Card>
        </div>
      )}
    </div>
  );
}

export function TrackPublicPage() {
  return (
    <div className="min-h-screen bg-[#F4F6F8]">
      <header className="bg-white border-b border-[#E2E7EE]">
        <div className="max-w-[1040px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/"><CivicLensLogo variant="compact" /></Link>
          <Link to="/login"><Button size="sm" variant="secondary">Sign In</Button></Link>
        </div>
      </header>
      <main className="max-w-[1040px] mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#14243B]">Track a Report</h1>
          <p className="mt-1 text-sm text-[#657184]">Public view shows approved report status and timeline without revealing private citizen details.</p>
        </div>
        <TrackReportPanel basePath="/track" />
      </main>
    </div>
  );
}
