// Community participation actions: support toggle, still-exists confirmation, feedback, and abuse reporting.

import { useEffect, useState, type FormEvent } from 'react';
import { Flag, HeartHandshake, MessageSquare, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { Button, ErrorBanner, Select, Textarea } from '../ui/Primitives';

interface FeedbackItem {
  id: string;
  comment: string;
  author: string;
  created_at: string;
}

export function CommunityActions({
  caseId,
  initialSupportCount,
  initialConfirmationCount,
}: {
  caseId: string;
  initialSupportCount: number;
  initialConfirmationCount: number;
}) {
  const { profile } = useAuth();
  const [supportCount, setSupportCount] = useState(initialSupportCount);
  const [confirmCount, setConfirmCount] = useState(initialConfirmationCount);
  const [supported, setSupported] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);
  const [comment, setComment] = useState('');
  const [anonComment, setAnonComment] = useState(false);

  const [showAbuse, setShowAbuse] = useState(false);
  const [abuseReason, setAbuseReason] = useState('misleading');
  const [abuseDetails, setAbuseDetails] = useState('');

  useEffect(() => {
    void apiRequest<{ items: FeedbackItem[] }>(`/api/cases/${caseId}/feedback`).then((res) => {
      if (res.ok) setFeedback(res.data.items);
    });
  }, [caseId]);

  const handleToggleSupport = async () => {
    setError(null);
    setMessage(null);
    if (!profile) {
      setError('Please sign in to support this report.');
      return;
    }
    setBusy(true);
    const res = await apiRequest<{ supported: boolean; supportCount: number }>(`/api/cases/${caseId}/support`, {
      method: supported ? 'DELETE' : 'POST',
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setSupported(res.data.supported);
    setSupportCount(res.data.supportCount);
    setMessage(res.data.supported ? 'Support recorded.' : 'Support removed.');
  };

  const handleConfirmExists = async () => {
    setError(null);
    setMessage(null);
    if (!profile) {
      setError('Please sign in to confirm this issue still exists.');
      return;
    }
    setBusy(true);
    const res = await apiRequest<{ confirmationCount: number }>(`/api/cases/${caseId}/confirm`, { method: 'POST' });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setConfirmCount(res.data.confirmationCount);
    setMessage('Thank you — your confirmation was recorded privately.');
  };

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!profile) return setError('Please sign in to leave feedback.');
    setBusy(true);
    const res = await apiRequest<{ item: FeedbackItem }>(`/api/cases/${caseId}/feedback`, {
      method: 'POST',
      body: JSON.stringify({ comment, is_anonymous: anonComment }),
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setFeedback((prev) => [res.data.item, ...prev]);
    setComment('');
    setMessage('Feedback added.');
  };

  const handleAbuseSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!profile) return setError('Please sign in to flag a report.');
    setBusy(true);
    const res = await apiRequest(`/api/cases/${caseId}/abuse-report`, {
      method: 'POST',
      body: JSON.stringify({ reason_type: abuseReason, details: abuseDetails }),
    });
    setBusy(false);
    if (!res.ok) return setError(res.error);
    setShowAbuse(false);
    setAbuseDetails('');
    setMessage('Report flagged privately for administrator moderation.');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <Button variant={supported ? 'navy' : 'primary'} size="sm" loading={busy} onClick={handleToggleSupport}>
          <HeartHandshake className="h-4 w-4" aria-hidden="true" />
          {supported ? 'Remove Support' : 'Support This Report'} ({supportCount})
        </Button>
        <Button variant="secondary" size="sm" loading={busy} onClick={handleConfirmExists}>
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Issue Still Exists ({confirmCount})
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setShowAbuse((v) => !v)}>
          <Flag className="h-4 w-4" aria-hidden="true" />
          Flag Report
        </Button>
      </div>

      {error && <ErrorBanner message={error} />}
      {message && <p className="text-xs font-medium text-[#218653]">{message}</p>}

      {showAbuse && (
        <form onSubmit={handleAbuseSubmit} className="rounded-lg border border-[#E2E7EE] bg-[#F4F6F8] p-4 space-y-3">
          <p className="text-sm font-semibold text-[#14243B]">Report inappropriate or misleading content</p>
          <p className="text-xs text-[#657184]">Your identity is kept private and reviewed only by administrators.</p>
          <Select value={abuseReason} onChange={(e) => setAbuseReason(e.target.value)} aria-label="Reason">
            <option value="misleading">Misleading information</option>
            <option value="inappropriate">Inappropriate image or text</option>
            <option value="duplicate">Duplicate report</option>
            <option value="wrong_category">Incorrect category</option>
            <option value="spam">Spam</option>
            <option value="other">Other</option>
          </Select>
          <Textarea
            rows={2}
            placeholder="Optional explanation for moderators..."
            value={abuseDetails}
            onChange={(e) => setAbuseDetails(e.target.value)}
          />
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="danger" loading={busy}>Submit Flag</Button>
            <Button type="button" size="sm" variant="secondary" onClick={() => setShowAbuse(false)}>Cancel</Button>
          </div>
        </form>
      )}

      <div className="border-t border-[#E2E7EE] pt-4 space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#14243B]">
          <MessageSquare className="h-4 w-4 text-[#657184]" aria-hidden="true" />
          <span>Community Feedback ({feedback.length})</span>
        </div>

        <form onSubmit={handleFeedbackSubmit} className="space-y-2.5">
          <Textarea
            rows={2}
            placeholder="Share a helpful update or observation (emails and phone numbers are masked automatically)."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            minLength={5}
            required
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-[#657184]">
              <input
                type="checkbox"
                checked={anonComment}
                onChange={(e) => setAnonComment(e.target.checked)}
                className="accent-[#F47721]"
              />
              Post anonymously
            </label>
            <Button type="submit" size="sm" variant="navy" loading={busy}>Post Feedback</Button>
          </div>
        </form>

        {feedback.length === 0 ? (
          <p className="text-xs text-[#657184]">No community comments yet.</p>
        ) : (
          <ul className="space-y-2.5">
            {feedback.map((item) => (
              <li key={item.id} className="border-b border-[#F0F3F7] pb-2.5 last:border-0">
                <p className="text-sm text-[#14243B]">{item.comment}</p>
                <p className="mt-0.5 text-xs text-[#657184]">
                  {item.author} · {new Date(item.created_at).toLocaleString()}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
