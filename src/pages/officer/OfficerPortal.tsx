// Government Officer Portal (/officer/*) scoped strictly to authorized department and jurisdiction.

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, Route, Routes, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Inbox,
  LayoutDashboard,
  RotateCcw,
  User,
  Wrench,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { TrackingTimeline } from '../../components/report/TrackingTimeline';
import {
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Field,
  Input,
  LoadingState,
  Select,
  SeverityText,
  StatusText,
  Textarea,
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { compressReportImage } from '../../lib/image/compress';
import type { CaseEvent, Department, PublicCase } from '../../types/database';

const NAV_ITEMS: PortalNavItem[] = [
  { label: 'Dashboard', to: '/officer', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { label: 'Assigned Reports', to: '/officer/queue', icon: <ClipboardList className="h-4 w-4" /> },
  { label: 'New Reports', to: '/officer/queue?status=assigned', icon: <Inbox className="h-4 w-4" /> },
  { label: 'Pending Inspection', to: '/officer/queue?status=pending_inspection', icon: <Clock className="h-4 w-4" /> },
  { label: 'In Progress', to: '/officer/queue?status=work_started', icon: <Wrench className="h-4 w-4" /> },
  { label: 'Resolved', to: '/officer/queue?status=closed', icon: <CheckCircle2 className="h-4 w-4" /> },
  { label: 'Reopened', to: '/officer/queue?status=reopened', icon: <RotateCcw className="h-4 w-4" /> },
  { label: 'Priority Queue', to: '/officer/queue?sort=priority', icon: <AlertTriangle className="h-4 w-4" /> },
  { label: 'Department Info', to: '/officer/department', icon: <Building2 className="h-4 w-4" /> },
  { label: 'Profile', to: '/officer/profile', icon: <User className="h-4 w-4" /> },
];

function OfficerDashboard() {
  const [summary, setSummary] = useState<{
    department: Department | null;
    stats: Record<string, number>;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void apiRequest<typeof summary>('/api/officer/summary').then((res) => {
      if (res.ok) setSummary(res.data);
      else setError(res.error);
    });
  }, []);

  if (error) return <ErrorBanner message={error} />;
  if (!summary) return <LoadingState label="Loading officer dashboard..." />;

  const cards = [
    { label: 'Assigned Cases', value: summary.stats.total },
    { label: 'New Reports', value: summary.stats.newAssigned },
    { label: 'Pending Inspection', value: summary.stats.pendingInspection },
    { label: 'In Progress', value: summary.stats.inProgress },
    { label: 'Resolved', value: summary.stats.resolved },
    { label: 'Reopened', value: summary.stats.reopened },
    { label: 'Priority (L4–L5)', value: summary.stats.priority },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#14243B]">Officer Dashboard</h2>
        <p className="text-sm text-[#657184]">
          Department: <strong className="text-[#14243B]">{summary.department?.name ?? 'Assigned scope'}</strong>
        </p>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <p className="text-xs font-medium text-[#657184]">{c.label}</p>
            <p className="mt-2 text-3xl font-extrabold text-[#14243B] tabular-nums">{c.value ?? 0}</p>
          </Card>
        ))}
      </div>
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-[#14243B]">Priority Queue</h3>
          <p className="text-sm text-[#657184]">Ranked by documented formula: (severity × 20) + min(daysOpen × 2, 40) + min(support × 3, 30).</p>
        </div>
        <Link to="/officer/queue?sort=priority"><Button>Open Case Queue</Button></Link>
      </Card>
    </div>
  );
}

function OfficerQueue() {
  const [items, setItems] = useState<Array<PublicCase & { priority_score: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('priority');

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (status) params.set('status', status);
    params.set('sort', sort);
    void apiRequest<{ items: typeof items }>(`/api/officer/cases?${params.toString()}`).then((res) => {
      setLoading(false);
      if (res.ok) setItems(res.data.items);
    });
  };

  useEffect(() => { load(); }, [status, sort]);

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-bold text-[#14243B]">Department Case Queue</h2>
      <Card className="grid sm:grid-cols-4 gap-3">
        <Input placeholder="Tracking code, title, area..." value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} />
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="assigned">Department Assigned</option>
          <option value="accepted">Accepted</option>
          <option value="pending_inspection">Pending Inspection</option>
          <option value="inspection">Inspection</option>
          <option value="work_started">Work Started</option>
          <option value="citizen_verification">Citizen Verification</option>
          <option value="reopened">Reopened</option>
          <option value="closed">Closed</option>
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="priority">Sort by Priority</option>
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
        </Select>
        <Button variant="navy" onClick={load}>Filter</Button>
      </Card>

      {loading ? <LoadingState /> : items.length === 0 ? (
        <EmptyState title="No cases in your queue" description="Assigned reports matching your verified department and jurisdiction will appear here." />
      ) : (
        <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E2E7EE] text-xs text-[#657184]">
              <tr>
                <th className="px-4 py-3 font-semibold">Tracking ID</th>
                <th className="px-4 py-3 font-semibold">Issue</th>
                <th className="px-4 py-3 font-semibold">Location</th>
                <th className="px-4 py-3 font-semibold">Severity</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F3F7]">
              {items.map((r) => (
                <tr key={r.id} className="hover:bg-[#F4F6F8]/60">
                  <td className="px-4 py-3 font-mono text-xs">
                    <Link to={`/officer/cases/${r.id}`} className="font-semibold text-[#F47721] hover:underline">{r.tracking_code}</Link>
                  </td>
                  <td className="px-4 py-3 font-medium text-[#14243B]">{r.title}</td>
                  <td className="px-4 py-3 text-[#657184]">{r.area_name}, {r.city_name}</td>
                  <td className="px-4 py-3"><SeverityText level={r.severity} /></td>
                  <td className="px-4 py-3"><StatusText status={r.status} /></td>
                  <td className="px-4 py-3 text-right font-mono text-xs font-semibold tabular-nums">{r.priority_score.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function OfficerCaseDetail() {
  const { id } = useParams();
  const [detail, setDetail] = useState<{ case: PublicCase; events: CaseEvent[]; inspectionNotes: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [nextStatus, setNextStatus] = useState('accepted');
  const [remarks, setRemarks] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [flagReason, setFlagReason] = useState('');
  const [busy, setBusy] = useState(false);
  const repairRef = useRef<HTMLInputElement>(null);

  const load = () => {
    void apiRequest<typeof detail>(`/api/officer/cases/${id}`).then((res) => {
      if (res.ok) setDetail(res.data);
      else setError(res.error);
    });
  };

  useEffect(() => { load(); }, [id]);

  const handleStatusUpdate = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setError(null); setMsg(null);
    const res = await apiRequest(`/api/officer/cases/${id}/status`, {
      method: 'POST',
      body: JSON.stringify({ status: nextStatus, remarks, is_internal: isInternal }),
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setRemarks('');
    setMsg('Case status updated and logged to audit history.');
    load();
  };

  const handleRepairUpload = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setError(null); setMsg(null);
    try {
      const { file: compressed, dataUrl } = await compressReportImage(file);
      const res = await apiRequest(`/api/officer/cases/${id}/repair-evidence`, {
        method: 'POST',
        body: JSON.stringify({ imageBase64: dataUrl, mimeType: compressed.type || 'image/jpeg', remarks }),
      });
      if (!res.ok) setError(res.error);
      else {
        setMsg('After-repair evidence uploaded and sent for citizen verification (7-day window).');
        load();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleFlagRouting = async () => {
    setBusy(true); setError(null); setMsg(null);
    const res = await apiRequest(`/api/officer/cases/${id}/flag-routing`, {
      method: 'POST',
      body: JSON.stringify({ reason: flagReason }),
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setMsg('Case flagged as Needs Routing for administrator review.');
    setFlagReason('');
  };

  if (error && !detail) return <ErrorBanner message={error} />;
  if (!detail) return <LoadingState />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs font-semibold text-[#657184]">{detail.case.tracking_code}</p>
          <h2 className="text-2xl font-bold text-[#14243B]">{detail.case.title}</h2>
          <p className="text-sm text-[#657184]">{detail.case.category_name} · {detail.case.area_name}, {detail.case.city_name} · {detail.case.support_count} supporters</p>
        </div>
        <div className="text-right"><StatusText status={detail.case.status} /><div><SeverityText level={detail.case.severity} /></div></div>
      </div>

      {error && <ErrorBanner message={error} />}
      {msg && <p className="text-sm font-medium text-[#218653]">{msg}</p>}

      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <h3 className="text-base font-bold text-[#14243B]">Before & After Evidence</h3>
          <div className="grid grid-cols-2 gap-3">
            {detail.case.primary_photo_path ? (
              <img src={detail.case.primary_photo_path} alt="Before repair" referrerPolicy="no-referrer" className="h-48 w-full rounded-lg object-cover border border-[#E2E7EE]" />
            ) : <div className="h-48 rounded-lg bg-[#F4F6F8] flex items-center justify-center text-xs text-[#657184]">No report photo</div>}
            {detail.case.repair_photo_path ? (
              <img src={detail.case.repair_photo_path} alt="After repair" referrerPolicy="no-referrer" className="h-48 w-full rounded-lg object-cover border border-[#E2E7EE]" />
            ) : <div className="h-48 rounded-lg bg-[#F4F6F8] flex items-center justify-center text-xs text-[#657184]">Repair photo required</div>}
          </div>
          <input ref={repairRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => void handleRepairUpload(e.target.files?.[0])} />
          <Button size="sm" loading={busy} onClick={() => repairRef.current?.click()}>Upload After-Repair Evidence & Request Verification</Button>
          <p className="text-xs text-[#657184]">Mandatory before marking a case completed. JPEG/PNG/WebP max 5 MB.</p>
        </Card>

        <Card className="space-y-4">
          <h3 className="text-base font-bold text-[#14243B]">Update Status & Remarks</h3>
          <form onSubmit={handleStatusUpdate} className="space-y-3">
            <Field label="Next Status">
              <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                <option value="accepted">Accepted</option>
                <option value="pending_inspection">Pending Inspection</option>
                <option value="inspection">Inspection</option>
                <option value="work_started">Work Started</option>
                <option value="repair_completed">Repair Completed (photo required)</option>
              </Select>
            </Field>
            <Field label="Remarks">
              <Textarea rows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Progress note or inspection summary..." />
            </Field>
            <label className="inline-flex items-center gap-2 text-xs text-[#657184]">
              <input type="checkbox" checked={isInternal} onChange={(e) => setIsInternal(e.target.checked)} className="accent-[#F47721]" />
              Internal remark (hidden from citizens & public timeline)
            </label>
            <Button type="submit" loading={busy}>Apply Status Update</Button>
          </form>

          <div className="border-t border-[#E2E7EE] pt-3 space-y-2">
            <p className="text-xs font-semibold text-[#14243B]">Incorrect Department?</p>
            <div className="flex gap-2">
              <Input value={flagReason} onChange={(e) => setFlagReason(e.target.value)} placeholder="Reason for Needs Routing..." />
              <Button type="button" size="sm" variant="danger" loading={busy} disabled={flagReason.trim().length < 5} onClick={() => void handleFlagRouting()}>
                Flag Routing
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Card>
        <TrackingTimeline currentStatus={detail.case.status} events={detail.events} />
      </Card>
    </div>
  );
}

function OfficerDepartment() {
  const { profile } = useAuth();
  return (
    <Card className="space-y-2 max-w-xl">
      <h2 className="text-xl font-bold text-[#14243B]">Assigned Department & Jurisdiction</h2>
      <p className="text-sm text-[#657184]">Department ID: <span className="font-mono text-[#14243B]">{profile?.department_id ?? 'Not assigned'}</span></p>
      <p className="text-sm text-[#657184]">Officer verification: <strong className="text-[#14243B]">{profile?.officer_verified ? 'Verified by Administrator' : 'Pending'}</strong></p>
    </Card>
  );
}

export function OfficerPortal() {
  return (
    <PortalLayout portalTitle="Government Officer Portal" navItems={NAV_ITEMS}>
      <Routes>
        <Route index element={<OfficerDashboard />} />
        <Route path="queue" element={<OfficerQueue />} />
        <Route path="cases/:id" element={<OfficerCaseDetail />} />
        <Route path="department" element={<OfficerDepartment />} />
        <Route path="profile" element={<OfficerDepartment />} />
      </Routes>
    </PortalLayout>
  );
}
