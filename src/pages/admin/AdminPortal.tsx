// Administrator Portal (/admin/*) with all 16 management sections, Recharts analytics, and audit logs.

import { useEffect, useState, type FormEvent } from 'react';
import { Route, Routes } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  ClipboardList,
  FolderKanban,
  GitBranch,
  History,
  LayoutDashboard,
  Map as MapIcon,
  Megaphone,
  Newspaper,
  Settings,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { CivicMap } from '../../components/map/CivicMap';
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
import { apiRequest } from '../../lib/api';
import type { AreaFactualMetrics } from '../../lib/logic/infrastructureHealth';
import { SOURCE_BADGES, type Department, type Profile, type PublicCase, type ReferenceData } from '../../types/database';

const NAV_ITEMS: PortalNavItem[] = [
  { label: 'Overview', to: '/admin', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
  { label: 'All Reports', to: '/admin/reports', icon: <ClipboardList className="h-4 w-4" /> },
  { label: 'Citizens', to: '/admin/citizens', icon: <Users className="h-4 w-4" /> },
  { label: 'Officers', to: '/admin/officers', icon: <UserCheck className="h-4 w-4" /> },
  { label: 'Departments', to: '/admin/departments', icon: <Building2 className="h-4 w-4" /> },
  { label: 'Routing Rules', to: '/admin/routing-rules', icon: <GitBranch className="h-4 w-4" /> },
  { label: 'Categories', to: '/admin/categories', icon: <FolderKanban className="h-4 w-4" /> },
  { label: 'Live Map', to: '/admin/map', icon: <MapIcon className="h-4 w-4" /> },
  { label: 'Moderation', to: '/admin/moderation', icon: <ShieldAlert className="h-4 w-4" /> },
  { label: 'News & Articles', to: '/admin/articles', icon: <Newspaper className="h-4 w-4" /> },
  { label: 'Announcements', to: '/admin/announcements', icon: <Megaphone className="h-4 w-4" /> },
  { label: 'Notifications', to: '/admin/notifications', icon: <Bell className="h-4 w-4" /> },
  { label: 'Infrastructure Health', to: '/admin/health', icon: <Activity className="h-4 w-4" /> },
  { label: 'Analytics', to: '/admin/analytics', icon: <BarChart3 className="h-4 w-4" /> },
  { label: 'Audit Logs', to: '/admin/audit-logs', icon: <History className="h-4 w-4" /> },
  { label: 'Settings', to: '/admin/settings', icon: <Settings className="h-4 w-4" /> },
];

function AdminOverview() {
  const [data, setData] = useState<{ stats: Record<string, number>; recentActivity: Array<{ id: string; action: string; actor_role: string; target_table: string; created_at: string }> } | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    void apiRequest<typeof data>('/api/admin/overview').then((res) => {
      if (res.ok) setData(res.data);
      else setErr(res.error);
    });
  }, []);

  if (err) return <ErrorBanner message={err} />;
  if (!data) return <LoadingState label="Loading admin overview..." />;

  const metrics = [
    ['Total Reports', data.stats.totalReports],
    ['Open Cases', data.stats.openCases],
    ['Resolved Cases', data.stats.resolvedCases],
    ['Reopened Cases', data.stats.reopenedCases],
    ['Needs Routing', data.stats.pendingRouting],
    ['Active Citizens', data.stats.activeCitizens],
    ['Registered Officers', data.stats.registeredOfficers],
    ['Pending Moderation', data.stats.pendingModeration],
  ];

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-[#14243B]">Administrator Overview</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {metrics.map(([label, val]) => (
          <Card key={String(label)}>
            <p className="text-xs font-medium text-[#657184]">{label}</p>
            <p className="mt-2 text-3xl font-extrabold text-[#14243B] tabular-nums">{val ?? 0}</p>
          </Card>
        ))}
      </div>
      <Card>
        <h3 className="text-base font-bold text-[#14243B] mb-3">Recent Audit Activity</h3>
        {data.recentActivity.length === 0 ? (
          <p className="text-sm text-[#657184]">No administrative actions logged yet.</p>
        ) : (
          <ul className="divide-y divide-[#F0F3F7] text-sm">
            {data.recentActivity.map((a) => (
              <li key={a.id} className="py-2 flex items-center justify-between gap-4">
                <span><strong className="text-[#14243B]">{a.action}</strong> <span className="text-[#657184]">on {a.target_table} ({a.actor_role})</span></span>
                <span className="text-xs text-[#657184] tabular-nums">{new Date(a.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function AdminReports() {
  const [items, setItems] = useState<PublicCase[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [r, d] = await Promise.all([
      apiRequest<{ items: PublicCase[] }>('/api/admin/reports'),
      apiRequest<{ items: Department[] }>('/api/admin/departments'),
    ]);
    setLoading(false);
    if (r.ok) setItems(r.data.items);
    if (d.ok) setDepartments(d.data.items);
  };

  useEffect(() => { void load(); }, []);

  const assignDept = async (caseId: string, deptId: string) => {
    const res = await apiRequest(`/api/admin/reports/${caseId}/assign`, { method: 'POST', body: JSON.stringify({ department_id: deptId }) });
    if (res.ok) { setMsg('Department assigned and recorded in audit log.'); void load(); }
  };

  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-[#14243B]">All Reports</h2>
      {msg && <p className="text-sm font-medium text-[#218653]">{msg}</p>}
      {loading ? <LoadingState /> : items.length === 0 ? <EmptyState title="No reports yet" description="Reports submitted by citizens appear here for platform oversight and routing." /> : (
        <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E2E7EE] text-xs text-[#657184]">
              <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Title</th><th className="px-4 py-3">Severity</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">Assign Dept</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F0F3F7]">
              {items.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-mono text-xs">{r.tracking_code}</td>
                  <td className="px-4 py-3 font-medium text-[#14243B]">{r.title}</td>
                  <td className="px-4 py-3"><SeverityText level={r.severity} /></td>
                  <td className="px-4 py-3"><StatusText status={r.status} /></td>
                  <td className="px-4 py-3">
                    <Select value={r.department_id ?? ''} onChange={(e) => e.target.value && void assignDept(r.id, e.target.value)}>
                      <option value="">Needs Routing</option>
                      {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </Select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AdminUsers({ role }: { role: 'citizen' | 'officer' }) {
  const [users, setUsers] = useState<Profile[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [deptId, setDeptId] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    const [u, d] = await Promise.all([
      apiRequest<{ items: Profile[] }>(`/api/admin/users?role=${role}`),
      apiRequest<{ items: Department[] }>('/api/admin/departments'),
    ]);
    if (u.ok) setUsers(u.data.items);
    if (d.ok) setDepartments(d.data.items);
  };
  useEffect(() => { void load(); }, [role]);

  const inviteOfficer = async (e: FormEvent) => {
    e.preventDefault(); setErr(null); setMsg(null);
    const res = await apiRequest('/api/admin/officers/invite', { method: 'POST', body: JSON.stringify({ email, full_name: fullName, department_id: deptId }) });
    if (!res.ok) return setErr(res.error);
    setMsg('Officer invited securely through Supabase Auth.'); setEmail(''); setFullName(''); void load();
  };

  const toggleStatus = async (u: Profile) => {
    const next = u.account_status === 'active' ? 'suspended' : 'active';
    const res = await apiRequest(`/api/admin/users/${u.id}/status`, { method: 'PATCH', body: JSON.stringify({ account_status: next, reason: `Admin changed account status to ${next}` }) });
    if (res.ok) void load();
  };

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-bold text-[#14243B]">{role === 'officer' ? 'Government Officers' : 'Citizens Directory'}</h2>
      {err && <ErrorBanner message={err} />}
      {msg && <p className="text-sm font-medium text-[#218653]">{msg}</p>}
      {role === 'officer' && (
        <Card>
          <form onSubmit={inviteOfficer} className="grid sm:grid-cols-4 gap-3 items-end">
            <Field label="Full Name"><Input value={fullName} onChange={(e) => setFullName(e.target.value)} required /></Field>
            <Field label="Email"><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
            <Field label="Department">
              <Select value={deptId} onChange={(e) => setDeptId(e.target.value)} required>
                <option value="">Select department</option>
                {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
            <Button type="submit">Invite Officer</Button>
          </form>
        </Card>
      )}
      {users.length === 0 ? <EmptyState title={`No ${role} accounts found`} description="Accounts appear here once registered or invited via Supabase Auth." /> : (
        <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E2E7EE] text-xs text-[#657184]"><tr><th className="px-4 py-3">Name</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Action</th></tr></thead>
            <tbody className="divide-y divide-[#F0F3F7]">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium text-[#14243B]">{u.full_name}</td>
                  <td className="px-4 py-3 text-[#657184]">{u.email}</td>
                  <td className="px-4 py-3 text-xs font-semibold capitalize">{u.account_status}</td>
                  <td className="px-4 py-3 text-right"><Button size="sm" variant="secondary" onClick={() => void toggleStatus(u)}>{u.account_status === 'active' ? 'Suspend' : 'Restore'}</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AdminDepartments() {
  const [items, setItems] = useState<Department[]>([]);
  const [code, setCode] = useState(''); const [name, setName] = useState(''); const [desc, setDesc] = useState('');
  const load = () => void apiRequest<{ items: Department[] }>('/api/admin/departments').then((r) => r.ok && setItems(r.data.items));
  useEffect(() => { load(); }, []);
  const add = async (e: FormEvent) => {
    e.preventDefault();
    const r = await apiRequest('/api/admin/departments', { method: 'POST', body: JSON.stringify({ code, name, description: desc }) });
    if (r.ok) { setCode(''); setName(''); setDesc(''); load(); }
  };
  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-bold text-[#14243B]">Departments</h2>
      <Card><form onSubmit={add} className="grid sm:grid-cols-4 gap-3 items-end">
        <Field label="Code"><Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. CDA_ROADS" required /></Field>
        <Field label="Name"><Input value={name} onChange={(e) => setName(e.target.value)} required /></Field>
        <Field label="Description"><Input value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
        <Button type="submit">Add Department</Button>
      </form></Card>
      <div className="grid md:grid-cols-2 gap-4">{items.map((d) => <Card key={d.id}><p className="font-mono text-xs text-[#657184]">{d.code}</p><h3 className="font-bold text-[#14243B]">{d.name}</h3><p className="text-sm text-[#657184]">{d.description}</p></Card>)}</div>
    </div>
  );
}

function AdminRoutingRules() {
  const [rules, setRules] = useState<Array<{ id: string; priority: number; cities?: { name: string }; areas?: { name: string } | null; categories?: { name: string }; departments?: { name: string } }>>([]);
  useEffect(() => { void apiRequest<{ items: typeof rules }>('/api/admin/routing-rules').then((r) => r.ok && setRules(r.data.items)); }, []);
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-[#14243B]">Routing Rules</h2>
      <p className="text-sm text-[#657184]">Area-specific rules override city-wide rules. Unmatched reports fall back to Needs Routing.</p>
      {rules.length === 0 ? <EmptyState title="No routing rules configured" description="Run supabase/seed.sql to load default city-wide rules." /> : (
        <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left"><thead className="border-b border-[#E2E7EE] text-xs text-[#657184]"><tr><th className="px-4 py-3">City</th><th className="px-4 py-3">Area</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Department</th><th className="px-4 py-3 text-right">Priority</th></tr></thead>
            <tbody className="divide-y divide-[#F0F3F7]">{rules.map((r) => <tr key={r.id}><td className="px-4 py-3">{r.cities?.name}</td><td className="px-4 py-3 text-[#657184]">{r.areas?.name ?? 'All areas'}</td><td className="px-4 py-3">{r.categories?.name}</td><td className="px-4 py-3 font-medium">{r.departments?.name}</td><td className="px-4 py-3 text-right font-mono tabular-nums">{r.priority}</td></tr>)}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function AdminCategories() {
  const [refData, setRefData] = useState<ReferenceData | null>(null);
  const load = () => void apiRequest<ReferenceData>('/api/reference').then((r) => r.ok && setRefData(r.data));
  useEffect(() => { load(); }, []);
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-[#14243B]">Civic Issue Categories (11)</h2>
      <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-x-auto">
        <table className="w-full text-sm text-left"><thead className="border-b border-[#E2E7EE] text-xs text-[#657184]"><tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Name</th><th className="px-4 py-3">Min Severity</th><th className="px-4 py-3">Duplicate Radius</th></tr></thead>
          <tbody className="divide-y divide-[#F0F3F7]">{(refData?.categories ?? []).map((c) => <tr key={c.id}><td className="px-4 py-3 font-mono text-xs">{c.code}</td><td className="px-4 py-3 font-medium">{c.name}</td><td className="px-4 py-3"><SeverityText level={c.min_severity} /></td><td className="px-4 py-3 tabular-nums">{c.duplicate_radius_m} m</td></tr>)}</tbody>
        </table>
      </div>
    </div>
  );
}

function AdminModeration() {
  const [data, setData] = useState<{ abuseReports: Array<{ id: string; reason_type: string; details: string; moderation_status: string; cases?: { tracking_code: string; title: string } }> }>({ abuseReports: [] });
  const load = () => void apiRequest<typeof data>('/api/admin/moderation').then((r) => r.ok && setData(r.data));
  useEffect(() => { load(); }, []);
  const decide = async (id: string, moderation_status: 'dismissed' | 'confirmed' | 'escalated') => {
    await apiRequest(`/api/admin/moderation/${id}`, { method: 'PATCH', body: JSON.stringify({ moderation_status, moderation_reason: `Marked ${moderation_status} by admin.` }) });
    load();
  };
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-[#14243B]">Moderation Queue</h2>
      {data.abuseReports.length === 0 ? <EmptyState title="No pending moderation flags" description="Abuse reports submitted by citizens appear here for manual administrator review." /> : data.abuseReports.map((a) => (
        <Card key={a.id} className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="font-mono text-xs text-[#657184]">{a.cases?.tracking_code} · {a.reason_type}</p><p className="font-semibold text-[#14243B]">{a.cases?.title}</p><p className="text-xs text-[#657184]">{a.details}</p></div>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => void decide(a.id, 'dismissed')}>Dismiss</Button>
            <Button size="sm" variant="navy" onClick={() => void decide(a.id, 'confirmed')}>Confirm</Button>
            <Button size="sm" variant="danger" onClick={() => void decide(a.id, 'escalated')}>Escalate</Button>
          </div>
        </Card>
      ))}
    </div>
  );
}

function AdminContent({ type }: { type: 'articles' | 'announcements' }) {
  const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [badge, setBadge] = useState<string>(SOURCE_BADGES[1]); const [msg, setMsg] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const url = type === 'articles' ? '/api/admin/articles' : '/api/admin/announcements';
    const payload = type === 'articles' ? { headline: title, description: body, article_category: 'Infrastructure', source_badge: badge, status: 'published' } : { title, body, source_badge: badge, status: 'published' };
    const r = await apiRequest(url, { method: 'POST', body: JSON.stringify(payload) });
    if (r.ok) { setTitle(''); setBody(''); setMsg(`Published ${type === 'articles' ? 'article' : 'announcement'}.`); }
  };
  return (
    <div className="space-y-5 max-w-2xl">
      <h2 className="text-2xl font-bold text-[#14243B]">{type === 'articles' ? 'News & Articles' : 'Public Announcements'}</h2>
      {msg && <p className="text-sm font-medium text-[#218653]">{msg}</p>}
      <Card><form onSubmit={submit} className="space-y-3">
        <Field label={type === 'articles' ? 'Headline' : 'Title'}><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></Field>
        <Field label="Source Verification Badge">
          <Select value={badge} onChange={(e) => setBadge(e.target.value)}>{SOURCE_BADGES.map((b) => <option key={b} value={b}>{b}</option>)}</Select>
        </Field>
        <Field label="Content"><Textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} required /></Field>
        <Button type="submit">Publish</Button>
      </form></Card>
    </div>
  );
}

function AdminAnalytics({ healthOnly = false }: { healthOnly?: boolean }) {
  const [data, setData] = useState<{
    totalCases: number;
    avgResolutionHours: number | null;
    byCategory: Array<{ name: string; count: number }>;
    byCity: Array<{ name: string; count: number }>;
    areaHealthMetrics: AreaFactualMetrics[];
  } | null>(null);

  useEffect(() => { void apiRequest<typeof data>('/api/admin/analytics').then((r) => r.ok && setData(r.data)); }, []);
  if (!data) return <LoadingState label="Computing analytics from database..." />;

  if (healthOnly) {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-2xl font-bold text-[#14243B]">Infrastructure Health (Factual Metrics)</h2>
          <p className="text-sm text-[#657184]">Raw area-level counts, average severity, days open, and recurring categories. No unapproved composite health-score formula is invented here.</p>
        </div>
        {data.areaHealthMetrics.length === 0 ? <EmptyState title="No area data yet" description="Metrics compute strictly from real civic cases in Supabase." /> : (
          <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left"><thead className="border-b border-[#E2E7EE] text-xs text-[#657184]"><tr><th className="px-4 py-3">Area</th><th className="px-4 py-3">Total</th><th className="px-4 py-3">Open</th><th className="px-4 py-3">Avg Severity</th><th className="px-4 py-3">Avg Days Open</th><th className="px-4 py-3">Top Category</th></tr></thead>
              <tbody className="divide-y divide-[#F0F3F7]">{data.areaHealthMetrics.map((m) => <tr key={m.areaId}><td className="px-4 py-3 font-medium">{m.areaName}, {m.cityName}</td><td className="px-4 py-3 tabular-nums">{m.totalReports}</td><td className="px-4 py-3 tabular-nums">{m.openReports}</td><td className="px-4 py-3 tabular-nums">{m.avgSeverity}</td><td className="px-4 py-3 tabular-nums">{m.avgDaysOpen}</td><td className="px-4 py-3 text-[#657184]">{m.topRecurringCategory}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-[#14243B]">Analytics (Real Database Records)</h2>
        <p className="text-sm text-[#657184] tabular-nums">Total: <strong>{data.totalCases}</strong> · Avg resolution: <strong>{data.avgResolutionHours !== null ? `${data.avgResolutionHours} hrs` : 'N/A'}</strong></p>
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="h-80">
          <h3 className="text-sm font-bold text-[#14243B] mb-3">Reports by Category</h3>
          <ResponsiveContainer width="100%" height="90%"><BarChart data={data.byCategory}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" tick={{ fontSize: 10 }} /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#F47721" /></BarChart></ResponsiveContainer>
        </Card>
        <Card className="h-80">
          <h3 className="text-sm font-bold text-[#14243B] mb-3">Reports by City</h3>
          <ResponsiveContainer width="100%" height="90%"><BarChart data={data.byCity}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip /><Bar dataKey="count" fill="#14243B" /></BarChart></ResponsiveContainer>
        </Card>
      </div>
    </div>
  );
}

function AdminAuditLogs() {
  const [logs, setLogs] = useState<Array<{ id: string; action: string; actor_role: string; target_table: string; target_id: string | null; created_at: string }>>([]);
  useEffect(() => { void apiRequest<{ items: typeof logs }>('/api/admin/audit-logs').then((r) => r.ok && setLogs(r.data.items)); }, []);
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-[#14243B]">Audit Logs (Append-Only)</h2>
      {logs.length === 0 ? <EmptyState title="No audit logs yet" description="Sensitive officer and administrator mutations are recorded automatically." /> : (
        <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-x-auto"><table className="w-full text-sm text-left"><thead className="border-b border-[#E2E7EE] text-xs text-[#657184]"><tr><th className="px-4 py-3">Action</th><th className="px-4 py-3">Role</th><th className="px-4 py-3">Target</th><th className="px-4 py-3 text-right">Timestamp</th></tr></thead>
          <tbody className="divide-y divide-[#F0F3F7]">{logs.map((l) => <tr key={l.id}><td className="px-4 py-3 font-medium">{l.action}</td><td className="px-4 py-3 text-[#657184]">{l.actor_role}</td><td className="px-4 py-3 font-mono text-xs">{l.target_table}</td><td className="px-4 py-3 text-right text-xs text-[#657184] tabular-nums">{new Date(l.created_at).toLocaleString()}</td></tr>)}</tbody>
        </table></div>
      )}
    </div>
  );
}

function AdminSettings() {
  const [settings, setSettings] = useState<Array<{ key: string; value: unknown; description: string }>>([]);
  const [sweepMsg, setSweepMsg] = useState<string | null>(null);
  useEffect(() => { void apiRequest<{ items: typeof settings }>('/api/admin/settings').then((r) => r.ok && setSettings(r.data.items)); }, []);
  const runSweep = async () => {
    const r = await apiRequest<{ closedCount: number }>('/api/admin/run-verification-sweep', { method: 'POST' });
    if (r.ok) setSweepMsg(`Verification sweep complete: ${r.data.closedCount} expired case(s) closed without citizen confirmation.`);
  };
  return (
    <div className="space-y-5 max-w-2xl">
      <h2 className="text-2xl font-bold text-[#14243B]">System Settings</h2>
      <p className="text-sm text-[#657184]">Non-secret application configuration only. API keys and Supabase service-role credentials are never shown here.</p>
      <Card className="space-y-3">{settings.map((s) => <div key={s.key} className="border-b border-[#F0F3F7] pb-2 last:border-0"><p className="font-mono text-xs font-semibold text-[#14243B]">{s.key} = {JSON.stringify(s.value)}</p><p className="text-xs text-[#657184]">{s.description}</p></div>)}</Card>
      <Card className="space-y-2"><h3 className="text-sm font-bold text-[#14243B]">7-Day Verification Closure Rule</h3><p className="text-xs text-[#657184]">Run manually or wire to Supabase pg_cron to close unverified cases older than 7 days.</p>{sweepMsg && <p className="text-xs text-[#218653]">{sweepMsg}</p>}<Button size="sm" variant="navy" onClick={() => void runSweep()}>Run Verification Sweep Now</Button></Card>
    </div>
  );
}

function AdminMap() {
  const [markers, setMarkers] = useState<PublicCase[]>([]);
  useEffect(() => { void apiRequest<{ markers: PublicCase[] }>('/api/public/map-markers').then((r) => r.ok && setMarkers(r.data.markers)); }, []);
  return <div className="space-y-4"><h2 className="text-2xl font-bold text-[#14243B]">Administrator Live Map</h2><CivicMap markers={markers} zoom={6} height="540px" /></div>;
}

export function AdminPortal() {
  return (
    <PortalLayout portalTitle="Administrator Portal" navItems={NAV_ITEMS}>
      <Routes>
        <Route index element={<AdminOverview />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="citizens" element={<AdminUsers role="citizen" />} />
        <Route path="officers" element={<AdminUsers role="officer" />} />
        <Route path="departments" element={<AdminDepartments />} />
        <Route path="routing-rules" element={<AdminRoutingRules />} />
        <Route path="categories" element={<AdminCategories />} />
        <Route path="map" element={<AdminMap />} />
        <Route path="moderation" element={<AdminModeration />} />
        <Route path="articles" element={<AdminContent type="articles" />} />
        <Route path="announcements" element={<AdminContent type="announcements" />} />
        <Route path="notifications" element={<AdminContent type="announcements" />} />
        <Route path="health" element={<AdminAnalytics healthOnly />} />
        <Route path="analytics" element={<AdminAnalytics />} />
        <Route path="audit-logs" element={<AdminAuditLogs />} />
        <Route path="settings" element={<AdminSettings />} />
      </Routes>
    </PortalLayout>
  );
}
