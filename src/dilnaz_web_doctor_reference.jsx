// ============================================================================
// DilNaz — Ophthalmologist web app (desktop)
// ----------------------------------------------------------------------------
// Deployable React source. Runs in a real Vite/Next project, NOT as a live
// preview here (it needs a configured Supabase project — keys + network).
//
//   npm install @supabase/supabase-js lucide-react
//   Place dilnaz_supabase.js alongside this file.
//
// It reads the pending referral queue and writes diagnosis / treatment /
// follow-up — the downstream half of the loop. Capture stays on the phone.
// Design matches the mobile app: teal-900 + amber, serif headings, the iris
// ring, monospace for clinical measurements — adapted to a desktop sidebar.
// ============================================================================

import React, { useState, useEffect } from 'react';
import {
  Eye, Stethoscope, ClipboardList, Calendar, LogOut, MapPin, Phone, Home,
  Search, ChevronRight, Check, FileText, Heart, Plus, Loader2, AlertTriangle,
  CheckCircle2, Sparkles, Maximize2, Zap, Star, Clock, ArrowRight, X
} from 'lucide-react';
import {
  getSession, getAppUser, signOut,
  getReferralQueue, getCaseDetail, getScreeningImageUrls, getFollowups,
  saveDiagnosis, saveTreatment, scheduleFollowup, acknowledgeReferral, onNewReferral,
} from './dilnaz_supabase';

// Great-circle distance (km) so the queue can show how far each child is.
const haversineKm = (a, b) => {
  if (!a || !b) return null;
  const R = 6371, rad = (d) => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat/2)**2 + Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

// ---- shared bits -----------------------------------------------------------
const IrisRing = ({ size = 40 }) => (
  <svg viewBox="0 0 100 100" width={size} height={size}>
    <defs>
      <radialGradient id="iris-web" cx="50%" cy="50%">
        <stop offset="0%" stopColor="#1a1a1a" /><stop offset="35%" stopColor="#1a1a1a" />
        <stop offset="38%" stopColor="#8B6F3F" /><stop offset="60%" stopColor="#C8923D" />
        <stop offset="80%" stopColor="#8B6F3F" /><stop offset="100%" stopColor="#5C4A2A" />
      </radialGradient>
    </defs>
    <circle cx="50" cy="50" r="48" fill="#FAF7F2" />
    <circle cx="50" cy="50" r="42" fill="url(#iris-web)" />
    <circle cx="50" cy="50" r="14" fill="#0a0a0a" />
    <circle cx="44" cy="44" r="4" fill="#FAF7F2" opacity="0.9" />
  </svg>
);

const Badge = ({ children, tone = 'default' }) => {
  const tones = {
    default: 'bg-stone-100 text-stone-700',
    success: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    warning: 'bg-amber-50 text-amber-700 border border-amber-200',
    danger: 'bg-rose-50 text-rose-700 border border-rose-200',
    info: 'bg-teal-50 text-teal-800 border border-teal-200',
  };
  return <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${tones[tone]}`}>{children}</span>;
};

const Button = ({ children, onClick, variant = 'primary', icon: Icon, disabled, className = '' }) => {
  const v = {
    primary: 'bg-teal-900 text-white hover:bg-teal-800',
    secondary: 'bg-stone-100 text-stone-900 hover:bg-stone-200 border border-stone-200',
    accent: 'bg-amber-500 text-white hover:bg-amber-600',
    ghost: 'text-teal-900 hover:bg-stone-100',
  }[variant];
  return (
    <button onClick={onClick} disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all active:scale-[0.98] disabled:opacity-40 ${v} ${className}`}>
      {Icon && <Icon size={16} />}{children}
    </button>
  );
};

// ===========================================================================
// LOGIN
// ===========================================================================
const Login = ({ onSignedIn }) => (
  <div className="min-h-screen bg-stone-50 flex items-center justify-center p-6">
    <div className="w-full max-w-sm text-center">
      <div className="flex justify-center mb-6"><IrisRing size={88} /></div>
      <h1 className="font-serif text-4xl text-stone-900">DilNaz</h1>
      <p className="text-sm text-teal-900 mb-1">Clinician console</p>
      <p className="text-sm text-stone-500 mb-8">Review referrals, confirm diagnoses, and plan treatment.</p>
      <div className="space-y-3">
        <Button onClick={() => onSignedIn('google')} variant="secondary" className="w-full">Continue with Google</Button>
        <Button onClick={() => onSignedIn('email')} variant="secondary" className="w-full">Continue with email</Button>
      </div>
      <p className="text-[11px] text-stone-400 mt-6">Registered ophthalmologists only. Prototype — not for clinical use.</p>
    </div>
  </div>
);

// ===========================================================================
// SIDEBAR
// ===========================================================================
const Sidebar = ({ user, current, onNav, pending, onLogout }) => {
  const items = [
    { id: 'queue', label: 'Referral queue', icon: ClipboardList, badge: pending },
    { id: 'followups', label: 'Follow-ups', icon: Calendar },
  ];
  return (
    <aside className="w-64 shrink-0 bg-teal-950 text-stone-100 flex flex-col h-screen sticky top-0">
      <div className="p-5 flex items-center gap-3 border-b border-teal-800/50">
        <IrisRing size={36} />
        <div><p className="font-serif text-xl">DilNaz</p><p className="text-[10px] text-teal-300/70 uppercase tracking-wider">Clinician</p></div>
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {items.map(it => {
          const Icon = it.icon; const active = current === it.id;
          return (
            <button key={it.id} onClick={() => onNav(it.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-colors ${active ? 'bg-teal-800 text-white' : 'text-teal-200/80 hover:bg-teal-900/60'}`}>
              <Icon size={18} /><span className="flex-1 text-left">{it.label}</span>
              {it.badge > 0 && <span className="bg-amber-500 text-white text-[10px] font-bold rounded-full px-2 py-0.5">{it.badge}</span>}
            </button>
          );
        })}
      </nav>
      <div className="p-3 border-t border-teal-800/50">
        <div className="flex items-center gap-3 px-2 py-2">
          <div className="w-9 h-9 rounded-full bg-teal-700 flex items-center justify-center font-serif">{user?.name?.[0] || 'D'}</div>
          <div className="flex-1 min-w-0"><p className="text-sm truncate">{user?.name}</p><p className="text-[10px] text-teal-300/60 truncate">BM&DC {user?.bmdc}</p></div>
        </div>
        <button onClick={onLogout} className="w-full flex items-center gap-2 px-3 py-2 mt-1 rounded-xl text-sm text-teal-200/70 hover:bg-teal-900/60">
          <LogOut size={16} /> Sign out
        </button>
      </div>
    </aside>
  );
};

// ===========================================================================
// QUEUE
// ===========================================================================
const Queue = ({ rows, loading, onOpen }) => {
  const [q, setQ] = useState('');
  const filtered = rows.filter(r => r.patient?.name?.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="p-8 max-w-5xl">
      <div className="flex items-end justify-between mb-6">
        <div>
          <h1 className="font-serif text-3xl text-stone-900">Referral queue</h1>
          <p className="text-sm text-stone-500 mt-1">{rows.length} children awaiting review</p>
        </div>
        <div className="relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name"
            className="pl-9 pr-4 py-2.5 bg-white border border-stone-200 rounded-xl text-sm focus:outline-none focus:border-teal-700 w-64" />
        </div>
      </div>

      {loading ? (
        <div className="flex items-center gap-2 text-stone-500 text-sm"><Loader2 size={16} className="animate-spin" /> Loading queue…</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center">
          <CheckCircle2 size={32} className="text-emerald-500 mx-auto mb-2" />
          <p className="text-stone-600">Queue is clear.</p>
          <p className="text-sm text-stone-400 mt-1">New referrals appear here the moment a screener sends one.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map(r => {
            const doctorCoords = null; // optionally the doctor's location, to compute distance
            const km = haversineKm(doctorCoords, r.origin_coords);
            return (
              <button key={r.id} onClick={() => onOpen(r)}
                className="w-full bg-white border border-stone-200 rounded-2xl p-4 flex items-center gap-4 hover:border-teal-300 transition-colors text-left">
                <div className="w-11 h-11 rounded-full bg-rose-50 text-rose-700 flex items-center justify-center font-serif text-lg shrink-0">
                  {r.patient?.name?.[0]}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-stone-900">{r.patient?.name}</p>
                    {r.screening?.urgent && <Badge tone="danger">Urgent</Badge>}
                  </div>
                  <p className="text-xs text-stone-500 mt-0.5">Age {r.patient?.age} · {r.patient?.address || 'No address'}</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {(r.screening?.flags || []).slice(0, 4).map(f => <Badge key={f} tone="warning">{f}</Badge>)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-stone-400">{new Date(r.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
                  <p className="text-xs text-stone-500 mt-1 flex items-center gap-1 justify-end">
                    <MapPin size={11} /> via {r.origin === 'residence' ? 'home' : 'site'}
                  </p>
                </div>
                <ChevronRight size={18} className="text-stone-300" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ===========================================================================
// CASE DETAIL
// ===========================================================================
const eyeStr = (e) => e ? `${e.sphere} / ${e.cylinder} × ${e.axis}°` : '—';

const CaseDetail = ({ referral, onBack, onSaved }) => {
  const [data, setData] = useState(null);
  const [images, setImages] = useState([]);
  const [tab, setTab] = useState('overview'); // overview | diagnose | treat | followup
  const patientId = referral.patient.id;
  const screening = referral.screening;

  useEffect(() => {
    (async () => {
      setData(await getCaseDetail(patientId));
      setImages(await getScreeningImageUrls(screening.id));
      acknowledgeReferral(referral.id).catch(() => {});
    })();
  }, [patientId]);

  const refresh = async () => setData(await getCaseDetail(patientId));
  const diagnosis = data?.diagnoses?.[0];
  const treatment = data?.treatments?.[0];

  return (
    <div className="p-8 max-w-4xl">
      <button onClick={onBack} className="text-sm text-teal-800 mb-4 flex items-center gap-1 hover:underline">
        <ChevronRight size={14} className="rotate-180" /> Back to queue
      </button>

      <div className="bg-white border border-stone-200 rounded-2xl p-6 mb-5">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-full bg-teal-50 text-teal-900 flex items-center justify-center font-serif text-2xl">{referral.patient.name[0]}</div>
          <div className="flex-1">
            <h1 className="font-serif text-2xl text-stone-900">{referral.patient.name}</h1>
            <p className="text-sm text-stone-500">Age {referral.patient.age} · {referral.patient.address}</p>
            {referral.patient.phone && <p className="text-sm text-teal-800 mt-1 flex items-center gap-1"><Phone size={12} /> {referral.patient.phone}</p>}
          </div>
          <Badge tone={screening.verdict === 'PASS' ? 'success' : 'danger'}>{screening.verdict}</Badge>
        </div>
      </div>

      {/* tabs */}
      <div className="flex gap-1 mb-5 bg-stone-100 rounded-xl p-1 w-fit">
        {[['overview','Screening'],['diagnose','Diagnosis'],['treat','Treatment'],['followup','Follow-up']].map(([id,label]) => (
          <button key={id} onClick={() => setTab(id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab === id ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'}`}>{label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-5">
          <div className="bg-white border border-stone-200 rounded-2xl p-6">
            <div className="flex flex-wrap gap-2 mb-4">
              <Badge tone="info"><Sparkles size={11} /> AI confidence {(screening.confidence * 100).toFixed(0)}%</Badge>
              <Badge><Maximize2 size={11} /> {screening.headset ? `Headset ${screening.arm_in}" arm` : `${(screening.working_distance_m*39.37).toFixed(0)} in`}</Badge>
              {screening.ir_mode && <Badge><Zap size={11} /> IR</Badge>}
              {(screening.flags || []).map(f => <Badge key={f} tone="warning">{f}</Badge>)}
            </div>
            <table className="w-full text-sm">
              <thead><tr className="text-stone-400 text-xs uppercase tracking-wider">
                <th className="text-left font-medium pb-2">Eye</th><th className="text-left font-medium pb-2">Sphere / Cyl × Axis</th><th className="text-left font-medium pb-2">Pupil</th>
              </tr></thead>
              <tbody className="font-mono">
                <tr className="border-t border-stone-100"><td className="py-2 text-stone-500">OD</td><td>{eyeStr(screening.right_eye)}</td><td>{screening.right_eye?.pupil} mm</td></tr>
                <tr className="border-t border-stone-100"><td className="py-2 text-stone-500">OS</td><td>{eyeStr(screening.left_eye)}</td><td>{screening.left_eye?.pupil} mm</td></tr>
                <tr className="border-t border-stone-100"><td className="py-2 text-stone-500">Align</td><td>{screening.alignment}°</td><td></td></tr>
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl p-6">
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3">Captured images</p>
            {images.length === 0 ? (
              <p className="text-sm text-stone-400">No images attached, or still loading.</p>
            ) : (
              <div className="flex gap-3 flex-wrap">
                {images.map((url, i) => <img key={i} src={url} alt={`frame ${i+1}`} className="w-40 h-40 object-cover rounded-xl border border-stone-200" />)}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'diagnose' && <DiagnosisForm referral={referral} existing={diagnosis} onSaved={async () => { await refresh(); onSaved?.(); setTab('treat'); }} />}
      {tab === 'treat' && <TreatmentForm patientId={patientId} diagnosis={diagnosis} existing={treatment} onSaved={async () => { await refresh(); setTab('followup'); }} />}
      {tab === 'followup' && <FollowupPanel patientId={patientId} treatment={treatment} followups={data?.followups || []} onSaved={refresh} />}
    </div>
  );
};

const DIAGNOSIS_PRESETS = [
  'Mild myopia, both eyes', 'Refractive amblyopia, left eye', 'Anisometropic amblyopia',
  'Intermittent exotropia', 'Congenital esotropia', 'Hyperopic astigmatism',
  'Strabismic amblyopia', 'Normal — false referral',
];

const DiagnosisForm = ({ referral, existing, onSaved }) => {
  const [primary, setPrimary] = useState(existing?.primary_dx || '');
  const [notes, setNotes] = useState(existing?.notes || '');
  const [saving, setSaving] = useState(false);

  if (existing) return (
    <div className="bg-white border border-stone-200 rounded-2xl p-6">
      <div className="flex items-center justify-between mb-2"><p className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Final diagnosis</p><Badge tone="info">Recorded</Badge></div>
      <p className="font-serif text-lg text-stone-900">{existing.primary_dx}</p>
      {existing.notes && <p className="text-sm text-stone-600 mt-2">{existing.notes}</p>}
    </div>
  );

  const save = async () => {
    setSaving(true);
    try {
      await saveDiagnosis({ referralId: referral.id, patientId: referral.patient.id, primaryDx: primary, notes });
      onSaved();
    } finally { setSaving(false); }
  };

  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
      <div>
        <label className="text-xs font-medium text-stone-500 uppercase tracking-wider">Primary diagnosis</label>
        <input value={primary} onChange={e => setPrimary(e.target.value)} placeholder="Type or pick below"
          className="w-full mt-1 px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:border-teal-700" />
      </div>
      <div className="flex flex-wrap gap-2">
        {DIAGNOSIS_PRESETS.map(p => (
          <button key={p} onClick={() => setPrimary(p)}
            className={`text-xs px-3 py-1.5 rounded-full border ${primary === p ? 'bg-teal-900 text-white border-teal-900' : 'bg-white border-stone-200 text-stone-700'}`}>{p}</button>
        ))}
      </div>
      <div>
        <label className="text-xs font-medium text-stone-500 uppercase tracking-wider">Clinical notes</label>
        <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={4} placeholder="Examination findings, plan rationale…"
          className="w-full mt-1 px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:border-teal-700 resize-none" />
      </div>
      <Button onClick={save} disabled={!primary || saving} icon={saving ? Loader2 : Check}>{saving ? 'Saving…' : 'Save diagnosis'}</Button>
    </div>
  );
};

const TREATMENT_MODULES = ['Color vision test', 'Amblyopia training', 'Vision exercises', 'Occlusion patching', 'Atropine 0.01%', 'DIMS spectacles'];

const TreatmentForm = ({ patientId, diagnosis, existing, onSaved }) => {
  const [plan, setPlan] = useState(existing?.plan || '');
  const [modules, setModules] = useState(existing?.modules || []);
  const [saving, setSaving] = useState(false);

  if (!diagnosis) return <div className="bg-white border border-stone-200 rounded-2xl p-6 text-sm text-stone-500">Record a diagnosis first.</div>;
  if (existing) return (
    <div className="bg-white border border-stone-200 rounded-2xl p-6">
      <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-2">Treatment plan</p>
      <p className="text-sm text-stone-900">{existing.plan}</p>
      <div className="flex flex-wrap gap-1.5 mt-3">{(existing.modules||[]).map(m => <Badge key={m} tone="info">{m}</Badge>)}</div>
    </div>
  );

  const save = async () => {
    setSaving(true);
    try { await saveTreatment({ diagnosisId: diagnosis.id, patientId, plan, modules }); onSaved(); }
    finally { setSaving(false); }
  };

  return (
    <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
      <div>
        <label className="text-xs font-medium text-stone-500 uppercase tracking-wider">Plan summary</label>
        <textarea value={plan} onChange={e => setPlan(e.target.value)} rows={4} placeholder="Glasses prescription, patching schedule, atropine, review dates…"
          className="w-full mt-1 px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:border-teal-700 resize-none" />
      </div>
      <div>
        <p className="text-xs font-medium text-stone-500 uppercase tracking-wider mb-2">Prescribe modules</p>
        <div className="flex flex-wrap gap-2">
          {TREATMENT_MODULES.map(m => {
            const on = modules.includes(m);
            return <button key={m} onClick={() => setModules(p => on ? p.filter(x=>x!==m) : [...p, m])}
              className={`text-xs px-3 py-1.5 rounded-full border ${on ? 'bg-teal-900 text-white border-teal-900' : 'bg-white border-stone-200 text-stone-700'}`}>{m}</button>;
          })}
        </div>
      </div>
      <Button onClick={save} disabled={!plan || saving} icon={saving ? Loader2 : Check}>{saving ? 'Saving…' : 'Save plan'}</Button>
    </div>
  );
};

const FollowupPanel = ({ patientId, treatment, followups, onSaved }) => {
  const [date, setDate] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  if (!treatment) return <div className="bg-white border border-stone-200 rounded-2xl p-6 text-sm text-stone-500">Create a treatment plan first.</div>;

  const add = async () => {
    setSaving(true);
    try { await scheduleFollowup({ treatmentId: treatment.id, patientId, dueDate: date, note }); setDate(''); setNote(''); onSaved(); }
    finally { setSaving(false); }
  };

  return (
    <div className="space-y-4">
      {followups.length > 0 && (
        <div className="bg-white border border-stone-200 rounded-2xl p-6">
          <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3">Scheduled</p>
          <div className="space-y-2">
            {followups.map(f => (
              <div key={f.id} className="flex items-center gap-3 text-sm">
                <Calendar size={14} className="text-teal-700" />
                <span className="text-stone-900">{new Date(f.due_date).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })}</span>
                <span className="text-stone-500 text-xs">{f.note}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      <div className="bg-white border border-stone-200 rounded-2xl p-6 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-stone-500 uppercase tracking-wider">Date</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)}
              className="w-full mt-1 px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:border-teal-700" />
          </div>
          <div>
            <label className="text-xs font-medium text-stone-500 uppercase tracking-wider">Purpose</label>
            <input value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Recheck acuity"
              className="w-full mt-1 px-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm focus:outline-none focus:border-teal-700" />
          </div>
        </div>
        <Button onClick={add} disabled={!date || saving} icon={Plus}>Schedule follow-up</Button>
      </div>
    </div>
  );
};

// ===========================================================================
// FOLLOW-UPS (across all patients)
// ===========================================================================
const Followups = () => {
  const [rows, setRows] = useState([]);
  useEffect(() => { getFollowups().then(setRows); }, []);
  return (
    <div className="p-8 max-w-3xl">
      <h1 className="font-serif text-3xl text-stone-900 mb-6">Follow-ups</h1>
      {rows.length === 0 ? (
        <div className="bg-white border border-stone-200 rounded-2xl p-12 text-center">
          <Calendar size={32} className="text-stone-300 mx-auto mb-2" /><p className="text-stone-500">Nothing scheduled.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map(f => {
            const overdue = new Date(f.due_date) < new Date() && f.status === 'scheduled';
            return (
              <div key={f.id} className="bg-white border border-stone-200 rounded-2xl p-4 flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center ${overdue ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>
                  <span className="text-base font-serif">{new Date(f.due_date).getDate()}</span>
                  <span className="text-[9px] uppercase">{new Date(f.due_date).toLocaleDateString('en-GB',{month:'short'})}</span>
                </div>
                <div className="flex-1"><p className="text-sm font-medium text-stone-900">{f.patient?.name}</p><p className="text-xs text-stone-500">{f.note}</p></div>
                {overdue && <Badge tone="danger">Overdue</Badge>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// ===========================================================================
// ROOT
// ===========================================================================
export default function App() {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [nav, setNav] = useState('queue');
  const [queue, setQueue] = useState([]);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [openCase, setOpenCase] = useState(null);

  useEffect(() => {
    (async () => {
      const session = await getSession();
      if (session) setUser(await getAppUser());
      setBooting(false);
    })();
  }, []);

  const loadQueue = async () => {
    setLoadingQueue(true);
    try { setQueue(await getReferralQueue()); } catch (e) { console.error(e); }
    setLoadingQueue(false);
  };

  useEffect(() => {
    if (!user) return;
    loadQueue();
    const sub = onNewReferral(() => loadQueue());        // live updates
    return () => { sub?.unsubscribe?.(); };
  }, [user]);

  if (booting) return <div className="min-h-screen bg-stone-50 flex items-center justify-center"><IrisRing size={72} /></div>;

  if (!user) return <Login onSignedIn={async () => { /* run real auth, then: */ setUser(await getAppUser()); }} />;

  return (
    <div className="flex bg-stone-50 min-h-screen">
      <Sidebar user={user} current={nav} pending={queue.length} onLogout={async () => { await signOut(); setUser(null); }}
        onNav={(n) => { setNav(n); setOpenCase(null); }} />
      <main className="flex-1 overflow-auto">
        {openCase
          ? <CaseDetail referral={openCase} onBack={() => { setOpenCase(null); loadQueue(); }} onSaved={loadQueue} />
          : nav === 'queue'
            ? <Queue rows={queue} loading={loadingQueue} onOpen={setOpenCase} />
            : <Followups />}
      </main>
    </div>
  );
}
