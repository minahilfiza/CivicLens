// Citizen Portal container & all 13 Citizen Portal sub-pages backed by real Supabase API routes.

import { useEffect, useState, type FormEvent } from 'react';
import { Link, Route, Routes, useParams } from 'react-router-dom';
import {
  Bell,
  Building2,
  CheckCircle2,
  Compass,
  FilePlus2,
  FileText,
  HelpCircle,
  Home,
  Map as MapIcon,
  Newspaper,
  Search,
  Shield,
  User,
} from 'lucide-react';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { CivicMap } from '../../components/map/CivicMap';
import {
  Button,
  Card,
  ConfigNotice,
  EmptyState,
  ErrorBanner,
  Field,
  Input,
  LoadingState,
  Select,
  SeverityText,
  StatusText,
} from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { CATEGORY_LABELS } from '../../lib/constants/civic';
import { getClosureLabel } from '../../lib/logic/verification';
import { CATEGORY_CODES, type PublicCase, type ReferenceData } from '../../types/database';
import { SecurityPrivacyContent } from '../shared/SecurityPrivacyPage';
import { TrackReportPanel } from '../shared/TrackPublicPage';
import { ReportWizardPage } from './ReportWizardPage';

const NAV_ITEMS: PortalNavItem[] = [
  { label: 'Home Dashboard', to: '/citizen', icon: <Home className="h-4 w-4" />, end: true },
  { label: 'Report a Problem', to: '/citizen/report', icon: <FilePlus2 className="h-4 w-4" /> },
  { label: 'Explore Problems', to: '/citizen/explore', icon: <Compass className="h-4 w-4" /> },
  { label: 'Live Map', to: '/citizen/map', icon: <MapIcon className="h-4 w-4" /> },
  { label: 'Track a Report', to: '/citizen/track', icon: <Search className="h-4 w-4" /> },
  { label: 'My Reports', to: '/citizen/my-reports', icon: <FileText className="h-4 w-4" /> },
  { label: 'Notifications', to: '/citizen/notifications', icon: <Bell className="h-4 w-4" /> },
  { label: 'News & Updates', to: '/citizen/news', icon: <Newspaper className="h-4 w-4" /> },
  { label: 'Recently Fixed', to: '/citizen/recently-fixed', icon: <CheckCircle2 className="h-4 w-4" /> },
  { label: 'Departments', to: '/citizen/departments', icon: <Building2 className="h-4 w-4" /> },
  { label: 'Help & Support', to: '/citizen/help', icon: <HelpCircle className="h-4 w-4" /> },
  { label: 'Profile', to: '/citizen/profile', icon: <User className="h-4 w-4" /> },
  { label: 'Security & Privacy', to: '/citizen/privacy', icon: <Shield className="h-4 w-4" /> },
];

function GuestGateCard({ title, description }: { title: string; description: string }) {
  return (
    <Card className="max-w-xl space-y-4">
      <h2 className="text-xl font-bold text-[#14243B]">{title}</h2>
      <p className="text-sm text-[#657184]">{description}</p>
      <div className="flex flex-wrap gap-3 pt-1">
        <Link to="/login"><Button>Sign In</Button></Link>
        <Link to="/signup"><Button variant="secondary">Create Citizen Account</Button></Link>
      </div>
    </Card>
  );
}

function CitizenHome() {
  const { profile, config } = useAuth();
  const [data, setData] = useState<{
    stats: { total: number; inProgress: number; resolved: number; reopened: number; unreadNotifications: number };
    recentReports: Array<{ id: string; tracking_code: string; title: string; status: string; severity: number; created_at: string }>;
    announcements: Array<{ id: string; title: string; body: string; source_badge: string; created_at: string }>;
    recentlyFixed: PublicCase[];
  } | null>(null);
  const [publicAnnouncements, setPublicAnnouncements] = useState<Array<{ id: string; title: string; body: string; source_badge: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) {
      setData(null);
      setError(null);
      void apiRequest<{ announcements: typeof publicAnnouncements }>('/api/public/news').then((res) => {
        setLoading(false);
        if (res.ok) setPublicAnnouncements(res.data.announcements ?? []);
      });
      return;
    }

    setLoading(true);
    void apiRequest('/api/citizen/dashboard').then((res) => {
      setLoading(false);
      if (res.ok) setData(res.data as never);
      else setError(res.error);
    });
  }, [profile]);

  if (!profile) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold text-[#14243B]">Citizen Portal Preview</h2>
            <p className="text-sm text-[#657184]">Explore the Citizen Portal features without an account. Sign in anytime to submit reports or save personal alerts.</p>
          </div>
          <Link to="/citizen/report"><Button>Preview Report Wizard</Button></Link>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { title: 'Report a Problem', desc: 'Walk through the 5-step reporting wizard, photo preview, category controls, and map pin selector.', to: '/citizen/report', icon: <FilePlus2 className="h-5 w-5 text-[#F47721]" /> },
            { title: 'Explore Problems', desc: 'Browse and filter real public civic issues submitted across Islamabad, Lahore, and Karachi.', to: '/citizen/explore', icon: <Compass className="h-5 w-5 text-[#14243B]" /> },
            { title: 'Live Public Map', desc: 'View rounded public coordinates on OpenStreetMap with category, severity, and status filters.', to: '/citizen/map', icon: <MapIcon className="h-5 w-5 text-[#218653]" /> },
            { title: 'Track a Report', desc: 'Look up any public case timeline using its CL-CITY-YEAR-6DIGITS tracking code.', to: '/citizen/track', icon: <Search className="h-5 w-5 text-[#14243B]" /> },
            { title: 'News & Updates', desc: 'Read published announcements and community updates verified by administrators.', to: '/citizen/news', icon: <Newspaper className="h-5 w-5 text-[#F47721]" /> },
            { title: 'Recently Fixed', desc: 'Compare before-and-after repair evidence on completed civic cases.', to: '/citizen/recently-fixed', icon: <CheckCircle2 className="h-5 w-5 text-[#218653]" /> },
          ].map((item) => (
            <Link key={item.to} to={item.to} className="block group">
              <Card className="h-full space-y-2 transition-colors group-hover:border-[#F47721]">
                {item.icon}
                <h3 className="text-base font-bold text-[#14243B] group-hover:text-[#F47721]">{item.title}</h3>
                <p className="text-xs text-[#657184] leading-relaxed">{item.desc}</p>
              </Card>
            </Link>
          ))}
        </div>

        <Card className="space-y-3">
          <h3 className="text-base font-bold text-[#14243B]">Recent Public Announcements</h3>
          {loading ? (
            <LoadingState label="Loading public updates..." />
          ) : publicAnnouncements.length === 0 ? (
            <p className="text-sm text-[#657184]">No published announcements right now.</p>
          ) : (
            <ul className="divide-y divide-[#F0F3F7]">
              {publicAnnouncements.slice(0, 5).map((a) => (
                <li key={a.id} className="py-2.5 space-y-1">
                  <p className="text-xs font-semibold text-[#F47721]">{a.source_badge}</p>
                  <p className="text-sm font-semibold text-[#14243B]">{a.title}</p>
                  <p className="text-xs text-[#657184] line-clamp-2">{a.body}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-[#14243B]">Welcome, {profile?.full_name}</h2>
          <p className="text-sm text-[#657184]">Real-time summary of your civic reports and neighbourhood updates.</p>
        </div>
        <Link to="/citizen/report"><Button>Report a Problem</Button></Link>
      </div>

      {config && !config.supabaseConfigured && (
        <ConfigNotice title="Connect Supabase for live data" message="Dashboard statistics appear strictly from your real Supabase database—never fabricated numbers." />
      )}
      {loading && <LoadingState label="Loading dashboard..." />}
      {error && !loading && <ErrorBanner message={error} />}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Reports', value: data.stats.total },
              { label: 'In Progress', value: data.stats.inProgress },
              { label: 'Resolved', value: data.stats.resolved },
              { label: 'Reopened', value: data.stats.reopened },
            ].map((s) => (
              <Card key={s.label}>
                <p className="text-xs font-medium text-[#657184]">{s.label}</p>
                <p className="mt-2 text-3xl font-extrabold text-[#14243B] tabular-nums">{s.value}</p>
              </Card>
            ))}
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-[#14243B]">Recent Activity</h3>
                <Link to="/citizen/my-reports" className="text-xs font-semibold text-[#F47721] hover:underline">View all</Link>
              </div>
              {data.recentReports.length === 0 ? (
                <p className="text-sm text-[#657184]">You have not submitted any reports yet.</p>
              ) : (
                <ul className="divide-y divide-[#F0F3F7]">
                  {data.recentReports.map((r) => (
                    <li key={r.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                      <div className="min-w-0">
                        <Link to={`/citizen/track/${r.tracking_code}`} className="font-semibold text-[#14243B] hover:text-[#F47721] truncate block">
                          {r.title}
                        </Link>
                        <p className="text-xs text-[#657184] font-mono">{r.tracking_code}</p>
                      </div>
                      <StatusText status={r.status} />
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="space-y-3">
              <h3 className="text-base font-bold text-[#14243B]">Recent Announcements</h3>
              {data.announcements.length === 0 ? (
                <p className="text-sm text-[#657184]">No published announcements right now.</p>
              ) : (
                <ul className="divide-y divide-[#F0F3F7]">
                  {data.announcements.map((a) => (
                    <li key={a.id} className="py-2.5 space-y-1">
                      <p className="text-xs font-semibold text-[#F47721]">{a.source_badge}</p>
                      <p className="text-sm font-semibold text-[#14243B]">{a.title}</p>
                      <p className="text-xs text-[#657184] line-clamp-2">{a.body}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function ExploreProblemsPage() {
  const [refData, setRefData] = useState<ReferenceData | null>(null);
  const [items, setItems] = useState<PublicCase[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [cityId, setCityId] = useState('');
  const [categoryCode, setCategoryCode] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [q, setQ] = useState('');

  useEffect(() => {
    void apiRequest<ReferenceData>('/api/reference').then((r) => r.ok && setRefData(r.data));
  }, []);

  const load = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (cityId) params.set('city_id', cityId);
    if (categoryCode) params.set('category_code', categoryCode);
    if (severity) params.set('severity', severity);
    if (status) params.set('status', status);
    if (q) params.set('q', q);
    void apiRequest<{ items: PublicCase[]; total: number }>(`/api/public/cases?${params.toString()}`).then((res) => {
      setLoading(false);
      if (res.ok) {
        setItems(res.data.items);
        setTotal(res.data.total);
      }
    });
  };

  useEffect(() => { load(); }, [cityId, categoryCode, severity, status]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-[#14243B]">Explore Problems</h2>
        <p className="text-sm text-[#657184]">Public civic reports ({total} total). Private citizen identities and exact residential locations are hidden.</p>
      </div>

      <Card className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <Input placeholder="Search title or code..." value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} />
        <Select value={cityId} onChange={(e) => setCityId(e.target.value)}>
          <option value="">All cities</option>
          {(refData?.cities ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select value={categoryCode} onChange={(e) => setCategoryCode(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORY_CODES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
        </Select>
        <Select value={severity} onChange={(e) => setSeverity(e.target.value)}>
          <option value="">All severities</option>
          {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>Level {l}</option>)}
        </Select>
        <Button variant="navy" onClick={load}>Apply Filters</Button>
      </Card>

      {loading ? <LoadingState label="Loading public reports..." /> : items.length === 0 ? (
        <EmptyState title="No public reports match" description="Try clearing filters or submit the first report for your neighbourhood." action={<Link to="/citizen/report"><Button>Report a Problem</Button></Link>} />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => (
            <Card key={item.id} className="p-0 overflow-hidden flex flex-col">
              {item.primary_photo_path && (
                <img src={item.primary_photo_path} alt={item.title} referrerPolicy="no-referrer" className="h-44 w-full object-cover" />
              )}
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-mono text-[11px] text-[#657184]">{item.tracking_code}</p>
                  <h3 className="text-base font-bold text-[#14243B]">{item.title}</h3>
                  <p className="text-xs text-[#657184]">{item.category_name} · {item.area_name}, {item.city_name}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#F0F3F7] text-xs">
                  <SeverityText level={item.severity} />
                  <StatusText status={item.status} />
                </div>
                <div className="flex items-center justify-between text-xs text-[#657184]">
                  <span className="tabular-nums">{item.support_count} supporters</span>
                  <Link to={`/citizen/track/${item.tracking_code}`} className="font-semibold text-[#F47721] hover:underline">View details</Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function LiveMapPage() {
  const [refData, setRefData] = useState<ReferenceData | null>(null);
  const [markers, setMarkers] = useState<PublicCase[]>([]);
  const [cityId, setCityId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [categoryCode, setCategoryCode] = useState('');
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');

  useEffect(() => {
    void apiRequest<ReferenceData>('/api/reference').then((r) => r.ok && setRefData(r.data));
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (cityId) params.set('city_id', cityId);
    if (areaId) params.set('area_id', areaId);
    if (categoryCode) params.set('category_code', categoryCode);
    if (severity) params.set('severity', severity);
    if (status) params.set('status', status);
    void apiRequest<{ markers: PublicCase[] }>(`/api/public/map-markers?${params.toString()}`).then((res) => {
      if (res.ok) setMarkers(res.data.markers);
    });
  }, [cityId, areaId, categoryCode, severity, status]);

  const selectedCity = refData?.cities.find((c) => c.id === cityId);
  const areas = (refData?.areas ?? []).filter((a) => !cityId || a.city_id === cityId);

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-[#14243B]">Live Public Map</h2>
        <p className="text-sm text-[#657184]">Real reports on OpenStreetMap with rounded public coordinates to protect residential privacy.</p>
      </div>
      <Card className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <Select value={cityId} onChange={(e) => { setCityId(e.target.value); setAreaId(''); }}>
          <option value="">All cities</option>
          {(refData?.cities ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Select value={areaId} onChange={(e) => setAreaId(e.target.value)}>
          <option value="">All areas</option>
          {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        </Select>
        <Select value={categoryCode} onChange={(e) => setCategoryCode(e.target.value)}>
          <option value="">All categories</option>
          {CATEGORY_CODES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
        </Select>
        <Select value={severity} onChange={(e) => setSeverity(e.target.value)}>
          <option value="">All severities</option>
          {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>Level {l}</option>)}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="submitted">Submitted</option>
          <option value="assigned">Department Assigned</option>
          <option value="work_started">Work Started</option>
          <option value="citizen_verification">Citizen Verification</option>
          <option value="closed">Closed</option>
        </Select>
      </Card>
      <CivicMap
        markers={markers}
        center={selectedCity ? [selectedCity.center_lat, selectedCity.center_lng] : [33.6844, 73.0479]}
        zoom={selectedCity ? 12 : 6}
        height="520px"
      />
      <p className="text-xs text-[#657184]">Showing {markers.length} real database marker(s). No GPS permission required to browse.</p>
    </div>
  );
}

function MyReportsPage() {
  const { profile } = useAuth();
  const [items, setItems] = useState<PublicCase[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');

  useEffect(() => {
    if (!profile) {
      setLoading(false);
      return;
    }
    void apiRequest<{ items: PublicCase[] }>('/api/reports/my').then((res) => {
      setLoading(false);
      if (res.ok) setItems(res.data.items);
    });
  }, [profile]);

  if (!profile) {
    return (
      <GuestGateCard
        title="Sign in to view My Reports"
        description="Your personal submitted reports and tracking history are private to your account. Sign in or create a free citizen account to access them."
      />
    );
  }

  const visible = q.trim()
    ? items.filter((i) => i.title.toLowerCase().includes(q.toLowerCase()) || i.tracking_code.toLowerCase().includes(q.toLowerCase()))
    : items;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold text-[#14243B]">My Reports</h2>
        <Input className="max-w-xs" placeholder="Search title or code..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {loading ? <LoadingState /> : visible.length === 0 ? (
        <EmptyState title="No reports found" description="Submit your first civic issue report to track its progress here." action={<Link to="/citizen/report"><Button>Report a Problem</Button></Link>} />
      ) : (
        <div className="bg-white border border-[#E2E7EE] rounded-xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-[#E2E7EE] text-xs text-[#657184]">
              <tr>
                <th className="px-4 py-3 font-semibold">Tracking Code</th>
                <th className="px-4 py-3 font-semibold">Title</th>
                <th className="px-4 py-3 font-semibold">Area</th>
                <th className="px-4 py-3 font-semibold">Severity</th>
                <th className="px-4 py-3 font-semibold">Status</th>
                <th className="px-4 py-3 font-semibold text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F3F7]">
              {visible.map((r) => (
                <tr key={r.id} className="hover:bg-[#F4F6F8]/60">
                  <td className="px-4 py-3 font-mono text-xs"><Link to={`/citizen/track/${r.tracking_code}`} className="text-[#F47721] font-semibold hover:underline">{r.tracking_code}</Link></td>
                  <td className="px-4 py-3 font-medium text-[#14243B]">{r.title}</td>
                  <td className="px-4 py-3 text-[#657184]">{r.area_name}, {r.city_name}</td>
                  <td className="px-4 py-3"><SeverityText level={r.severity} /></td>
                  <td className="px-4 py-3"><StatusText status={r.status} /></td>
                  <td className="px-4 py-3 text-right text-xs text-[#657184] tabular-nums">{new Date(r.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function NotificationsPage() {
  const { profile } = useAuth();
  const [items, setItems] = useState<Array<{ id: string; title: string; message: string; type: string; location_label: string | null; is_read: boolean; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) {
      setLoading(false);
      return;
    }
    void apiRequest<{ items: typeof items }>('/api/notifications').then((res) => {
      setLoading(false);
      if (res.ok) setItems(res.data.items);
    });
  }, [profile]);

  if (!profile) {
    return (
      <GuestGateCard
        title="Sign in to view Notifications"
        description="Personal status updates, repair verification alerts, and neighbourhood notifications require a signed-in account."
      />
    );
  }

  const markRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'POST' });
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
  };

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-bold text-[#14243B]">Notifications & Alerts</h2>
      {loading ? <LoadingState /> : items.length === 0 ? (
        <EmptyState title="No notifications yet" description="Real alerts appear here when your reports change status, require verification, or match your neighbourhood preferences." />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <Card key={n.id} className={n.is_read ? 'opacity-80' : ''}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-bold text-[#14243B]">{n.title} {!n.is_read && <span className="text-[#F47721] text-xs font-semibold ml-1">New</span>}</p>
                  <p className="text-sm text-[#657184] mt-1">{n.message}</p>
                  <p className="text-xs text-[#657184] mt-1">{n.location_label ? `${n.location_label} · ` : ''}{new Date(n.created_at).toLocaleString()}</p>
                </div>
                {!n.is_read && <Button size="sm" variant="secondary" onClick={() => void markRead(n.id)}>Mark read</Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function NewsPage() {
  const [articles, setArticles] = useState<Array<{ id: string; headline: string; description: string; source_badge: string; source_url: string | null; published_at: string | null }>>([]);
  const [announcements, setAnnouncements] = useState<Array<{ id: string; title: string; body: string; source_badge: string; created_at: string }>>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiRequest<{ articles: typeof articles; announcements: typeof announcements }>('/api/public/news').then((res) => {
      setLoading(false);
      if (res.ok) { setArticles(res.data.articles); setAnnouncements(res.data.announcements); }
    });
  }, []);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-[#14243B]">News & Public Updates</h2>
      {loading ? <LoadingState /> : articles.length === 0 && announcements.length === 0 ? (
        <EmptyState title="No published updates yet" description="Verified Official Announcements and CivicLens Community Updates published by administrators will appear here." />
      ) : (
        <div className="grid md:grid-cols-2 gap-5">
          {announcements.map((a) => (
            <Card key={a.id}>
              <p className="text-xs font-semibold text-[#F47721]">{a.source_badge}</p>
              <h3 className="text-base font-bold text-[#14243B] mt-1">{a.title}</h3>
              <p className="text-sm text-[#657184] mt-1.5">{a.body}</p>
            </Card>
          ))}
          {articles.map((a) => (
            <Card key={a.id}>
              <p className="text-xs font-semibold text-[#14243B]">{a.source_badge}</p>
              <h3 className="text-base font-bold text-[#14243B] mt-1">{a.headline}</h3>
              <p className="text-sm text-[#657184] mt-1.5">{a.description}</p>
              {a.source_url && /^https?:\/\//i.test(a.source_url) && (
                <a href={a.source_url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-[#F47721] hover:underline mt-2 inline-block">Read source</a>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function RecentlyFixedPage() {
  const [items, setItems] = useState<PublicCase[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void apiRequest<{ items: PublicCase[] }>('/api/public/recently-fixed').then((res) => {
      setLoading(false);
      if (res.ok) setItems(res.data.items);
    });
  }, []);

  return (
    <div className="space-y-5">
      <h2 className="text-2xl font-bold text-[#14243B]">Recently Fixed Issues</h2>
      {loading ? <LoadingState /> : items.length === 0 ? (
        <EmptyState title="No repaired cases published yet" description="Cases with before-and-after repair evidence appear here once officers complete repairs." />
      ) : (
        <div className="grid md:grid-cols-2 gap-6">
          {items.map((item) => (
            <Card key={item.id} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                {item.primary_photo_path && <img src={item.primary_photo_path} alt="Before repair" referrerPolicy="no-referrer" className="h-36 w-full rounded-lg object-cover" />}
                {item.repair_photo_path && <img src={item.repair_photo_path} alt="After repair" referrerPolicy="no-referrer" className="h-36 w-full rounded-lg object-cover" />}
              </div>
              <p className="text-xs font-semibold text-[#218653]">{getClosureLabel(item.closure_reason)}</p>
              <h3 className="text-base font-bold text-[#14243B]">{item.title}</h3>
              <p className="text-xs text-[#657184]">{item.category_name} · {item.area_name}, {item.city_name} · {item.department_name ?? 'Municipal'}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function DepartmentsPage() {
  const [refData, setRefData] = useState<ReferenceData | null>(null);
  useEffect(() => { void apiRequest<ReferenceData>('/api/reference').then((r) => r.ok && setRefData(r.data)); }, []);
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-[#14243B]">Connected Departments</h2>
        <p className="text-sm text-[#657184]">Configurable municipal department records used for internal routing inside CivicLens (not claims of live external government API integration).</p>
      </div>
      {!refData ? <LoadingState /> : (
        <div className="grid md:grid-cols-2 gap-4">
          {refData.departments.map((d) => (
            <Card key={d.id} className="space-y-1.5">
              <h3 className="text-base font-bold text-[#14243B]">{d.name}</h3>
              <p className="text-sm text-[#657184]">{d.description}</p>
              <p className="text-xs text-[#657184] pt-1">
                Status: {d.is_officially_connected ? 'Verified external connection' : 'Internal routing directory record'}
              </p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function HelpPage() {
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-[#14243B]">Help & Support</h2>
      <Card className="space-y-3 text-sm text-[#657184]">
        <p><strong className="text-[#14243B]">Reporting an issue:</strong> Open Report a Problem, capture or upload a clear photo (max 5 MB), review AI suggestions, pin the location, add details, and submit.</p>
        <p><strong className="text-[#14243B]">AI detection:</strong> Gemini helps identify civic hazards from the photo, but you can always adjust or manually choose the category and severity.</p>
        <p><strong className="text-[#14243B]">Tracking & verification:</strong> Save your tracking code (CL-CITY-YEAR-6DIGITS). When an officer uploads after-repair evidence, you have 7 days to confirm the fix or reopen the case.</p>
      </Card>
    </div>
  );
}

function CitizenProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const [refData, setRefData] = useState<ReferenceData | null>(null);
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [cityId, setCityId] = useState(profile?.city_id ?? '');
  const [areaId, setAreaId] = useState(profile?.area_id ?? '');
  const [radius, setRadius] = useState(2500);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    void apiRequest<ReferenceData>('/api/reference').then((r) => r.ok && setRefData(r.data));
    void apiRequest<{ preferences: { radius_meters: number; city_id: string | null; area_id: string | null } }>('/api/preferences/alerts').then((r) => {
      if (r.ok) {
        setRadius(r.data.preferences.radius_meters);
        if (!cityId && r.data.preferences.city_id) setCityId(r.data.preferences.city_id);
        if (!areaId && r.data.preferences.area_id) setAreaId(r.data.preferences.area_id);
      }
    });
  }, [profile]);

  if (!profile) {
    return (
      <GuestGateCard
        title="Sign in to manage Profile & Alerts"
        description="Saving your name, preferred city/area, and neighbourhood alert radius requires an authenticated citizen account."
      />
    );
  }

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setMsg(null); setErr(null);
    const pRes = await apiRequest('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify({ full_name: fullName, city_id: cityId || null, area_id: areaId || null }),
    });
    const aRes = await apiRequest('/api/preferences/alerts', {
      method: 'PUT',
      body: JSON.stringify({
        city_id: cityId || null,
        area_id: areaId || null,
        radius_meters: radius,
        category_codes: [],
        min_severity: 1,
        notify_nearby_issues: true,
        notify_critical_hazards: true,
        notify_status_changes: true,
        notify_verified_repairs: true,
      }),
    });
    if (!pRes.ok) return setErr(pRes.error);
    if (!aRes.ok) return setErr(aRes.error);
    await refreshProfile();
    setMsg('Profile and neighbourhood alert preferences saved.');
  };

  return (
    <form onSubmit={handleSave} className="max-w-xl space-y-5">
      <h2 className="text-2xl font-bold text-[#14243B]">Profile & Alert Preferences</h2>
      {err && <ErrorBanner message={err} />}
      {msg && <p className="text-sm font-medium text-[#218653]">{msg}</p>}
      <Card className="space-y-4">
        <Field label="Full name"><Input value={fullName} onChange={(e) => setFullName(e.target.value)} required /></Field>
        <Field label="City">
          <Select value={cityId} onChange={(e) => { setCityId(e.target.value); setAreaId(''); }}>
            <option value="">Select city</option>
            {(refData?.cities ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        <Field label="Preferred Area (no GPS required)">
          <Select value={areaId} onChange={(e) => setAreaId(e.target.value)}>
            <option value="">Select area</option>
            {(refData?.areas ?? []).filter((a) => !cityId || a.city_id === cityId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>
        <Field label={`Alert radius: ${radius} meters`}>
          <Input type="number" min={250} max={25000} step={250} value={radius} onChange={(e) => setRadius(Number(e.target.value))} />
        </Field>
        <Button type="submit">Save Changes</Button>
      </Card>
    </form>
  );
}

function VerifyRepairPage() {
  const { profile } = useAuth();
  const { caseId } = useParams();
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (!profile) {
    return (
      <GuestGateCard
        title="Sign in to Verify a Repair"
        description="Only the reporting citizen can verify or reopen a completed repair. Sign in to continue."
      />
    );
  }

  const submit = async (decision: 'verified_fixed' | 'reopened') => {
    setBusy(true); setErr(null); setMsg(null);
    const res = await apiRequest(`/api/cases/${caseId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ decision, feedback }),
    });
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    setMsg(decision === 'verified_fixed' ? 'Thank you! Repair marked as Citizen Verified and closed.' : 'Case reopened for further department attention.');
  };

  return (
    <Card className="max-w-xl space-y-4">
      <h2 className="text-xl font-bold text-[#14243B]">Verify Completed Repair</h2>
      <p className="text-sm text-[#657184]">Confirm whether the reported issue has actually been fixed. Unanswered cases close after 7 days as "Closed without citizen confirmation".</p>
      {err && <ErrorBanner message={err} />}
      {msg && <p className="text-sm font-medium text-[#218653]">{msg}</p>}
      <Field label="Optional verification feedback">
        <Input value={feedback} onChange={(e) => setFeedback(e.target.value)} placeholder="Describe the condition after repair..." />
      </Field>
      <div className="flex flex-wrap gap-3">
        <Button loading={busy} onClick={() => void submit('verified_fixed')}>Confirm Fixed</Button>
        <Button variant="danger" loading={busy} onClick={() => void submit('reopened')}>Still Unresolved — Reopen</Button>
      </div>
    </Card>
  );
}

export function CitizenPortal() {
  const { profile, loading } = useAuth();
  return (
    <PortalLayout portalTitle={profile ? 'Citizen Portal' : 'Citizen Portal (Preview)'} navItems={NAV_ITEMS}>
      {!loading && !profile && (
        <div className="mb-5 rounded-xl border border-[#F3D7B3] bg-[#FFF8EE] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[#7A4A0B]">
          <span>
            <strong>Preview mode:</strong> You are browsing the Citizen Portal without an account. Public features work live; sign in to submit reports or access personal data.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <Link to="/login" className="font-semibold text-[#14243B] hover:underline">Sign In</Link>
            <span>·</span>
            <Link to="/signup" className="font-semibold text-[#F47721] hover:underline">Create Account</Link>
          </div>
        </div>
      )}
      <Routes>
        <Route index element={<CitizenHome />} />
        <Route path="report" element={<ReportWizardPage />} />
        <Route path="explore" element={<ExploreProblemsPage />} />
        <Route path="map" element={<LiveMapPage />} />
        <Route path="track" element={<TrackReportPanel basePath="/citizen/track" />} />
        <Route path="track/:trackingCode" element={<TrackReportPanel basePath="/citizen/track" />} />
        <Route path="my-reports" element={<MyReportsPage />} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="news" element={<NewsPage />} />
        <Route path="recently-fixed" element={<RecentlyFixedPage />} />
        <Route path="departments" element={<DepartmentsPage />} />
        <Route path="help" element={<HelpPage />} />
        <Route path="profile" element={<CitizenProfilePage />} />
        <Route path="privacy" element={<SecurityPrivacyContent />} />
        <Route path="verify/:caseId" element={<VerifyRepairPage />} />
      </Routes>
    </PortalLayout>
  );
}
