// Complete five-step CivicLens report wizard: Photo, Gemini AI Detection, Map Location, Details, Review/Duplicate/Submit.

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, LocateFixed, Sparkles, Upload } from 'lucide-react';
import { CivicMap } from '../../components/map/CivicMap';
import { BoundingBoxOverlay } from '../../components/report/BoundingBoxOverlay';
import { Button, Card, ConfigNotice, ErrorBanner, Field, Input, Select, Textarea } from '../../components/ui/Primitives';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../lib/api';
import { CATEGORY_DEFAULT_MIN_SEVERITY, CATEGORY_LABELS, PAKISTAN_DEFAULT_CENTER, SEVERITY_LEVELS } from '../../lib/constants/civic';
import { compressReportImage } from '../../lib/image/compress';
import { formatDistance } from '../../lib/logic/haversine';
import { enforceMinimumSeverity } from '../../lib/logic/severity';
import { CATEGORY_CODES, type AIDetectionResult, type CategoryCode, type ReferenceData } from '../../types/database';

interface DuplicateMatchItem {
  id: string;
  tracking_code: string;
  title: string;
  status: string;
  severity: number;
  area_name: string;
  support_count: number;
  primary_photo_path: string | null;
  created_at: string;
  distance_meters: number;
}

const STEPS = ['Photo', 'AI Detection', 'Location', 'Details', 'Review & Submit'];

export function ReportWizardPage() {
  const { profile } = useAuth();
  const [step, setStep] = useState(0);
  const [refData, setRefData] = useState<ReferenceData | null>(null);

  // Step 1: Photo
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<'image/jpeg' | 'image/png' | 'image/webp'>('image/jpeg');
  const [fileName, setFileName] = useState('issue.jpg');
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Step 2: AI Detection
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<AIDetectionResult | null>(null);
  const [aiRaw, setAiRaw] = useState<unknown>(null);
  const [activeHazardIdx, setActiveHazardIdx] = useState(0);
  const [aiOverridden, setAiOverridden] = useState(false);

  // Step 3: Location
  const [cityId, setCityId] = useState('');
  const [areaId, setAreaId] = useState('');
  const [coords, setCoords] = useState<[number, number]>(PAKISTAN_DEFAULT_CENTER);
  const [locationLabel, setLocationLabel] = useState('');
  const [gpsBusy, setGpsBusy] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Step 4: Details
  const [categoryCode, setCategoryCode] = useState<CategoryCode>('DAMAGED_ROAD_FOOTPATH');
  const [severity, setSeverity] = useState(2);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Step 5: Duplicates & Submission
  const [dupBusy, setDupBusy] = useState(false);
  const [duplicates, setDuplicates] = useState<DuplicateMatchItem[]>([]);
  const [dupChecked, setDupChecked] = useState(false);
  const [dupConfirmedDifferent, setDupConfirmedDifferent] = useState(false);
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => `rep-${crypto.randomUUID()}`);
  const [submitted, setSubmitted] = useState<{ trackingCode: string; status: string; caseId: string } | null>(null);

  useEffect(() => {
    void apiRequest<ReferenceData>('/api/reference').then((res) => {
      if (res.ok) setRefData(res.data);
    });
  }, []);

  const dbCategory = refData?.categories.find((c) => c.code === categoryCode);
  const minSeverity = dbCategory?.min_severity ?? CATEGORY_DEFAULT_MIN_SEVERITY[categoryCode];
  const areasForCity = (refData?.areas ?? []).filter((a) => a.city_id === cityId);

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setPhotoError(null);
    setPhotoBusy(true);
    setUploadedPath(null);
    setAiResult(null);
    setAiError(null);
    try {
      const { file: compressed, dataUrl } = await compressReportImage(file);
      const validMime = (['image/jpeg', 'image/png', 'image/webp'].includes(compressed.type)
        ? compressed.type
        : 'image/jpeg') as 'image/jpeg' | 'image/png' | 'image/webp';
      setPreviewUrl(dataUrl);
      setMimeType(validMime);
      setFileName(compressed.name);

      // Upload immediately to Supabase Storage when signed in.
      if (profile) {
        const uploadRes = await apiRequest<{ path: string; publicUrl: string }>('/api/uploads/report-image', {
          method: 'POST',
          body: JSON.stringify({ imageBase64: dataUrl, mimeType: validMime, fileName: compressed.name }),
        });
        if (uploadRes.ok) {
          setUploadedPath(uploadRes.data.publicUrl);
        } else {
          setPhotoError(uploadRes.error);
        }
      }
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Could not process the selected image.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const runAIDetection = async () => {
    if (!previewUrl) return;
    setAiBusy(true);
    setAiError(null);
    const res = await apiRequest<{ detection: AIDetectionResult; raw: unknown }>('/api/ai/detect', {
      method: 'POST',
      body: JSON.stringify({ imageBase64: previewUrl, mimeType }),
    });
    setAiBusy(false);
    if (!res.ok) {
      setAiError(res.error);
      return;
    }
    setAiResult(res.data.detection);
    setAiRaw(res.data.raw);
    if (res.data.detection.is_civic_issue && res.data.detection.hazards.length > 0) {
      const primary = res.data.detection.hazards[0];
      setActiveHazardIdx(0);
      setCategoryCode(primary.category);
      setSeverity(primary.severity);
      setAiOverridden(false);
      if (!title) setTitle(`${CATEGORY_LABELS[primary.category]} reported`);
      if (!description) setDescription(primary.reason);
    }
  };

  const handleUseGPS = () => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported in this browser. Please click the map to choose a location.');
      return;
    }
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGpsBusy(false);
        void handlePickMap(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setGpsBusy(false);
        setLocationError('Location permission denied. You can select the exact point manually on the map.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handlePickMap = async (lat: number, lng: number) => {
    setCoords([lat, lng]);
    const res = await apiRequest<{ displayName: string }>(`/api/geocode/reverse?lat=${lat}&lng=${lng}`);
    if (res.ok && res.data.displayName) {
      setLocationLabel(res.data.displayName);
    } else {
      setLocationLabel(`${lat.toFixed(5)}, ${lng.toFixed(5)}`);
    }
  };

  const handleCheckDuplicates = async () => {
    setDupBusy(true);
    setSubmitError(null);
    const res = await apiRequest<{ matches: DuplicateMatchItem[] }>('/api/reports/check-duplicates', {
      method: 'POST',
      body: JSON.stringify({ category_code: categoryCode, lat: coords[0], lng: coords[1] }),
    });
    setDupBusy(false);
    setDupChecked(true);
    if (res.ok) setDuplicates(res.data.matches);
    else setDuplicates([]);
  };

  const handleSupportExisting = async (caseId: string) => {
    const res = await apiRequest<{ supportCount: number }>(`/api/cases/${caseId}/support`, { method: 'POST' });
    if (!res.ok) {
      setSubmitError(res.error);
      return;
    }
    setSubmitted({ trackingCode: duplicates.find((d) => d.id === caseId)?.tracking_code ?? '', status: 'supported_existing', caseId });
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    if (!profile) {
      setSubmitError('Please sign in or create a citizen account to submit your report.');
      return;
    }
    if (!uploadedPath) {
      setSubmitError('Photo upload is required before submitting. Check Supabase Storage configuration in Step 1.');
      return;
    }
    setSubmitBusy(true);
    const res = await apiRequest<{ caseId: string; trackingCode: string; status: string }>('/api/reports', {
      method: 'POST',
      body: JSON.stringify({
        title,
        description,
        category_code: categoryCode,
        severity: enforceMinimumSeverity(categoryCode, severity, minSeverity),
        city_id: cityId,
        area_id: areaId,
        lat: coords[0],
        lng: coords[1],
        location_label: locationLabel,
        photo_path: uploadedPath,
        is_anonymous: isAnonymous,
        ai_raw_response: aiRaw,
        ai_model: aiResult?.model ?? null,
        ai_analyzed_at: aiResult?.analyzed_at ?? null,
        ai_overridden: aiOverridden,
        idempotency_key: idempotencyKey,
      }),
    });
    setSubmitBusy(false);
    if (!res.ok) {
      setSubmitError(res.error);
      return;
    }
    setSubmitted({ trackingCode: res.data.trackingCode, status: res.data.status, caseId: res.data.caseId });
  };

  if (submitted) {
    return (
      <Card className="max-w-xl mx-auto text-center space-y-4 py-10">
        <CheckCircle2 className="h-12 w-12 text-[#218653] mx-auto" aria-hidden="true" />
        <h2 className="text-2xl font-bold text-[#14243B]">
          {submitted.status === 'supported_existing' ? 'Existing Report Supported' : 'Report Submitted Successfully'}
        </h2>
        {submitted.trackingCode && (
          <p className="font-mono text-lg font-bold text-[#F47721]">{submitted.trackingCode}</p>
        )}
        <p className="text-sm text-[#657184]">
          {submitted.status === 'supported_existing'
            ? 'Your community support was added without creating a duplicate case.'
            : `Your report is saved with status "${submitted.status.replace(/_/g, ' ')}". Use the tracking code above to follow progress.`}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {submitted.trackingCode && (
            <Link to={`/citizen/track/${submitted.trackingCode}`}>
              <Button>Track Report</Button>
            </Link>
          )}
          <Link to="/citizen/my-reports">
            <Button variant="secondary">View My Reports</Button>
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-[#14243B]">Report a Problem</h2>
        <p className="text-sm text-[#657184] mt-1">Five quick steps to submit a photo-verified civic report.</p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-5 gap-2">
        {STEPS.map((label, idx) => (
          <button
            type="button"
            key={label}
            onClick={() => idx <= step && setStep(idx)}
            className={`rounded-lg border px-2 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
              idx === step
                ? 'bg-[#14243B] border-[#14243B] text-white'
                : idx < step
                ? 'bg-white border-[#F47721] text-[#14243B]'
                : 'bg-white border-[#E2E7EE] text-[#657184]'
            }`}
          >
            <span className="tabular-nums">{idx + 1}.</span> <span className="hidden sm:inline">{label}</span>
          </button>
        ))}
      </div>

      {/* Step 1: Photo Capture & Upload */}
      {step === 0 && (
        <Card className="space-y-5">
          <h3 className="text-lg font-bold text-[#14243B]">Step 1 — Capture or Upload Photo</h3>
          <p className="text-sm text-[#657184]">JPEG, PNG, or WebP up to 5 MB. Images are compressed automatically before upload.</p>

          {photoError && <ErrorBanner message={photoError} />}

          <div className="flex flex-wrap gap-3">
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              className="hidden"
              onChange={(e) => void handleFileSelected(e.target.files?.[0])}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void handleFileSelected(e.target.files?.[0])}
            />
            <Button type="button" onClick={() => cameraInputRef.current?.click()} loading={photoBusy}>
              <Camera className="h-4 w-4" aria-hidden="true" />
              Use Camera
            </Button>
            <Button type="button" variant="secondary" onClick={() => fileInputRef.current?.click()} loading={photoBusy}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              Choose from Gallery
            </Button>
            {previewUrl && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setPreviewUrl(null);
                  setUploadedPath(null);
                  setAiResult(null);
                }}
              >
                Remove Photo
              </Button>
            )}
          </div>

          {previewUrl && (
            <div className="space-y-2">
              <img
                src={previewUrl}
                alt="Preview of civic issue"
                className="max-h-96 w-full rounded-xl object-contain bg-[#14243B] border border-[#E2E7EE]"
              />
              <p className="text-xs text-[#657184]">
                {fileName} · {uploadedPath ? 'Uploaded securely to Supabase Storage.' : 'Local preview ready (upload requires Supabase Storage).'}
              </p>
            </div>
          )}

          <div className="flex justify-end pt-2">
            <Button type="button" disabled={!previewUrl} onClick={() => setStep(1)}>
              Continue to AI Detection
            </Button>
          </div>
        </Card>
      )}

      {/* Step 2: AI Detection */}
      {step === 1 && (
        <Card className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-[#14243B]">Step 2 — AI Issue Detection</h3>
              <p className="text-sm text-[#657184]">Only the image is sent to Gemini AI—never your personal details. You can override any result manually.</p>
            </div>
            <Button type="button" onClick={runAIDetection} loading={aiBusy} disabled={!previewUrl}>
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Analyze Photo with AI
            </Button>
          </div>

          {!profile && (
            <ConfigNotice
              title="Preview mode — sign in to run live AI detection"
              message="You can explore this step and manually select any category and severity below. Running Gemini AI hazard analysis requires a signed-in account."
            />
          )}

          {aiError && <ErrorBanner message={aiError} />}

          {previewUrl && (
            <BoundingBoxOverlay
              imageSrc={previewUrl}
              hazards={aiResult?.hazards ?? []}
              activeIndex={activeHazardIdx}
              onSelectHazard={(idx) => {
                setActiveHazardIdx(idx);
                const h = aiResult?.hazards[idx];
                if (h) {
                  setCategoryCode(h.category);
                  setSeverity(h.severity);
                }
              }}
            />
          )}

          {aiResult && !aiResult.is_civic_issue && (
            <div className="rounded-lg border border-[#F3D7B3] bg-[#FFF8EE] p-4 text-sm text-[#7A4A0B]">
              No recognizable civic issue was detected automatically. {aiResult.summary} You can retake the photo or select a category manually below.
            </div>
          )}

          {aiResult && aiResult.hazards.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#14243B]">Detected hazards ({aiResult.hazards.length}) — click to select primary issue:</p>
              <div className="grid sm:grid-cols-2 gap-3">
                {aiResult.hazards.map((h, i) => (
                  <button
                    type="button"
                    key={`${h.category}-${i}`}
                    onClick={() => {
                      setActiveHazardIdx(i);
                      setCategoryCode(h.category);
                      setSeverity(h.severity);
                    }}
                    className={`text-left rounded-lg border p-3 text-xs space-y-1 cursor-pointer ${
                      activeHazardIdx === i ? 'border-[#F47721] bg-[#FEF6F0]' : 'border-[#E2E7EE] bg-white'
                    }`}
                  >
                    <p className="font-semibold text-[#14243B]">{CATEGORY_LABELS[h.category]}</p>
                    <p className="text-[#657184] tabular-nums">
                      Severity L{h.severity} ({SEVERITY_LEVELS[h.severity]?.name}) · Confidence {Math.round(h.confidence * 100)}%
                    </p>
                    <p className="text-[#657184]">{h.reason}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-[#E2E7EE]">
            <Field label="Confirmed category (manual override allowed)">
              <Select
                value={categoryCode}
                onChange={(e) => {
                  const next = e.target.value as CategoryCode;
                  setCategoryCode(next);
                  setAiOverridden(Boolean(aiResult));
                  setSeverity((prev) => enforceMinimumSeverity(next, prev));
                }}
              >
                {CATEGORY_CODES.map((code) => (
                  <option key={code} value={code}>{CATEGORY_LABELS[code]}</option>
                ))}
              </Select>
            </Field>

            <Field label="Confirmed severity" hint={`Minimum for this category: Level ${minSeverity}`}>
              <Select
                value={severity}
                onChange={(e) => {
                  setSeverity(enforceMinimumSeverity(categoryCode, Number(e.target.value), minSeverity));
                  setAiOverridden(Boolean(aiResult));
                }}
              >
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <option key={lvl} value={lvl} disabled={lvl < minSeverity}>
                    Level {lvl} — {SEVERITY_LEVELS[lvl].name} ({SEVERITY_LEVELS[lvl].meaning})
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="flex justify-between pt-2">
            <Button type="button" variant="secondary" onClick={() => setStep(0)}>Back</Button>
            <Button type="button" onClick={() => setStep(2)}>Continue to Location</Button>
          </div>
        </Card>
      )}

      {/* Step 3: Location */}
      {step === 2 && (
        <Card className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-[#14243B]">Step 3 — Select Location</h3>
              <p className="text-sm text-[#657184]">Click or drag the map marker to pin the issue. GPS is optional and only requested when clicked.</p>
            </div>
            <Button type="button" variant="secondary" onClick={handleUseGPS} loading={gpsBusy}>
              <LocateFixed className="h-4 w-4" aria-hidden="true" />
              Use My Current Location
            </Button>
          </div>

          {locationError && <ErrorBanner message={locationError} />}

          <div className="grid sm:grid-cols-2 gap-4">
            <Field label="City (loaded from database)">
              <Select
                value={cityId}
                onChange={(e) => {
                  const id = e.target.value;
                  setCityId(id);
                  setAreaId('');
                  const city = refData?.cities.find((c) => c.id === id);
                  if (city) setCoords([city.center_lat, city.center_lng]);
                }}
                required
              >
                <option value="">Select city</option>
                {(refData?.cities ?? []).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
            </Field>

            <Field label="Area / Neighbourhood">
              <Select
                value={areaId}
                onChange={(e) => {
                  const id = e.target.value;
                  setAreaId(id);
                  const area = areasForCity.find((a) => a.id === id);
                  if (area?.center_lat && area?.center_lng) {
                    setCoords([area.center_lat, area.center_lng]);
                  }
                }}
                disabled={!cityId}
                required
              >
                <option value="">Select area</option>
                {areasForCity.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </Field>
          </div>

          <CivicMap center={coords} zoom={14} height="360px" selectedPosition={coords} onPickLocation={(lat, lng) => void handlePickMap(lat, lng)} />

          <Field label="Location details (reverse-geocoded via OpenStreetMap Nominatim)">
            <Input
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              placeholder="Click map or enter nearest landmark/street"
            />
          </Field>

          <div className="flex justify-between pt-2">
            <Button type="button" variant="secondary" onClick={() => setStep(1)}>Back</Button>
            <Button type="button" disabled={!cityId || !areaId} onClick={() => setStep(3)}>Continue to Details</Button>
          </div>
        </Card>
      )}

      {/* Step 4: Details */}
      {step === 3 && (
        <Card className="space-y-4">
          <h3 className="text-lg font-bold text-[#14243B]">Step 4 — Problem Details</h3>
          <Field label="Short title" hint="Example: Deep pothole near F-10 Markaz entrance">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} minLength={5} maxLength={120} required />
          </Field>
          <Field label="Description" hint="Describe visibility, safety risk, and how long it has been present.">
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} minLength={15} maxLength={2000} required />
          </Field>

          <label className="flex items-start gap-2.5 rounded-lg border border-[#E2E7EE] bg-[#F4F6F8] p-3.5 text-sm text-[#14243B]">
            <input
              type="checkbox"
              checked={isAnonymous}
              onChange={(e) => setIsAnonymous(e.target.checked)}
              className="mt-0.5 accent-[#F47721]"
            />
            <span>
              <strong>Submit anonymously</strong> — hides your name from public displays, maps, and community views while retaining secure internal ownership for status updates and verification.
            </span>
          </label>

          <div className="flex justify-between pt-2">
            <Button type="button" variant="secondary" onClick={() => setStep(2)}>Back</Button>
            <Button
              type="button"
              disabled={title.trim().length < 5 || description.trim().length < 15}
              onClick={() => {
                setStep(4);
                void handleCheckDuplicates();
              }}
            >
              Review & Check Duplicates
            </Button>
          </div>
        </Card>
      )}

      {/* Step 5: Review, Duplicate Check & Submit */}
      {step === 4 && (
        <Card className="space-y-5">
          <h3 className="text-lg font-bold text-[#14243B]">Step 5 — Review & Submit</h3>

          {submitError && <ErrorBanner message={submitError} />}

          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            {previewUrl && (
              <img src={previewUrl} alt="Final report preview" className="h-48 w-full rounded-lg object-cover border border-[#E2E7EE]" />
            )}
            <div className="space-y-1.5">
              <p><span className="text-[#657184]">Title:</span> <strong className="text-[#14243B]">{title}</strong></p>
              <p><span className="text-[#657184]">Category:</span> {CATEGORY_LABELS[categoryCode]}</p>
              <p><span className="text-[#657184]">Severity:</span> Level {severity} ({SEVERITY_LEVELS[severity]?.name})</p>
              <p>
                <span className="text-[#657184]">Location:</span>{' '}
                {refData?.areas.find((a) => a.id === areaId)?.name}, {refData?.cities.find((c) => c.id === cityId)?.name}
              </p>
              <p><span className="text-[#657184]">Anonymous:</span> {isAnonymous ? 'Yes (identity hidden publicly)' : 'No'}</p>
              <p className="text-[#657184] pt-1">{description}</p>
            </div>
          </div>

          {dupBusy && <p className="text-xs text-[#657184]">Checking for similar open reports within 30 days...</p>}

          {dupChecked && duplicates.length > 0 && !dupConfirmedDifferent && (
            <div className="rounded-xl border border-[#F3D7B3] bg-[#FFF8EE] p-4 space-y-3">
              <p className="text-sm font-bold text-[#7A4A0B]">Possible duplicate report(s) found nearby</p>
              <p className="text-xs text-[#7A4A0B]">Support an existing open report to avoid duplicate cases, or confirm this is a different problem.</p>
              {duplicates.map((d) => (
                <div key={d.id} className="bg-white border border-[#E2E7EE] rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-[#657184]">{d.tracking_code} · {formatDistance(d.distance_meters)} away</p>
                    <p className="text-sm font-semibold text-[#14243B]">{d.title}</p>
                    <p className="text-xs text-[#657184]">{d.support_count} supporters · {d.status.replace(/_/g, ' ')}</p>
                  </div>
                  <Button size="sm" onClick={() => void handleSupportExisting(d.id)}>Support This Report</Button>
                </div>
              ))}
              <Button size="sm" variant="secondary" onClick={() => setDupConfirmedDifferent(true)}>
                This Is a Different Problem
              </Button>
            </div>
          )}

          {!profile && (
            <ConfigNotice
              title="Sign in required to submit"
              message="This is a live preview of the 5-step Report Wizard. Sign in or create a free citizen account to save this report and receive a tracking code."
            />
          )}

          <div className="flex justify-between pt-2">
            <Button type="button" variant="secondary" onClick={() => setStep(3)}>Back</Button>
            {profile ? (
              <Button
                type="button"
                loading={submitBusy}
                disabled={duplicates.length > 0 && !dupConfirmedDifferent}
                onClick={handleSubmit}
              >
                Submit Report
              </Button>
            ) : (
              <div className="flex gap-2">
                <Link to="/login"><Button type="button">Sign In to Submit</Button></Link>
                <Link to="/signup"><Button type="button" variant="secondary">Create Account</Button></Link>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
