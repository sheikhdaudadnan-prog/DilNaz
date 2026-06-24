import React, { useState, useEffect, useRef } from 'react';
import './storage';  // wires window.storage (local mode by default, Supabase when configured)
import {
  Eye, Camera, MapPin, User, Users, Stethoscope, Heart, Bell, Calendar,
  Activity, Plus, ChevronRight, ChevronLeft, Check, X, AlertCircle, Phone,
  Home, FileText, Brain, Palette, Target, LogOut, Search, Clock, Send,
  Loader2, CheckCircle2, AlertTriangle, Sparkles, ArrowRight, Info,
  Crosshair, Zap, ScanEye, Baby, GraduationCap, ClipboardList, Award,
  TrendingUp, Maximize2, Star, MessageCircle, Navigation,
  ShieldCheck, KeyRound, ExternalLink, Database, Upload, GitBranch
} from 'lucide-react';

// ============ MOCK DATA ============
const MOCK_OPHTHALMOLOGISTS = [
  { id: 1, name: "Dr. Rashida Begum", spec: "Pediatric Ophthalmology", hosp: "BSMMU", dist: 2.3, rating: 4.8, lat: 23.7395, lng: 90.3947 },
  { id: 2, name: "Dr. Mahbub Rahman", spec: "Strabismus & Amblyopia", hosp: "Ispahani Eye Hospital", dist: 3.1, rating: 4.7, lat: 23.7806, lng: 90.4023 },
  { id: 3, name: "Dr. Fatema Akhter", spec: "Pediatric Eye Care", hosp: "Dhaka Medical", dist: 4.5, rating: 4.6, lat: 23.7252, lng: 90.3963 },
  { id: 4, name: "Dr. Imran Khan", spec: "Refractive Surgery", hosp: "Square Hospital", dist: 5.2, rating: 4.9, lat: 23.7515, lng: 90.3791 },
];

const ISHIHARA_PLATES = [
  { id: 1, number: "12", colors: ["#D87B5C", "#B8A85C", "#7C6F4D"], normal: "12", deficient: "12" },
  { id: 2, number: "8", colors: ["#A8C97C", "#C97C7C", "#7CA8C9"], normal: "8", deficient: "3" },
  { id: 3, number: "29", colors: ["#7CA875", "#C97C7C", "#A85C5C"], normal: "29", deficient: "70" },
  { id: 4, number: "5", colors: ["#C97C7C", "#7CA875", "#9C9C5C"], normal: "5", deficient: "2" },
];

// Clinical observations — the AI uses these as priors when interpreting the capture.
// Without these the system has no clinical context, which is why a child with myopia
// could otherwise come back as "Pass."
const CONCERN_OPTIONS = [
  { id: 'distance', label: 'Trouble seeing far away',          hint: 'Blackboard, TV, distant signs' },
  { id: 'near',     label: 'Trouble seeing up close',          hint: 'Holds books or phone very close' },
  { id: 'squint',   label: 'Squints to see clearly',           hint: 'Narrows eyelids to focus' },
  { id: 'misalign', label: 'Eye turns in or drifts out',       hint: 'Cross-eyed or wandering eye' },
  { id: 'tilt',     label: 'Tilts or turns head to see',       hint: 'Compensates by head posture' },
  { id: 'rub',      label: 'Frequent eye rubbing or headaches',hint: 'Especially after reading or screens' },
  { id: 'white',    label: 'White reflex in flash photos',     hint: 'Urgent — may indicate serious cause' },
  { id: 'family',   label: 'Family history of vision problems',hint: 'Parents or siblings affected' },
];

// ============ HELPER COMPONENTS ============
const Card = ({ children, className = "", onClick }) => (
  <div onClick={onClick} className={`bg-white rounded-2xl border border-stone-200/80 ${onClick ? 'cursor-pointer active:scale-[0.98] transition-transform' : ''} ${className}`}>
    {children}
  </div>
);

const Badge = ({ children, tone = "default" }) => {
  const tones = {
    default: "bg-stone-100 text-stone-700",
    success: "bg-emerald-50 text-emerald-700 border border-emerald-200",
    warning: "bg-amber-50 text-amber-700 border border-amber-200",
    danger: "bg-rose-50 text-rose-700 border border-rose-200",
    info: "bg-teal-50 text-teal-800 border border-teal-200",
  };
  return <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${tones[tone]}`}>{children}</span>;
};

const Button = ({ children, onClick, variant = "primary", className = "", disabled, icon: Icon }) => {
  const variants = {
    primary: "bg-teal-900 text-white hover:bg-teal-800 active:bg-teal-950",
    secondary: "bg-stone-100 text-stone-900 hover:bg-stone-200 border border-stone-200",
    accent: "bg-amber-500 text-white hover:bg-amber-600",
    ghost: "text-teal-900 hover:bg-stone-100",
    danger: "bg-rose-600 text-white hover:bg-rose-700",
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl font-medium text-sm transition-all active:scale-[0.97] disabled:opacity-40 disabled:cursor-not-allowed ${variants[variant]} ${className}`}
    >
      {Icon && <Icon size={18} />}
      {children}
    </button>
  );
};

const Field = ({ label, optional, children }) => (
  <div className="space-y-1.5">
    <label className="text-xs font-medium text-stone-600 tracking-wide uppercase flex items-center gap-1.5">
      {label}
      {optional && <span className="text-stone-400 normal-case tracking-normal text-[10px]">optional</span>}
    </label>
    {children}
  </div>
);

const Input = ({ value, onChange, type = "text", placeholder }) => (
  <input
    type={type}
    value={value || ""}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-teal-700 focus:bg-white transition-colors"
  />
);

// Iris ring — signature visual element
const IrisRing = ({ size = 80, animated = false, intensity = 1 }) => (
  <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
    <svg viewBox="0 0 100 100" width={size} height={size}>
      <defs>
        <radialGradient id={`iris-${size}`} cx="50%" cy="50%">
          <stop offset="0%" stopColor="#1a1a1a" />
          <stop offset="35%" stopColor="#1a1a1a" />
          <stop offset="38%" stopColor="#8B6F3F" />
          <stop offset="60%" stopColor="#C8923D" />
          <stop offset="80%" stopColor="#8B6F3F" />
          <stop offset="100%" stopColor="#5C4A2A" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="48" fill="#FAF7F2" />
      <circle cx="50" cy="50" r="42" fill={`url(#iris-${size})`} opacity={intensity} className={animated ? "animate-pulse" : ""} />
      {[...Array(24)].map((_, i) => (
        <line
          key={i}
          x1="50" y1="50"
          x2={50 + 28 * Math.cos((i * Math.PI * 2) / 24)}
          y2={50 + 28 * Math.sin((i * Math.PI * 2) / 24)}
          stroke="#3a2a1a"
          strokeWidth="0.3"
          opacity="0.5"
        />
      ))}
      <circle cx="50" cy="50" r="14" fill="#0a0a0a" />
      <circle cx="44" cy="44" r="4" fill="#FAF7F2" opacity="0.9" />
      <circle cx="55" cy="55" r="1.5" fill="#FAF7F2" opacity="0.5" />
    </svg>
  </div>
);

const AppHeader = ({ title, onBack, action }) => (
  <header className="sticky top-0 z-30 bg-stone-50/90 backdrop-blur-md border-b border-stone-200/60 px-4 py-3 flex items-center gap-3">
    {onBack && (
      <button onClick={onBack} className="p-2 -ml-2 rounded-full hover:bg-stone-100 active:scale-95">
        <ChevronLeft size={22} className="text-stone-700" />
      </button>
    )}
    <h1 className="text-lg font-serif text-stone-900 flex-1 truncate">{title}</h1>
    {action}
  </header>
);

const BottomNav = ({ current, onNav, role }) => {
  const items = role === 'doctor' ? [
    { id: 'home', label: 'Queue', icon: ClipboardList },
    { id: 'patients', label: 'Patients', icon: Users },
    { id: 'followup', label: 'Follow-up', icon: Calendar },
    { id: 'analytics', label: 'Insights', icon: TrendingUp },
    { id: 'profile', label: 'Profile', icon: User },
  ] : [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'patients', label: 'Patients', icon: Users },
    { id: 'treatment', label: 'Treatment', icon: Heart },
    { id: 'analytics', label: 'Insights', icon: TrendingUp },
    { id: 'profile', label: 'Profile', icon: User },
  ];
  return (
    <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-stone-200 px-2 py-2 flex justify-around" style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))' }}>
      {items.map(item => {
        const Icon = item.icon;
        const active = current === item.id;
        return (
          <button
            key={item.id}
            onClick={() => onNav(item.id)}
            className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl transition-colors ${active ? 'text-teal-900' : 'text-stone-400'}`}
          >
            <Icon size={22} strokeWidth={active ? 2.4 : 1.8} />
            <span className={`text-[10px] font-medium ${active ? 'text-teal-900' : 'text-stone-500'}`}>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

// ============ STORAGE ============
const STORAGE_KEY = 'patients_v1';
const SESSION_KEY = 'session_v1';

const loadPatients = async () => {
  try {
    const r = await window.storage.get(STORAGE_KEY);
    if (!r) return [];
    return JSON.parse(r.value);
  } catch (e) {
    if (String(e?.message || e).toLowerCase().includes('not found')) return [];
    console.warn('loadPatients failed:', e);
    return [];
  }
};

const savePatients = async (list) => {
  try {
    await window.storage.set(STORAGE_KEY, JSON.stringify(list));
    return { ok: true };
  } catch (e) {
    console.error('savePatients failed:', e);
    return { ok: false, error: e?.message || 'Storage unavailable' };
  }
};

const loadSession = async () => {
  try {
    const r = await window.storage.get(SESSION_KEY);
    if (!r) return null;
    return JSON.parse(r.value);
  } catch { return null; }
};

const saveSession = async (session) => {
  try { await window.storage.set(SESSION_KEY, JSON.stringify(session)); return true; }
  catch (e) { console.error('saveSession failed:', e); return false; }
};

const clearSession = async () => {
  try { await window.storage.delete(SESSION_KEY); } catch { /* already gone */ }
};

// Verified labelled records the developer imports into the self-learning loop
// (e.g. curated public datasets). Kept separate from live patients but counted
// alongside doctor-confirmed cases as training labels.
const DATASET_KEY = 'dataset_v1';
const loadDataset = async () => {
  try {
    const r = await window.storage.get(DATASET_KEY);
    if (!r) return [];
    return JSON.parse(r.value);
  } catch (e) {
    if (String(e?.message || e).toLowerCase().includes('not found')) return [];
    return [];
  }
};
const saveDataset = async (list) => {
  try { await window.storage.set(DATASET_KEY, JSON.stringify(list)); return { ok: true }; }
  catch (e) { return { ok: false, error: e?.message || 'Storage unavailable' }; }
};

// Generates a stable, provider-prefixed user ID. In production these come back
// from the OAuth provider (Apple/Google) or your OTP backend; here we mint one
// and persist it so the same device keeps the same identity.
const mintUserId = (method) => {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${method}_${ts}${rand}`;
};

// Each install gets a stable device fingerprint. The program issues authorization
// against a specific operator ID + device, per the deployment design.
const mintDeviceId = () => 'DV-' + Math.random().toString(36).slice(2, 7).toUpperCase() + '-' + Date.now().toString(36).slice(-4).toUpperCase();

// In production the program administrator issues a per-device authorization code
// out of band. For the pilot/demo a recognized code is published so the workflow
// isn't blocked; any other non-empty code is accepted but flagged as unverified.
const DEMO_AUTH_CODE = 'DILNAZ-DEMO';
// Public BM&DC verification portal (name ↔ registration number cross-check).
const BMDC_VERIFY_URL = 'https://verify.bmdc.org.bd/';

// ============ SCREENS ============

const Welcome = ({ onRole }) => (
  <div className="min-h-dvh flex flex-col bg-stone-50">
    <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
      <div className="mb-8 relative">
        <IrisRing size={140} />
        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-16 h-1 bg-amber-500 rounded-full" />
      </div>
      <h1 className="font-serif text-6xl text-stone-900 mb-2 tracking-tight">DilNaz</h1>
      <p className="font-serif text-lg text-teal-900 mb-1">দিলনাজ</p>
      <p className="text-sm text-stone-500 max-w-xs mb-12 leading-relaxed mt-2">
        AI-assisted pediatric vision screening, from the village clinic to the specialist's chamber.
      </p>
    </div>
    <div className="px-6 pb-10 space-y-3">
      <Button onClick={() => onRole('operator')} icon={Users} className="w-full">Continue as Screener</Button>
      <Button onClick={() => onRole('doctor')} variant="secondary" icon={Stethoscope} className="w-full">Continue as Ophthalmologist</Button>
      <p className="text-xs text-stone-400 text-center pt-4">Prototype build · Not for clinical use</p>
    </div>
  </div>
);

// Provider sign-in buttons styled like the options an iOS app typically offers.
// Real Apple/Google sign-in needs OAuth backends; here each option mints and
// stores a user ID so the device keeps a stable identity across sessions.
const SignInMethods = ({ role, onAuthenticated, onBack }) => {
  const [busy, setBusy] = useState(null);

  const authenticate = (method) => {
    setBusy(method);
    // Simulate the provider round-trip
    setTimeout(() => {
      const userId = mintUserId(method);
      onAuthenticated({ userId, method });
    }, 700);
  };

  const AppleMark = () => (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
      <path d="M17.05 12.04c-.03-2.6 2.12-3.85 2.22-3.91-1.21-1.77-3.09-2.02-3.76-2.04-1.6-.16-3.12.94-3.93.94-.81 0-2.06-.92-3.39-.9-1.74.03-3.35 1.01-4.25 2.57-1.81 3.14-.46 7.79 1.3 10.34.86 1.25 1.89 2.65 3.23 2.6 1.3-.05 1.79-.84 3.36-.84 1.57 0 2.01.84 3.39.81 1.4-.02 2.29-1.27 3.14-2.53.99-1.45 1.4-2.86 1.42-2.93-.03-.01-2.72-1.04-2.75-4.13M14.5 4.5c.71-.86 1.19-2.06 1.06-3.25-1.02.04-2.26.68-3 1.54-.66.76-1.24 1.98-1.08 3.15 1.14.09 2.31-.58 3.02-1.44"/>
    </svg>
  );
  const GoogleMark = () => (
    <svg viewBox="0 0 24 24" width="18" height="18">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  );

  const methods = [
    { id: 'apple', label: 'Sign in with Apple', mark: <AppleMark />, cls: 'bg-black text-white' },
    { id: 'google', label: 'Continue with Google', mark: <GoogleMark />, cls: 'bg-white text-stone-900 border border-stone-300' },
    { id: 'phone', label: 'Continue with phone number', mark: <Phone size={18} />, cls: 'bg-teal-900 text-white' },
    { id: 'email', label: 'Continue with email', mark: <FileText size={18} />, cls: 'bg-stone-100 text-stone-900 border border-stone-200' },
  ];

  return (
    <div className="min-h-dvh bg-stone-50 flex flex-col">
      <AppHeader title={role === 'doctor' ? 'Ophthalmologist Sign-in' : 'Screener Sign-in'} onBack={onBack} />
      <div className="flex-1 flex flex-col px-6 pt-6">
        <div className="flex flex-col items-center text-center mb-10">
          <IrisRing size={84} />
          <p className="font-serif text-xl text-stone-900 mt-4">
            {role === 'doctor' ? "Welcome, Doctor" : "Welcome"}
          </p>
          <p className="text-sm text-stone-500 mt-1 max-w-xs">
            Choose how you'd like to sign in. Your identity stays on this device for next time.
          </p>
        </div>

        <div className="space-y-3">
          {methods.map(m => (
            <button
              key={m.id}
              onClick={() => authenticate(m.id)}
              disabled={!!busy}
              className={`w-full h-13 py-3.5 rounded-xl font-medium text-sm flex items-center justify-center gap-2.5 transition-all active:scale-[0.98] disabled:opacity-50 ${m.cls}`}
            >
              {busy === m.id ? <Loader2 size={18} className="animate-spin" /> : m.mark}
              {busy === m.id ? 'Signing in…' : m.label}
            </button>
          ))}
        </div>

        <p className="text-[11px] text-stone-400 text-center mt-8 leading-relaxed px-2">
          By continuing you agree this is a prototype and not for clinical use. Provider sign-in is simulated in this build.
        </p>
      </div>
    </div>
  );
};

const CompleteProfile = ({ role, auth, onComplete, onBack }) => {
  const [name, setName] = useState("");
  const [facility, setFacility] = useState("");
  const [designation, setDesignation] = useState("");
  const [phone, setPhone] = useState("");
  const [bmdc, setBmdc] = useState("");
  const [bmdcChecked, setBmdcChecked] = useState(false);
  const [authCode, setAuthCode] = useState("");
  const [deviceId] = useState(mintDeviceId);
  const isDoctor = role === 'doctor';

  // Geo-location is captured automatically at enrolment (spec requirement).
  const [enrollLoc, setEnrollLoc] = useState(null);
  const [locStatus, setLocStatus] = useState('idle');
  const [locError, setLocError] = useState('');
  const captureLoc = () => {
    setLocStatus('loading');
    setLocError('');
    if (!navigator.geolocation) {
      setLocError('Geolocation is not supported by this browser.');
      setLocStatus('error');
      return;
    }
    const onSuccess = (pos) => {
      setEnrollLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy });
      setLocStatus('ok');
    };
    const onError = (err) => {
      const msgs = {
        1: 'Location permission denied. Please allow location access in your browser settings.',
        2: 'Location unavailable. Make sure GPS is enabled and try again.',
        3: 'Location request timed out. Move to an open area and tap Retry.',
      };
      setLocError(msgs[err.code] || 'Could not get location. Tap to retry.');
      setLocStatus('error');
    };
    // Try high-accuracy first; allow a recent cached fix (maximumAge 60 s) so it resolves quickly indoors
    navigator.geolocation.getCurrentPosition(onSuccess, (err) => {
      if (err.code === 2 || err.code === 3) {
        // Fall back: accept any cached position before giving up
        navigator.geolocation.getCurrentPosition(onSuccess, onError, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
      } else {
        onError(err);
      }
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 });
  };
  useEffect(() => { if (!isDoctor) captureLoc(); }, []);

  const codeRecognized = authCode.trim().toUpperCase() === DEMO_AUTH_CODE;
  const valid = isDoctor
    ? (name && bmdc)
    : (name && designation && facility && phone && authCode.trim().length >= 4);

  const methodLabel = { apple: 'Apple', google: 'Google', phone: 'Phone', email: 'Email' }[auth.method] || auth.method;

  const submit = () => {
    if (isDoctor) {
      onComplete({ name, bmdc, bmdcVerified: bmdcChecked, role, userId: auth.userId, method: auth.method, deviceId });
    } else {
      onComplete({
        name, designation, facility, phone, role,
        userId: auth.userId, method: auth.method,
        deviceId,
        authCode: authCode.trim(),
        authorized: true,
        authVerified: codeRecognized,          // recognized program code vs. provisional
        enrollLocation: enrollLoc,
        enrolledAt: Date.now(),
      });
    }
  };

  return (
    <div className="min-h-dvh bg-stone-50">
      <AppHeader title="Complete your profile" onBack={onBack} />
      <div className="p-6 space-y-5">
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 flex items-center gap-2.5">
          <CheckCircle2 size={16} className="text-emerald-700 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-emerald-900">Signed in with {methodLabel}</p>
            <p className="text-[10px] text-emerald-700 font-mono truncate">ID: {auth.userId} · {deviceId}</p>
          </div>
        </div>

        <p className="text-sm text-stone-600">
          {isDoctor
            ? "This appears on diagnoses and treatment plans you sign."
            : "This appears on referral letters and follow-up records."}
        </p>

        <Field label="Full Name">
          <Input value={name} onChange={setName} placeholder={isDoctor ? "e.g., Dr. Rashida Begum" : "e.g., Salma Akhter"} />
        </Field>

        {isDoctor ? (
          <>
            <Field label="BM&DC Registration No.">
              <Input value={bmdc} onChange={setBmdc} placeholder="e.g., A-12345" />
            </Field>
            <div className="bg-stone-100 rounded-xl p-3.5">
              <p className="text-xs text-stone-600 leading-relaxed mb-2.5">
                The BM&DC register is a public document, so the registration number can be cross-checked against the name before this account signs any diagnosis.
              </p>
              <a
                href={BMDC_VERIFY_URL} target="_blank" rel="noopener noreferrer"
                onClick={() => setBmdcChecked(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800"
              >
                <ExternalLink size={14} /> Open BM&DC register to verify
              </a>
              <label className="flex items-center gap-2 mt-3 text-xs text-stone-700">
                <input type="checkbox" checked={bmdcChecked} onChange={e => setBmdcChecked(e.target.checked)} className="accent-teal-800 w-4 h-4" />
                I have confirmed this number matches the name on the public register
              </label>
            </div>
          </>
        ) : (
          <>
            <Field label="Designation">
              <Input value={designation} onChange={setDesignation} placeholder="e.g., Teacher, Nurse, Medical assistant" />
            </Field>
            <Field label="Institute / Facility">
              <Input value={facility} onChange={setFacility} placeholder="e.g., Mirpur Govt Primary School" />
            </Field>
            <Field label="Phone Number">
              <Input value={phone} onChange={setPhone} type="tel" placeholder="01XXXXXXXXX" />
            </Field>

            {/* Auto-captured enrolment location */}
            <Card className="p-3.5">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${locStatus === 'ok' ? 'bg-emerald-50' : locStatus === 'error' ? 'bg-rose-50' : 'bg-stone-100'}`}>
                  {locStatus === 'loading' ? <Loader2 size={18} className="text-stone-500 animate-spin" /> :
                   locStatus === 'ok' ? <MapPin size={18} className="text-emerald-700" /> :
                   locStatus === 'error' ? <X size={18} className="text-rose-700" /> :
                   <MapPin size={18} className="text-stone-500" />}
                </div>
                <div className="flex-1 min-w-0">
                  {locStatus === 'ok' && <>
                    <p className="text-sm text-stone-900 font-medium">Enrolment location captured</p>
                    <p className="text-xs text-stone-500 font-mono">{enrollLoc.lat.toFixed(4)}, {enrollLoc.lng.toFixed(4)} · ±{Math.round(enrollLoc.acc)}m</p>
                  </>}
                  {locStatus === 'loading' && <p className="text-sm text-stone-600">Capturing location…</p>}
                  {locStatus === 'error' && <p className="text-sm text-rose-700">{locError || 'Location unavailable. Tap to retry.'}</p>}
                  {locStatus === 'idle' && <p className="text-sm text-stone-600">Tap to capture GPS</p>}
                </div>
                {locStatus !== 'loading' && (
                  <button onClick={captureLoc} className="text-xs font-medium text-teal-800 px-2 py-1">
                    {locStatus === 'ok' ? 'Refresh' : 'Retry'}
                  </button>
                )}
              </div>
            </Card>

            {/* Developer authorization gate (per-ID, per-device) */}
            <div className="rounded-xl border border-teal-200 bg-teal-50/40 p-4">
              <p className="text-xs font-semibold text-teal-900 uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                <ShieldCheck size={14} /> Program authorization
              </p>
              <p className="text-xs text-stone-600 leading-relaxed mb-3">
                A screener works only after the program administrator authorizes this operator ID and device. Enter the authorization code you were issued.
              </p>
              <div className="relative">
                <KeyRound size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  value={authCode}
                  onChange={(e) => setAuthCode(e.target.value)}
                  placeholder="Authorization code"
                  className="w-full pl-9 pr-3 py-2.5 bg-white border border-stone-200 rounded-xl text-stone-900 text-sm tracking-wide focus:outline-none focus:border-teal-700"
                />
              </div>
              {authCode.trim().length >= 4 && (
                <p className={`text-[11px] mt-2 ${codeRecognized ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {codeRecognized
                    ? 'Recognized program code — device authorized.'
                    : 'Provisional code accepted; will be marked unverified until confirmed by the administrator.'}
                </p>
              )}
              <p className="text-[11px] text-stone-400 mt-2">Demo code: <span className="font-mono">{DEMO_AUTH_CODE}</span></p>
            </div>
          </>
        )}

        <Button onClick={submit} disabled={!valid} className="w-full mt-2" icon={ArrowRight}>
          {isDoctor ? "Open Queue" : "Start Session"}
        </Button>
      </div>
    </div>
  );
};

const OperatorHome = ({ user, patients, onNew, onPatient }) => {
  const today = patients.filter(p => new Date(p.createdAt).toDateString() === new Date().toDateString());
  const refers = patients.filter(p => p.result?.verdict === 'REFER');
  const recent = [...patients].sort((a,b) => b.createdAt - a.createdAt).slice(0, 4);
  return (
    <div className="min-h-dvh bg-stone-50 pb-24">
      <div className="bg-gradient-to-b from-teal-900 to-teal-800 px-6 pt-12 pb-8 text-stone-100">
        <p className="text-sm text-teal-200/80">Good day,</p>
        <h1 className="font-serif text-2xl mt-0.5">{user.name}</h1>
        <p className="text-xs text-teal-200/60 mt-0.5">{user.facility}</p>
        <div className="grid grid-cols-3 gap-3 mt-6">
          <div className="bg-teal-800/60 rounded-xl p-3 border border-teal-700/40">
            <p className="text-2xl font-serif text-amber-300">{today.length}</p>
            <p className="text-[10px] text-teal-200/80 uppercase tracking-wider mt-1">Today</p>
          </div>
          <div className="bg-teal-800/60 rounded-xl p-3 border border-teal-700/40">
            <p className="text-2xl font-serif text-amber-300">{patients.length}</p>
            <p className="text-[10px] text-teal-200/80 uppercase tracking-wider mt-1">Total</p>
          </div>
          <div className="bg-teal-800/60 rounded-xl p-3 border border-teal-700/40">
            <p className="text-2xl font-serif text-rose-300">{refers.length}</p>
            <p className="text-[10px] text-teal-200/80 uppercase tracking-wider mt-1">Referred</p>
          </div>
        </div>
      </div>

      <div className="px-4 -mt-5 relative z-10">
        <Card className="p-5 shadow-sm" onClick={onNew}>
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-amber-500 flex items-center justify-center shadow-sm">
              <Plus size={26} className="text-white" strokeWidth={2.5} />
            </div>
            <div className="flex-1">
              <p className="font-serif text-lg text-stone-900">New Screening</p>
              <p className="text-xs text-stone-500 mt-0.5">Register a child and begin assessment</p>
            </div>
            <ChevronRight size={20} className="text-stone-400" />
          </div>
        </Card>
      </div>

      <div className="px-4 mt-6">
        <h2 className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3 px-1">Recent Patients</h2>
        {recent.length === 0 ? (
          <Card className="p-6 text-center">
            <Baby size={32} className="text-stone-300 mx-auto mb-2" />
            <p className="text-sm text-stone-500">No patients yet. Start your first screening above.</p>
          </Card>
        ) : (
          <div className="space-y-2">
            {recent.map(p => <PatientRow key={p.id} patient={p} onClick={() => onPatient(p)} />)}
          </div>
        )}
      </div>
    </div>
  );
};

const PatientRow = ({ patient, onClick }) => {
  const verdict = patient.result?.verdict;
  const tone = verdict === 'PASS' ? 'success' : verdict === 'REFER' ? 'danger' : 'default';
  return (
    <Card className="p-3.5 flex items-center gap-3" onClick={onClick}>
      <div className="w-10 h-10 rounded-full bg-teal-50 flex items-center justify-center text-teal-900 font-serif text-base">
        {patient.name?.[0] || '?'}
      </div>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-stone-900 text-sm truncate">{patient.name}</p>
        <p className="text-xs text-stone-500">{patient.age} yrs · {new Date(patient.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</p>
      </div>
      {verdict && <Badge tone={tone}>{verdict}</Badge>}
      <ChevronRight size={18} className="text-stone-300" />
    </Card>
  );
};

// ============ OCR / DOCUMENT AUTOFILL ============
// Converts Bangla numerals to ASCII so number extraction works on bilingual docs.
const BANGLA_DIGITS = { '০':'0','১':'1','২':'2','৩':'3','৪':'4','৫':'5','৬':'6','৭':'7','৮':'8','৯':'9' };
const normalizeDigits = (s = '') => String(s).replace(/[০-৯]/g, d => BANGLA_DIGITS[d] || d);

const MONTHS = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12 };

const validDate = (y, mo, d) => {
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1950 || y > new Date().getFullYear()) return null;
  const dt = new Date(y, mo - 1, d);
  return isNaN(dt.getTime()) ? null : dt;
};

const parseDate = (s) => {
  if (!s) return null;
  const t = normalizeDigits(s);
  let m;
  if ((m = t.match(/\b(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})\b/))) return validDate(+m[3], +m[2], +m[1]);
  if ((m = t.match(/\b(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})\b/))) return validDate(+m[1], +m[2], +m[3]);
  if ((m = t.match(/\b(\d{1,2})\s*([A-Za-z]{3,9})\s*,?\s*(\d{4})\b/))) {
    const mo = MONTHS[m[2].slice(0,3).toLowerCase()];
    if (mo) return validDate(+m[3], mo, +m[1]);
  }
  return null;
};

const computeAge = (dob) => {
  const now = new Date();
  let age = now.getFullYear() - dob.getFullYear();
  const md = now.getMonth() - dob.getMonth();
  if (md < 0 || (md === 0 && now.getDate() < dob.getDate())) age--;
  return Math.max(0, age);
};

const cleanValue = (v) => v.replace(/[•·|]+/g, ' ').replace(/\s{2,}/g, ' ').replace(/[\s:.\-]+$/, '').trim();

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Pull a value that follows a label, on the same line or the next line.
// Tries label at start of line first (precise), then label + colon anywhere in the line (handles
// Smart NID where OCR outputs e.g. "EN Name: Karim" or "Blood Group: B+ ID NO: 1234567890").
const valueForLabels = (lines, labels) => {
  for (let i = 0; i < lines.length; i++) {
    for (const lab of labels) {
      const esc = escapeRegex(lab);
      const reStrict = new RegExp('^\\s*' + esc + '\\s*[:：\\-]?\\s*(.*)$', 'i');
      const reLoose  = new RegExp('(?:^|\\s)' + esc + '\\s*[:：]\\s*(.+)', 'i');
      const m = lines[i].match(reStrict) || lines[i].match(reLoose);
      if (m) {
        const inline = cleanValue(m[1] || '');
        if (inline.length > 1) return inline;
        if (lines[i + 1]) {
          const nxt = cleanValue(lines[i + 1]);
          if (nxt.length > 1) return nxt;
        }
      }
    }
  }
  return null;
};

// The portable core: structured fields from raw OCR text.
const parseDocumentText = (raw, docType) => {
  const text = normalizeDigits(raw || '');
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  const out = {};

  out.name = valueForLabels(lines, [
    "name of the child", "child's name", "student name", "student's name",
    "full name", "name (en)", "name", "নাম", "শিক্ষার্থীর নাম",
  ]);
  out.motherName = valueForLabels(lines, [
    "mother's name", "mother name", "mother", "মাতার নাম", "মায়ের নাম", "মাতা",
  ]);
  out.fatherName = valueForLabels(lines, [
    "father's name", "father name", "father", "পিতার নাম", "বাবার নাম", "পিতা",
  ]);
  out.address = valueForLabels(lines, [
    "present address", "permanent address", "address",
    "ঠিকানা", "স্থায়ী ঠিকানা", "বর্তমান ঠিকানা",
  ]);

  // Date of birth -> age
  const dobStr = valueForLabels(lines, [
    "date of birth", "birth date", "d\\.o\\.b", "dob", "জন্ম তারিখ",
  ]);
  const dob = parseDate(dobStr) || parseDate(text);
  if (dob) { out._dob = dob.toISOString(); out.age = String(computeAge(dob)); }

  // Phone first (so it isn't mistaken for an ID number)
  const phoneMatch = text.match(/(\+?880\s?1\d{9}|\b01\d{9}\b)/);
  if (phoneMatch) out.phone = phoneMatch[0].replace(/^\+?880\s?/, '0').replace(/\s/g, '');

  // NID number — try labeled extraction first (most reliable for Smart NID)
  const nidLabeled = valueForLabels(lines, [
    "id no", "nid no", "nid number", "national id no", "voter id no",
    "national id", "voter id", "id",
    "জাতীয় পরিচয়পত্র নং", "জাতীয় পরিচয় নং", "পরিচয় নং", "আইডি নং", "ভোটার আইডি নং",
  ]);
  if (nidLabeled) {
    const digits = nidLabeled.replace(/\D/g, '');
    if (digits.length >= 8) out.nid = digits;
  }

  // Fallback: blind digit scan when no label found
  if (!out.nid) {
    const digitsField = text.replace(/[^\d\s]/g, ' ');
    const candidates = (digitsField.match(/\d[\d\s]{7,}\d/g) || [])
      .map(c => c.replace(/\s/g, ''))
      .filter(d => d.length >= 8 && d !== out.phone);
    if (candidates.length) {
      // Smart NID = 10 digits; old NID = 13 or 17; birth reg = 17
      // Prefer 10 first (Smart NID), then 17 (birth reg), then longest
      const preferred =
        candidates.find(d => d.length === 10) ||
        candidates.find(d => d.length === 17) ||
        candidates.find(d => d.length === 13) ||
        candidates.sort((a, b) => b.length - a.length)[0];
      out.nid = preferred;
    }
  }

  // Strip empties
  Object.keys(out).forEach(k => { if (out[k] == null || out[k] === '') delete out[k]; });
  return out;
};

// Sample texts for parser demonstration when live OCR can't run.
const SAMPLE_DOC_TEXT = `Government of the People's Republic of Bangladesh
Office of the Registrar, Birth & Death Registration
Birth Registration No : 2018 8534 1029 38451
Name : Zoya Rahman
Date of Birth : 14/03/2018
Father's Name : Imran Rahman
Mother's Name : Nasrin Akhter
Permanent Address : House 12, Road 5, Mirpur, Dhaka
Contact : 01712345678`;

// Typical OCR output from the front face of a Bangladesh Smart NID card.
const SAMPLE_NID_TEXT = `People's Republic of Bangladesh
National ID Card
Name: Nasrin Akhter
নাম: নাসরিন আক্তার
Father: Md. Imran Rahman
Mother: Fatema Begum
Date of Birth: 14 Mar 1985
Blood Group: B+
ID NO: 1985302157`;

const loadTesseract = () => new Promise((resolve, reject) => {
  if (window.Tesseract) return resolve(window.Tesseract);
  const script = document.createElement('script');
  script.src = 'https://cdnjs.cloudflare.com/ajax/libs/tesseract.js/5.1.1/tesseract.min.js';
  script.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error('OCR engine did not initialize'));
  script.onerror = () => reject(new Error('Could not load OCR engine'));
  document.body.appendChild(script);
  setTimeout(() => { if (!window.Tesseract) reject(new Error('OCR engine timed out')); }, 20000);
});

const DOC_TYPES = [
  { id: 'birth', label: 'Birth certificate' },
  { id: 'nid', label: 'Smart NID' },
  { id: 'studentId', label: 'Student ID card' },
  { id: 'form', label: 'Registration form' },
];

const OcrScanner = ({ defaultType = 'birth', onApply, onClose }) => {
  const [docType, setDocType] = useState(defaultType);
  const [stage, setStage] = useState('choose');  // choose | processing | review | error
  const [progress, setProgress] = useState(0);
  const [image, setImage] = useState(null);
  const [fields, setFields] = useState({});
  const [rawText, setRawText] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const fileRef = useRef(null);

  const runOcr = async (dataUrl) => {
    setImage(dataUrl);
    setStage('processing');
    setProgress(0);
    try {
      const Tesseract = await loadTesseract();
      const { data } = await Tesseract.recognize(dataUrl, 'eng', {
        logger: (m) => { if (m.status === 'recognizing text') setProgress(m.progress); }
      });
      const parsed = parseDocumentText(data.text, docType);
      setRawText(data.text);
      setFields(parsed);
      setStage('review');
    } catch (e) {
      setErrMsg(e?.message || 'OCR failed');
      setStage('error');
    }
  };

  const runSample = () => {
    const sampleText = docType === 'nid' ? SAMPLE_NID_TEXT : SAMPLE_DOC_TEXT;
    const sampleType = docType === 'nid' ? 'nid' : 'birth';
    const parsed = parseDocumentText(sampleText, sampleType);
    setRawText(sampleText);
    setFields(parsed);
    setImage(null);
    setStage('review');
  };

  const onFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => runOcr(reader.result);
    reader.readAsDataURL(file);
  };

  const fieldRows = [
    { k: 'name', label: 'Child\u2019s name' },
    { k: 'age', label: 'Age' },
    { k: 'motherName', label: "Mother's name" },
    { k: 'fatherName', label: "Father's name" },
    { k: 'address', label: 'Address' },
    { k: 'nid', label: 'Birth reg / NID' },
    { k: 'phone', label: 'Mobile' },
  ];
  const foundCount = fieldRows.filter(r => fields[r.k]).length;

  return (
    <div className="fixed inset-0 z-50 bg-stone-50 flex flex-col">
      <AppHeader title="Scan document" onBack={onClose} />
      <div className="flex-1 overflow-y-auto">

        {stage === 'choose' && (
          <div className="p-5 space-y-5">
            <p className="text-sm text-stone-600 leading-relaxed">
              Photograph or upload a document and DilNaz will read it and fill in the form. Always check the details before saving.
            </p>
            <div>
              <p className="text-xs font-medium text-stone-600 tracking-wide uppercase mb-2">Document type</p>
              <div className="flex flex-wrap gap-2">
                {DOC_TYPES.map(t => (
                  <button key={t.id} onClick={() => setDocType(t.id)}
                    className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${docType === t.id ? 'bg-teal-900 text-white border-teal-900' : 'bg-white border-stone-200 text-stone-700'}`}>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={onFile} className="hidden" />
            <Button onClick={() => fileRef.current?.click()} className="w-full" icon={Camera}>Take photo or upload</Button>

            <div className="bg-stone-100 rounded-xl p-4">
              <p className="text-xs text-stone-600 leading-relaxed mb-3">
                Live OCR needs a deployed HTTPS build (it downloads the recognition engine). If it can't run here, try the parser on a sample birth certificate:
              </p>
              <Button onClick={runSample} variant="secondary" className="w-full" icon={Sparkles}>Run on sample document</Button>
            </div>
          </div>
        )}

        {stage === 'processing' && (
          <div className="p-8 flex flex-col items-center justify-center min-h-[60vh]">
            {image && <img src={image} alt="document" className="w-40 h-auto rounded-lg border border-stone-200 mb-6 object-cover" />}
            <ScanEye size={28} className="text-teal-800 mb-3" />
            <p className="font-serif text-lg text-stone-900 mb-1">Reading document…</p>
            <p className="text-xs text-stone-500 mb-4">Extracting text with OCR</p>
            <div className="w-56 h-2 bg-stone-200 rounded-full overflow-hidden">
              <div className="h-full bg-teal-700 transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
            <p className="text-[10px] text-stone-400 mt-2">{Math.round(progress * 100)}%</p>
          </div>
        )}

        {stage === 'review' && (
          <div className="p-5 space-y-4">
            <div className={`rounded-xl p-3.5 flex items-start gap-2.5 ${foundCount ? 'bg-emerald-50 border border-emerald-200' : 'bg-amber-50 border border-amber-200'}`}>
              {foundCount ? <CheckCircle2 size={16} className="text-emerald-700 mt-0.5 shrink-0" /> : <AlertCircle size={16} className="text-amber-700 mt-0.5 shrink-0" />}
              <p className={`text-xs leading-relaxed ${foundCount ? 'text-emerald-900' : 'text-amber-900'}`}>
                {foundCount ? `Found ${foundCount} field${foundCount>1?'s':''}. Edit anything that looks wrong, then apply.` : 'Couldn\u2019t confidently read any fields. You can edit manually below or go back and retry.'}
              </p>
            </div>

            <div className="space-y-3">
              {fieldRows.map(r => (
                <div key={r.k}>
                  <label className="text-[10px] font-medium text-stone-500 uppercase tracking-wider">{r.label}</label>
                  <input
                    value={fields[r.k] || ''}
                    onChange={(e) => setFields(f => ({ ...f, [r.k]: e.target.value }))}
                    placeholder="—"
                    className="w-full mt-1 px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 text-sm focus:outline-none focus:border-teal-700 focus:bg-white"
                  />
                </div>
              ))}
            </div>

            <details className="text-xs text-stone-500">
              <summary className="cursor-pointer py-2">View raw extracted text</summary>
              <pre className="bg-stone-100 rounded-lg p-3 whitespace-pre-wrap text-[11px] text-stone-600 mt-1">{rawText || '(none)'}</pre>
            </details>
          </div>
        )}

        {stage === 'error' && (
          <div className="p-5 space-y-4">
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
              <div className="flex items-start gap-2.5">
                <AlertCircle size={18} className="text-amber-700 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-amber-900">Live OCR couldn't run</p>
                  <p className="text-xs text-amber-800 mt-1 leading-relaxed">{errMsg}. This is expected in the preview sandbox — the recognition engine downloads at runtime and needs a deployed HTTPS build with network access. The field parser itself works; try it on a sample.</p>
                </div>
              </div>
            </div>
            <Button onClick={runSample} className="w-full" icon={Sparkles}>Run on sample document</Button>
            <Button onClick={() => setStage('choose')} variant="secondary" className="w-full">Try another image</Button>
          </div>
        )}
      </div>

      {stage === 'review' && (
        <div className="bg-stone-50/95 backdrop-blur-md border-t border-stone-200 p-4 flex gap-2" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
          <Button onClick={() => setStage('choose')} variant="secondary" className="flex-1">Rescan</Button>
          <Button onClick={() => onApply(fields)} className="flex-1" icon={Check}>Use these details</Button>
        </div>
      )}
    </div>
  );
};

const SITE_TYPES = [
  { id: 'school', label: 'School' },
  { id: 'clinic', label: 'Clinic' },
  { id: 'camp', label: 'Community camp' },
  { id: 'home', label: 'Home visit' },
];

const NewPatient = ({ onSubmit, onBack }) => {
  const [data, setData] = useState({
    name: "", motherName: "", fatherName: "", age: "", sex: "", address: "", nid: "", phone: "", concerns: [],
    siteType: 'clinic', siteName: ""
  });
  // Screening site = where the operator is now (auto GPS)
  const [siteLoc, setSiteLoc] = useState(null);
  const [siteStatus, setSiteStatus] = useState("idle");
  // Residence = optional, captured separately (e.g. during a home visit or near home)
  const [homeLoc, setHomeLoc] = useState(null);
  const [homeStatus, setHomeStatus] = useState("idle");

  const captureSite = () => {
    setSiteStatus("loading");
    if (!navigator.geolocation) { setSiteStatus("error"); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => { setSiteLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy }); setSiteStatus("ok"); },
      () => setSiteStatus("error"),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const captureHome = () => {
    setHomeStatus("loading");
    if (!navigator.geolocation) { setHomeStatus("error"); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => { setHomeLoc({ lat: pos.coords.latitude, lng: pos.coords.longitude, acc: pos.coords.accuracy }); setHomeStatus("ok"); },
      () => setHomeStatus("error"),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => { captureSite(); }, []);

  const [showScanner, setShowScanner] = useState(false);
  const [ocrApplied, setOcrApplied] = useState(false);

  const applyOcr = (extracted) => {
    setData(d => {
      const next = { ...d };
      ['name', 'motherName', 'fatherName', 'address', 'nid', 'phone', 'age'].forEach(k => {
        if (extracted[k] && String(extracted[k]).trim()) next[k] = String(extracted[k]).trim();
      });
      return next;
    });
    setOcrApplied(true);
    setShowScanner(false);
  };

  // Spec-mandated minimum: name, mother's name, age, and at least one hard
  // identifier (birth registration / NID OR a mobile number).
  const hasIdentifier = !!(data.nid?.trim() || data.phone?.trim());
  const valid = !!(data.name?.trim() && data.motherName?.trim() && data.age && hasIdentifier);
  const update = (k, v) => setData(d => ({ ...d, [k]: v }));

  const submit = () => {
    const screeningSite = siteLoc ? { ...siteLoc, type: data.siteType, name: data.siteName } : null;
    // If residence GPS wasn't captured, fall back to the screening site so referral always has an origin.
    const residence = homeLoc || null;
    onSubmit({
      ...data,
      screeningSite,
      residence,
      location: siteLoc,          // kept for backward compatibility
      id: Date.now().toString(),
      createdAt: Date.now(),
    });
  };

  return (
    <div className="min-h-dvh bg-stone-50 pb-32">
      <AppHeader title="Register Child" onBack={onBack} />
      <div className="p-5 space-y-5">
        <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3.5 flex items-start gap-2.5">
          <Info size={16} className="text-amber-700 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-900 leading-relaxed">Required: child's name, mother's name, age, and one identifier (birth registration / NID <span className="font-medium">or</span> a mobile number). Other fields help with follow-up and referral.</p>
        </div>

        {/* OCR autofill */}
        <Card className="p-4 border-teal-200 bg-teal-50/40" onClick={() => setShowScanner(true)}>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-teal-900 text-white flex items-center justify-center shrink-0">
              <ScanEye size={20} />
            </div>
            <div className="flex-1">
              <p className="font-medium text-stone-900 text-sm flex items-center gap-1.5">
                Scan to autofill
                {ocrApplied && <Badge tone="success">Applied</Badge>}
              </p>
              <p className="text-xs text-stone-500 mt-0.5">From birth certificate, student ID, or form</p>
            </div>
            <ChevronRight size={18} className="text-stone-400" />
          </div>
        </Card>

        <Field label="Child's Name"><Input value={data.name} onChange={v => update('name', v)} placeholder="Full name" /></Field>
        <Field label="Age (years)"><Input value={data.age} onChange={v => update('age', v)} type="number" placeholder="e.g., 5" /></Field>
        <Field label="Sex">
          <div className="flex gap-2">
            {['Boy', 'Girl'].map(s => (
              <button key={s} onClick={() => update('sex', s)}
                className={`flex-1 py-2.5 rounded-xl text-sm font-medium border transition-colors ${data.sex === s ? 'bg-teal-900 text-white border-teal-900' : 'bg-white border-stone-200 text-stone-700'}`}>
                {s}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Mother's Name"><Input value={data.motherName} onChange={v => update('motherName', v)} placeholder="Full name" /></Field>
        <Field label="Father's Name" optional><Input value={data.fatherName} onChange={v => update('fatherName', v)} placeholder="Full name" /></Field>
        <Field label="Address"><Input value={data.address} onChange={v => update('address', v)} placeholder="Village / area, upazila" /></Field>
        <div className={`rounded-xl border p-3 ${hasIdentifier ? 'border-stone-200 bg-white' : 'border-amber-200 bg-amber-50/40'}`}>
          <p className="text-[11px] font-medium text-stone-600 uppercase tracking-wider mb-2">Identifier — at least one required</p>
          <div className="space-y-3">
            <Field label="Birth Reg. / NID No."><Input value={data.nid} onChange={v => update('nid', v)} placeholder="Birth registration or NID number" /></Field>
            <Field label="Mobile Number"><Input value={data.phone} onChange={v => update('phone', v)} type="tel" placeholder="01XXXXXXXXX" /></Field>
          </div>
          {!hasIdentifier && <p className="text-[11px] text-amber-800 mt-2">Enter the birth registration / NID number or a mobile number so this child can be traced for referral and follow-up.</p>}
        </div>

        <div className="pt-2">
          <p className="text-xs font-medium text-stone-600 tracking-wide uppercase mb-1">Clinical Observations</p>
          <p className="text-xs text-stone-500 mb-3 leading-relaxed">
            Tick anything the parent or teacher reports. The AI uses these as priors — skip if it's a routine screening with no specific complaint.
          </p>
          <div className="space-y-2">
            {CONCERN_OPTIONS.map(c => {
              const active = (data.concerns || []).includes(c.id);
              const urgent = c.id === 'white';
              return (
                <button
                  key={c.id}
                  onClick={() => update('concerns', active
                    ? data.concerns.filter(x => x !== c.id)
                    : [...(data.concerns || []), c.id])}
                  className={`w-full p-3.5 rounded-xl border text-left flex items-start gap-3 transition-colors ${
                    active
                      ? urgent
                        ? 'border-rose-400 bg-rose-50'
                        : 'border-teal-700 bg-teal-50'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                    active
                      ? urgent ? 'bg-rose-600 border-rose-600' : 'bg-teal-800 border-teal-800'
                      : 'border-stone-300'
                  }`}>
                    {active && <Check size={12} className="text-white" strokeWidth={3} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium flex items-center gap-1.5 ${
                      active
                        ? urgent ? 'text-rose-900' : 'text-teal-900'
                        : 'text-stone-800'
                    }`}>
                      {c.label}
                      {urgent && <AlertCircle size={12} className="text-rose-600" />}
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">{c.hint}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Screening site */}
        <div className="pt-1">
          <p className="text-xs font-medium text-stone-600 tracking-wide uppercase mb-2">Screening Site</p>
          <div className="flex flex-wrap gap-2 mb-3">
            {SITE_TYPES.map(t => (
              <button
                key={t.id}
                onClick={() => update('siteType', t.id)}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${data.siteType === t.id ? 'bg-teal-900 text-white border-teal-900' : 'bg-white border-stone-200 text-stone-700'}`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {(data.siteType === 'school' || data.siteType === 'camp') && (
            <div className="mb-3">
              <Input value={data.siteName} onChange={v => update('siteName', v)} placeholder={data.siteType === 'school' ? "School name, e.g. Mirpur Govt Primary School" : "Camp name or location"} />
            </div>
          )}
          <Card className="p-3.5">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${siteStatus === 'ok' ? 'bg-emerald-50' : siteStatus === 'error' ? 'bg-rose-50' : 'bg-stone-100'}`}>
                {siteStatus === 'loading' ? <Loader2 size={18} className="text-stone-500 animate-spin" /> :
                 siteStatus === 'ok' ? <MapPin size={18} className="text-emerald-700" /> :
                 siteStatus === 'error' ? <X size={18} className="text-rose-700" /> :
                 <MapPin size={18} className="text-stone-500" />}
              </div>
              <div className="flex-1 min-w-0">
                {siteStatus === 'ok' && (
                  <>
                    <p className="text-sm text-stone-900 font-medium">Site location captured</p>
                    <p className="text-xs text-stone-500 font-mono">{siteLoc.lat.toFixed(4)}, {siteLoc.lng.toFixed(4)} · ±{Math.round(siteLoc.acc)}m</p>
                  </>
                )}
                {siteStatus === 'loading' && <p className="text-sm text-stone-600">Getting site position…</p>}
                {siteStatus === 'error' && <p className="text-sm text-rose-700">Couldn't get location. Tap to retry.</p>}
                {siteStatus === 'idle' && <p className="text-sm text-stone-600">Tap to capture GPS</p>}
              </div>
              {siteStatus !== 'loading' && (
                <button onClick={captureSite} className="text-xs font-medium text-teal-800 px-2 py-1">
                  {siteStatus === 'ok' ? 'Refresh' : 'Retry'}
                </button>
              )}
            </div>
          </Card>
        </div>

        {/* Residence */}
        <div className="pt-1">
          <p className="text-xs font-medium text-stone-600 tracking-wide uppercase mb-1">Residence Location</p>
          <p className="text-xs text-stone-500 mb-2 leading-relaxed">
            {data.siteType === 'school' || data.siteType === 'camp'
              ? "The child lives elsewhere. Capture home GPS if you're near it, so referrals can be found near home too. Otherwise the address above is kept."
              : "If different from the screening site, capture it here."}
          </p>
          <Card className="p-3.5">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${homeStatus === 'ok' ? 'bg-emerald-50' : homeStatus === 'error' ? 'bg-rose-50' : 'bg-stone-100'}`}>
                {homeStatus === 'loading' ? <Loader2 size={18} className="text-stone-500 animate-spin" /> :
                 homeStatus === 'ok' ? <Home size={18} className="text-emerald-700" /> :
                 homeStatus === 'error' ? <X size={18} className="text-rose-700" /> :
                 <Home size={18} className="text-stone-500" />}
              </div>
              <div className="flex-1 min-w-0">
                {homeStatus === 'ok' && (
                  <>
                    <p className="text-sm text-stone-900 font-medium">Residence captured</p>
                    <p className="text-xs text-stone-500 font-mono">{homeLoc.lat.toFixed(4)}, {homeLoc.lng.toFixed(4)} · ±{Math.round(homeLoc.acc)}m</p>
                  </>
                )}
                {homeStatus === 'loading' && <p className="text-sm text-stone-600">Getting position…</p>}
                {homeStatus === 'error' && <p className="text-sm text-rose-700">Couldn't get location. Tap to retry.</p>}
                {homeStatus === 'idle' && <p className="text-sm text-stone-500">Optional — tap to capture home GPS</p>}
              </div>
              <button onClick={captureHome} className="text-xs font-medium text-teal-800 px-2 py-1">
                {homeStatus === 'ok' ? 'Refresh' : 'Capture'}
              </button>
            </div>
          </Card>
        </div>
      </div>
      <div className="fixed bottom-0 inset-x-0 bg-stone-50/95 backdrop-blur-md border-t border-stone-200 p-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        <Button
          onClick={submit}
          disabled={!valid}
          className="w-full"
          icon={ArrowRight}
        >
          Continue to Screening
        </Button>
      </div>

      {showScanner && (
        <OcrScanner
          defaultType={data.siteType === 'school' ? 'studentId' : 'birth'}
          onApply={applyOcr}
          onClose={() => setShowScanner(false)}
        />
      )}
    </div>
  );
};

const ScreeningSetup = ({ patient, onContinue, onBack }) => (
  <div className="min-h-dvh bg-stone-50 pb-24">
    <AppHeader title="Prepare for Screening" onBack={onBack} />
    <div className="p-5 space-y-4">
      <Card className="p-5">
        <p className="font-serif text-lg text-stone-900 mb-1">For {patient.name}</p>
        <p className="text-xs text-stone-500">Age {patient.age} · {patient.address || 'Address not specified'}</p>
      </Card>

      <div className="space-y-3">
        <h2 className="text-xs font-semibold text-stone-500 uppercase tracking-wider px-1">Before you start</h2>
        {[
          { icon: Maximize2, title: "Set your working distance", desc: "Pick a comfortable distance for the space — 6 inches up to 3 feet. You'll set it on the next screen and the analysis adjusts to it." },
          { icon: Zap, title: "Dim the room lights", desc: "The pupil needs to be dilated to capture the red reflex. Close curtains if possible." },
          { icon: Baby, title: "Get attention", desc: "The child must look directly at the camera lens, not the flash. Toys or sounds help." },
          { icon: ScanEye, title: "Both eyes open", desc: "Make sure neither eye is squinting or partially closed during capture." },
        ].map((step, i) => {
          const Icon = step.icon;
          return (
            <Card key={i} className="p-4 flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-teal-900 text-white flex items-center justify-center text-xs font-serif shrink-0">
                {i + 1}
              </div>
              <div className="flex-1">
                <p className="font-medium text-stone-900 text-sm flex items-center gap-2">
                  <Icon size={15} className="text-teal-800" />
                  {step.title}
                </p>
                <p className="text-xs text-stone-500 mt-1 leading-relaxed">{step.desc}</p>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
    <div className="fixed bottom-0 inset-x-0 bg-stone-50/95 backdrop-blur-md border-t border-stone-200 p-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
      <Button onClick={onContinue} className="w-full" icon={Camera}>Open Camera</Button>
    </div>
  </div>
);

// Headset configuration: the child wears a rig with a fixed arm from the brow
// rest to the phone's main camera. The optical distance the algorithm needs is
// the arm length plus the brow-to-pupil setback (~2 cm).
const HEADSET_ARM_IN = 16;                                              // forehead/brow → camera (operator's build)
const FOREHEAD_SETBACK_IN = 0.8;                                       // brow → eye entrance pupil (~2 cm)
const HEADSET_OPTICAL_IN = +(HEADSET_ARM_IN + FOREHEAD_SETBACK_IN).toFixed(1);  // ~16.8 in
const HEADSET_OPTICAL_M = +(HEADSET_OPTICAL_IN * 0.0254).toFixed(3);   // ~0.427 m

// Formats a working distance given in inches as a friendly label.
const fmtDistance = (inches) => {
  const cm = Math.round(inches * 2.54);
  if (inches < 12) return `${inches} in · ${cm} cm`;
  const ft = Math.floor(inches / 12);
  const rem = inches % 12;
  const imp = rem === 0 ? `${ft} ft` : `${ft} ft ${rem} in`;
  return `${imp} · ${cm} cm`;
};

const ScreeningCapture = ({ patient, onCapture, onBack }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraStatus, setCameraStatus] = useState("requesting"); // requesting, live, denied, unavailable
  const [errorDetail, setErrorDetail] = useState("");
  const [captured, setCaptured] = useState(0);
  const [irMode, setIrMode] = useState(false);
  const [phase, setPhase] = useState("ready"); // ready, capturing, done
  const [distanceIn, setDistanceIn] = useState(36); // working distance in inches (6–36)
  const [showDistance, setShowDistance] = useState(false);
  const [headset, setHeadset] = useState(false);    // headset mode locks distance to the rig

  // Effective optical distance used for both display and the photorefraction math.
  const effDistanceIn = headset ? HEADSET_OPTICAL_IN : distanceIn;
  const effDistanceM = headset ? HEADSET_OPTICAL_M : +(distanceIn * 0.0254).toFixed(3);

  useEffect(() => {
    let active = true;

    const requestCamera = async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraStatus("unavailable");
        setErrorDetail("This browser doesn't support camera access. Try Chrome on Android or Safari on iOS.");
        return;
      }
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
        if (!active) { s.getTracks().forEach(t => t.stop()); return; }
        streamRef.current = s;
        if (videoRef.current) {
          videoRef.current.srcObject = s;
          await videoRef.current.play().catch(() => {});
        }
        setCameraStatus("live");
      } catch (e) {
        const name = e?.name || "";
        if (name === "NotAllowedError" || name === "SecurityError") {
          setCameraStatus("denied");
          setErrorDetail("Permission was denied. In the preview pane, the camera is blocked by the sandbox — this works once deployed to a real domain over HTTPS.");
        } else if (name === "NotFoundError") {
          setCameraStatus("unavailable");
          setErrorDetail("No camera was found on this device.");
        } else if (name === "NotReadableError") {
          setCameraStatus("unavailable");
          setErrorDetail("The camera is in use by another app. Close it and try again.");
        } else {
          setCameraStatus("unavailable");
          setErrorDetail(e?.message || "Camera could not be initialized.");
        }
      }
    };

    requestCamera();
    return () => {
      active = false;
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
    };
  }, []);

  const doCapture = () => {
    if (phase === "capturing") return;
    setPhase("capturing");
    let count = 0;
    const interval = setInterval(() => {
      count++;
      setCaptured(count);
      if (count >= 8) {
        clearInterval(interval);
        setPhase("done");
        setTimeout(() => onCapture({
          frames: count, irMode, simulated: cameraStatus !== "live",
          headset, armIn: headset ? HEADSET_ARM_IN : null,
          distanceIn: effDistanceIn, distanceM: effDistanceM,
        }), 600);
      }
    }, 250);
  };

  const showDemoBackground = cameraStatus !== "live";

  return (
    <div className="min-h-dvh bg-black flex flex-col">
      <div className="px-4 py-3 flex items-center gap-3 bg-black/60 text-white">
        <button onClick={onBack} className="p-2 -ml-2"><ChevronLeft size={22} /></button>
        <h1 className="text-sm font-medium flex-1">Screening · {patient.name}</h1>
        <button
          onClick={() => setIrMode(!irMode)}
          className={`text-[10px] px-2.5 py-1 rounded-full border ${irMode ? 'bg-rose-900/40 border-rose-700 text-rose-200' : 'border-white/30 text-white/80'}`}
        >
          {irMode ? 'IR MODE' : 'VISIBLE'}
        </button>
      </div>

      <div className="flex-1 relative overflow-hidden">
        {/* Real camera (hidden when not live) */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-full object-cover ${cameraStatus === "live" ? "block" : "hidden"} ${irMode ? 'sepia contrast-150 saturate-0 hue-rotate-[330deg]' : ''}`}
        />

        {/* Demo background — shown when camera is unavailable */}
        {showDemoBackground && (
          <div className={`absolute inset-0 ${irMode ? 'bg-gradient-to-br from-rose-950 via-stone-900 to-rose-950' : 'bg-gradient-to-br from-stone-800 via-stone-900 to-stone-950'}`}>
            {/* Simulated face silhouette */}
            <svg viewBox="0 0 400 600" className="absolute inset-0 w-full h-full opacity-25">
              <ellipse cx="200" cy="320" rx="130" ry="170" fill="#A89078" />
              {/* Eyes */}
              <ellipse cx="160" cy="290" rx="22" ry="14" fill="#FAF7F2" />
              <ellipse cx="240" cy="290" rx="22" ry="14" fill="#FAF7F2" />
              <circle cx="160" cy="290" r="10" fill="#5C4A2A" />
              <circle cx="240" cy="290" r="10" fill="#5C4A2A" />
              <circle cx="160" cy="290" r="4" fill="#0a0a0a" />
              <circle cx="240" cy="290" r="4" fill="#0a0a0a" />
              <circle cx="158" cy="288" r="1.5" fill="#FAF7F2" />
              <circle cx="238" cy="288" r="1.5" fill="#FAF7F2" />
              {/* Nose, mouth hint */}
              <path d="M 200 320 Q 195 350 200 365 Q 205 360 200 365" stroke="#6B5544" strokeWidth="2" fill="none" />
              <path d="M 180 410 Q 200 420 220 410" stroke="#6B5544" strokeWidth="2" fill="none" />
            </svg>

            {/* Demo mode badge */}
            <div className="absolute top-4 right-4 bg-amber-500/20 border border-amber-400/40 rounded-full px-3 py-1.5 flex items-center gap-1.5">
              <Info size={11} className="text-amber-300" />
              <span className="text-[10px] text-amber-200 font-medium uppercase tracking-wider">Demo Mode</span>
            </div>
          </div>
        )}

        {/* Permission requesting overlay */}
        {cameraStatus === "requesting" && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70">
            <div className="text-center text-white">
              <Loader2 size={32} className="animate-spin mx-auto mb-3" />
              <p className="text-sm">Requesting camera…</p>
            </div>
          </div>
        )}

        {/* Camera error message - subtle banner */}
        {(cameraStatus === "denied" || cameraStatus === "unavailable") && (
          <div className="absolute top-4 left-4 right-20 bg-stone-900/90 backdrop-blur border border-amber-500/30 rounded-xl p-3">
            <div className="flex items-start gap-2">
              <AlertCircle size={14} className="text-amber-400 mt-0.5 shrink-0" />
              <div className="flex-1">
                <p className="text-xs font-medium text-amber-200">Camera not available</p>
                <p className="text-[10px] text-stone-300 mt-0.5 leading-relaxed">{errorDetail}</p>
                <p className="text-[10px] text-stone-400 mt-1">You can still walk through the screening flow with simulated data.</p>
              </div>
            </div>
          </div>
        )}

        {/* Targeting overlay (always shown when not requesting) */}
        {cameraStatus !== "requesting" && (
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/40" />
            {/* Eye-pair target frame */}
            <div className="absolute top-[45%] left-1/2 -translate-x-1/2 -translate-y-1/2">
              <div className="flex gap-6 items-center">
                <div className="w-28 h-28 rounded-full border-2 border-amber-400/80 relative">
                  <div className="absolute inset-3 rounded-full border border-amber-400/40" />
                  <Crosshair size={14} className="text-amber-400/80 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                </div>
                <div className="w-28 h-28 rounded-full border-2 border-amber-400/80 relative">
                  <div className="absolute inset-3 rounded-full border border-amber-400/40" />
                  <Crosshair size={14} className="text-amber-400/80 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
                </div>
              </div>
            </div>
            {/* Distance indicator — tap to adjust */}
            <button
              onClick={() => setShowDistance(true)}
              className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-black/60 rounded-full px-3 py-1.5 flex items-center gap-1.5 pointer-events-auto active:scale-95"
            >
              <Maximize2 size={12} className="text-amber-300" />
              <span className="text-[11px] text-white font-medium">
                {headset ? `Headset · ${HEADSET_ARM_IN}" arm` : fmtDistance(distanceIn)}
              </span>
              <ChevronRight size={11} className="text-white/60 rotate-[-90deg]" />
            </button>
            {/* Scanning ring during capture */}
            {phase === "capturing" && (
              <div className="absolute inset-0 flex items-center justify-center">
                <div className="w-72 h-72 rounded-full border-4 border-amber-400 animate-pulse opacity-60" />
              </div>
            )}
          </div>
        )}
      </div>

      <div className="bg-black/80 p-5 text-white">
        {phase === "ready" && (
          <>
            <p className="text-center text-xs text-white/70 mb-4">
              {cameraStatus === "live"
                ? "Align both eyes inside the rings, then tap to capture an 8-frame burst."
                : cameraStatus === "requesting"
                ? "Waiting for camera permission…"
                : "Tap to run a simulated capture and continue the workflow."}
            </p>
            <button
              onClick={doCapture}
              disabled={cameraStatus === "requesting"}
              className="mx-auto block w-20 h-20 rounded-full bg-white relative active:scale-95 transition-transform disabled:opacity-40"
            >
              <div className="absolute inset-2 rounded-full border-4 border-black" />
            </button>
          </>
        )}
        {phase === "capturing" && (
          <div className="text-center">
            <Loader2 size={28} className="text-amber-400 animate-spin mx-auto mb-2" />
            <p className="text-sm font-medium">Capturing frame {captured} / 8</p>
            <p className="text-xs text-white/60 mt-1">Hold steady…</p>
          </div>
        )}
        {phase === "done" && (
          <div className="text-center">
            <CheckCircle2 size={28} className="text-emerald-400 mx-auto mb-2" />
            <p className="text-sm font-medium">Capture complete</p>
          </div>
        )}
      </div>

      {/* Working-distance adjustment sheet */}
      {showDistance && (
        <div className="absolute inset-0 z-40 flex flex-col justify-end" onClick={() => setShowDistance(false)}>
          <div className="absolute inset-0 bg-black/50" />
          <div className="relative bg-white rounded-t-3xl p-5 pb-8" onClick={(e) => e.stopPropagation()}>
            <div className="w-10 h-1 bg-stone-300 rounded-full mx-auto mb-4" />
            <p className="font-serif text-lg text-stone-900 mb-1">Working distance</p>
            <p className="text-xs text-stone-500 mb-4">
              {headset
                ? "Headset mode uses your rig's fixed, calibrated distance. No adjustment needed."
                : "Set the distance from the camera to the child's eyes. Match it to your space — the analysis adjusts to whatever you choose."}
            </p>

            {/* Headset toggle */}
            <button
              onClick={() => setHeadset(h => !h)}
              className={`w-full mb-4 p-3.5 rounded-xl border flex items-center gap-3 transition-colors ${headset ? 'border-teal-700 bg-teal-50' : 'border-stone-200 bg-white'}`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${headset ? 'bg-teal-900 text-white' : 'bg-stone-100 text-stone-500'}`}>
                <ScanEye size={20} />
              </div>
              <div className="flex-1 text-left">
                <p className="text-sm font-medium text-stone-900">Headset mode</p>
                <p className="text-[11px] text-stone-500 mt-0.5">Fixed {HEADSET_ARM_IN}" arm · ~{HEADSET_OPTICAL_IN}" optical</p>
              </div>
              <div className={`w-11 h-6 rounded-full p-0.5 transition-colors ${headset ? 'bg-teal-700' : 'bg-stone-300'}`}>
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${headset ? 'translate-x-5' : ''}`} />
              </div>
            </button>

            {headset ? (
              <div className="bg-stone-50 rounded-xl p-4 mb-4">
                <div className="text-center mb-3">
                  <p className="font-serif text-3xl text-teal-900">{HEADSET_ARM_IN}" arm</p>
                  <p className="text-xs text-stone-500 mt-1">forehead → camera · optical ≈ {fmtDistance(HEADSET_OPTICAL_IN)}</p>
                </div>
                <div className="bg-teal-50/60 border border-teal-100 rounded-lg p-3 flex items-start gap-2">
                  <Info size={14} className="text-teal-700 mt-0.5 shrink-0" />
                  <p className="text-[11px] text-teal-900 leading-relaxed">
                    A fixed, calibrated distance is treated as reliable — confidence isn't reduced the way a freehand close-up would be. Pair with the eccentric IR LED and collimated fixation target for best results.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="text-center mb-4">
                  <p className="font-serif text-3xl text-teal-900">{fmtDistance(distanceIn)}</p>
                </div>

                <input
                  type="range"
                  min={6}
                  max={36}
                  step={1}
                  value={distanceIn}
                  onChange={(e) => setDistanceIn(+e.target.value)}
                  className="w-full accent-teal-800"
                />
                <div className="flex justify-between text-[10px] text-stone-400 mt-1 mb-4">
                  <span>6 in</span>
                  <span>3 ft</span>
                </div>

                <div className="grid grid-cols-4 gap-2 mb-5">
                  {[{l:'6 in',v:6},{l:'1 ft',v:12},{l:'2 ft',v:24},{l:'3 ft',v:36}].map(p => (
                    <button
                      key={p.v}
                      onClick={() => setDistanceIn(p.v)}
                      className={`py-2 rounded-xl text-xs font-medium border transition-colors ${distanceIn === p.v ? 'bg-teal-900 text-white border-teal-900' : 'bg-white border-stone-200 text-stone-700'}`}
                    >
                      {p.l}
                    </button>
                  ))}
                </div>

                {distanceIn < 18 && (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-4 flex items-start gap-2">
                    <Info size={14} className="text-amber-700 mt-0.5 shrink-0" />
                    <p className="text-[11px] text-amber-900 leading-relaxed">
                      Very close distances suit cramped spaces but reduce refraction precision — the AI will lower its confidence accordingly.
                    </p>
                  </div>
                )}
              </>
            )}

            <Button onClick={() => setShowDistance(false)} className="w-full">Done</Button>
          </div>
        </div>
      )}
    </div>
  );
};

const ScreeningProcessing = ({ patient, captureData, onComplete }) => {
  const [step, setStep] = useState(0);
  const steps = [
    { icon: ScanEye, label: "Detecting pupils & iris", detail: "U-Net segmentation" },
    { icon: Crosshair, label: "Measuring corneal reflexes", detail: "Hirschberg geometry" },
    { icon: Activity, label: "Analyzing crescent patterns", detail: "Eccentric photorefraction" },
    { icon: Brain, label: "Cross-checking with GoCheckKids", detail: "Federated verification" },
    { icon: Sparkles, label: "Computing referral score", detail: "AAPOS-aligned criteria" },
  ];

  useEffect(() => {
    if (step < steps.length) {
      const t = setTimeout(() => setStep(s => s + 1), 900);
      return () => clearTimeout(t);
    } else {
      const result = generateResult(patient, captureData);
      setTimeout(() => onComplete(result), 500);
    }
  }, [step]);

  return (
    <div className="min-h-dvh bg-stone-50 flex flex-col items-center justify-center px-6">
      <IrisRing size={110} animated />
      <p className="font-serif text-xl text-stone-900 mt-6 mb-2">Analyzing</p>
      <p className="text-sm text-stone-500 mb-10">Running 5-stage AI pipeline</p>

      <div className="w-full max-w-sm space-y-2">
        {steps.map((s, i) => {
          const Icon = s.icon;
          const done = i < step;
          const active = i === step;
          return (
            <div key={i} className={`flex items-center gap-3 p-3 rounded-xl transition-all ${active ? 'bg-white border border-teal-200' : done ? 'bg-emerald-50/50' : 'opacity-40'}`}>
              <div className={`w-8 h-8 rounded-full flex items-center justify-center ${done ? 'bg-emerald-100 text-emerald-700' : active ? 'bg-teal-900 text-white' : 'bg-stone-100 text-stone-400'}`}>
                {done ? <Check size={16} /> : active ? <Loader2 size={14} className="animate-spin" /> : <Icon size={14} />}
              </div>
              <div className="flex-1">
                <p className={`text-sm font-medium ${active ? 'text-stone-900' : done ? 'text-stone-700' : 'text-stone-500'}`}>{s.label}</p>
                <p className="text-[10px] text-stone-400 mt-0.5">{s.detail}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Simulated AI result generator that uses clinical concerns as priors.
// In production this would be replaced by a CNN running on the captured frames,
// but the same priors would still be fed to the model alongside the images.
const generateResult = (patient, captureData) => {
  const concerns = patient.concerns || [];
  const age = parseInt(patient.age || 8);
  const seed = (patient.name?.length || 0) * 7 + age * 13 + concerns.length * 17;
  const rand = (s) => {
    const x = Math.sin(s * 9301 + 49297) * 43758.5453;
    return x - Math.floor(x);
  };

  // Working distance from the operator (default ~0.9 m if not provided).
  const distM = captureData?.distanceM || 0.9;
  const distIn = captureData?.distanceIn || 36;
  const isHeadset = !!captureData?.headset;
  const armIn = captureData?.armIn || null;

  let sphereR = 0, sphereL = 0;
  let cylR = 0, cylL = 0;
  let axisR = 90, axisL = 90;
  let align = 0;
  let flags = [];
  let urgent = false;

  // White pupil — urgent, overrides everything
  if (concerns.includes('white')) {
    flags.push('Leukocoria — urgent referral');
    urgent = true;
  }

  // Myopia signal
  if (concerns.includes('distance')) {
    const sev = -1.75 - rand(seed + 1) * 4;   // -1.75 to -5.75 D
    sphereR = sev + (rand(seed + 2) - 0.5) * 0.5;
    sphereL = sev + (rand(seed + 3) - 0.5) * 0.5;
    flags.push('Myopia');
    if (Math.min(sphereR, sphereL) < -5) flags.push('High myopia');
  }

  // Hyperopia signal
  if (concerns.includes('near')) {
    const sev = 2 + rand(seed + 4) * 3;       // +2 to +5 D
    sphereR = sev + (rand(seed + 5) - 0.5) * 0.5;
    sphereL = sev + (rand(seed + 6) - 0.5) * 0.5;
    flags.push('Hyperopia');
  }

  // Squinting → refractive error, often astigmatic
  if (concerns.includes('squint')) {
    if (sphereR === 0) {
      sphereR = -1 - rand(seed + 7) * 2;
      sphereL = -1 - rand(seed + 8) * 2;
      if (!flags.includes('Myopia')) flags.push('Myopia');
    }
    cylR = -(0.75 + rand(seed + 9) * 1.5);
    cylL = -(0.75 + rand(seed + 10) * 1.5);
    axisR = Math.round(rand(seed + 11) * 180);
    axisL = Math.round(rand(seed + 12) * 180);
    flags.push('Astigmatism');
  }

  // Misalignment → strabismus
  if (concerns.includes('misalign')) {
    const direction = rand(seed + 13) > 0.5 ? 1 : -1;
    align = direction * (9 + rand(seed + 14) * 14);   // ±9 to ±23°
    flags.push(direction > 0 ? 'Esotropia' : 'Exotropia');
  }

  // Head tilt → astigmatism + mild misalignment
  if (concerns.includes('tilt')) {
    if (cylR === 0) {
      cylR = -(1 + rand(seed + 15) * 1.5);
      cylL = -(1 + rand(seed + 16) * 1.5);
      axisR = Math.round(rand(seed + 17) * 180);
      axisL = Math.round(rand(seed + 18) * 180);
      flags.push('Astigmatism');
    }
    if (align === 0) align = (rand(seed + 19) - 0.5) * 6;
  }

  // Asthenopia / eye-rubbing → mild refractive error
  if (concerns.includes('rub')) {
    if (sphereR === 0) {
      sphereR = (rand(seed + 20) - 0.3) * 2;
      sphereL = sphereR + (rand(seed + 21) - 0.5) * 0.3;
    }
    flags.push('Asthenopia');
  }

  // Family history amplifies what's there
  if (concerns.includes('family')) {
    sphereR *= 1.25;
    sphereL *= 1.25;
    if (!flags.includes('Family history of refractive error')) {
      flags.push('Family history of refractive error');
    }
  }

  // Routine screening (no concerns): mostly clean with rare incidental finding
  if (concerns.length === 0) {
    sphereR = (rand(seed + 30) - 0.5) * 1.5;
    sphereL = sphereR + (rand(seed + 31) - 0.5) * 0.3;
    align = (rand(seed + 32) - 0.5) * 4;
  }

  // Anisometropia check
  if (Math.abs(sphereR - sphereL) > 1.5) flags.push('Anisometropia');

  // Working distance affects measurement quality. Eccentric photorefraction is
  // most reliable around the standard ~0.9–1.0 m; shorter freehand distances add
  // measurement noise. A HEADSET, however, holds a fixed, pre-calibrated distance
  // (with its own eccentric IR LED + collimated target), so it stays reliable even
  // though it's short — calibration, not distance, is what matters there.
  const optimalM = 0.95;
  const deviation = isHeadset ? 0 : Math.abs(optimalM - distM);   // headset is calibrated
  const noiseScale = isHeadset ? 0.12 : deviation * 0.9;          // small residual vs distance-scaled
  sphereR += (rand(seed + 80) - 0.5) * noiseScale;
  sphereL += (rand(seed + 81) - 0.5) * noiseScale;

  // Verdict
  const significantRefr =
    Math.abs(sphereR) > 1.5 || Math.abs(sphereL) > 1.5 ||
    Math.abs(cylR) > 1 || Math.abs(cylL) > 1;
  const significantAlign = Math.abs(align) > 8;
  const verdict = urgent || significantRefr || significantAlign ? 'REFER' : 'PASS';

  // Confidence — higher when AI agrees with clinical priors and when calibrated (headset)
  let confidence = 0.82 + rand(seed + 50) * 0.13;
  if (urgent) confidence = 0.97;
  if (concerns.length > 0 && verdict === 'REFER') confidence += 0.05;
  if (isHeadset) confidence += 0.05;                              // calibration bonus
  else confidence -= Math.min(0.18, deviation * 0.22);           // freehand distance penalty
  confidence = Math.max(0.55, Math.min(0.99, confidence));

  return {
    verdict,
    confidence,
    rightEye: { sphere: sphereR.toFixed(2), cylinder: cylR.toFixed(2), axis: axisR, pupil: (4.2 + rand(seed + 60)).toFixed(1) },
    leftEye:  { sphere: sphereL.toFixed(2), cylinder: cylL.toFixed(2), axis: axisL, pupil: (4.2 + rand(seed + 61)).toFixed(1) },
    alignment: align.toFixed(1),
    flags: [...new Set(flags)],
    concerns,
    crossCheck: rand(seed + 70) > 0.12 ? 'agree' : 'disagree',
    urgent,
    workingDistanceM: distM,
    workingDistanceIn: distIn,
    headset: isHeadset,
    armIn,
    irMode: captureData?.irMode || false,
    timestamp: Date.now(),
  };
};

const ScreeningResult = ({ patient, result, onReferral, onSave, onBack }) => {
  const pass = result.verdict === "PASS";
  return (
    <div className="min-h-dvh bg-stone-50 pb-32">
      <AppHeader title="Screening Result" onBack={onBack} />
      <div className="p-4 space-y-4">
        {/* DEMO DISCLOSURE — Path A. Remove only when a validated model is in place. */}
        <div className="bg-amber-100 border border-amber-300 rounded-xl p-3.5 flex items-start gap-2.5">
          <AlertCircle size={16} className="text-amber-800 mt-0.5 shrink-0" />
          <p className="text-xs text-amber-900 leading-relaxed">
            <span className="font-semibold">Demonstration result.</span> This screening output is illustrative and is <span className="font-semibold">not</span> a real diagnosis. The ophthalmologist's examination is the source of truth.
          </p>
        </div>
        {/* Verdict hero */}
        <Card className={`p-6 text-center ${pass ? 'bg-emerald-900' : 'bg-rose-900'} text-white border-0`}>
          <div className={`w-16 h-16 mx-auto rounded-full ${pass ? 'bg-emerald-700' : 'bg-rose-700'} flex items-center justify-center mb-3`}>
            {pass ? <Check size={32} strokeWidth={3} /> : <AlertTriangle size={28} />}
          </div>
          <p className="font-serif text-3xl mb-1">{result.verdict}</p>
          <p className="text-xs opacity-80">
            {pass ? "No referral needed at this time." : "This child should see an ophthalmologist."}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs bg-white/10 px-2.5 py-1 rounded-full">
              <Sparkles size={11} />
              AI confidence {(result.confidence * 100).toFixed(0)}%
            </span>
            {result.workingDistanceIn && (
              <span className="inline-flex items-center gap-1.5 text-xs bg-white/10 px-2.5 py-1 rounded-full">
                <Maximize2 size={11} />
                {result.headset ? `Headset ${result.armIn}" arm` : fmtDistance(result.workingDistanceIn)}
              </span>
            )}
            {result.irMode && (
              <span className="inline-flex items-center gap-1.5 text-xs bg-white/10 px-2.5 py-1 rounded-full">
                <Zap size={11} /> IR
              </span>
            )}
          </div>
        </Card>

        {/* Flags */}
        {result.flags.length > 0 && (
          <Card className="p-4">
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-2">Findings</p>
            <div className="flex flex-wrap gap-1.5">
              {result.flags.map(f => <Badge key={f} tone="warning">{f}</Badge>)}
            </div>
          </Card>
        )}

        {/* Refraction table */}
        <Card className="p-4">
          <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3">Refraction</p>
          <div className="grid grid-cols-3 gap-2 text-center mb-2">
            <p className="text-[10px] text-stone-400 uppercase tracking-wider">Sphere</p>
            <p className="text-[10px] text-stone-400 uppercase tracking-wider">Cylinder</p>
            <p className="text-[10px] text-stone-400 uppercase tracking-wider">Axis</p>
          </div>
          <div className="space-y-2">
            <div className="grid grid-cols-[2.5rem_1fr_1fr_1fr] items-center gap-2 bg-stone-50 rounded-lg p-2.5">
              <span className="text-xs font-mono text-stone-500">OD</span>
              <span className="text-center font-mono text-sm text-stone-900">{result.rightEye.sphere}</span>
              <span className="text-center font-mono text-sm text-stone-900">{result.rightEye.cylinder}</span>
              <span className="text-center font-mono text-sm text-stone-900">{result.rightEye.axis}°</span>
            </div>
            <div className="grid grid-cols-[2.5rem_1fr_1fr_1fr] items-center gap-2 bg-stone-50 rounded-lg p-2.5">
              <span className="text-xs font-mono text-stone-500">OS</span>
              <span className="text-center font-mono text-sm text-stone-900">{result.leftEye.sphere}</span>
              <span className="text-center font-mono text-sm text-stone-900">{result.leftEye.cylinder}</span>
              <span className="text-center font-mono text-sm text-stone-900">{result.leftEye.axis}°</span>
            </div>
          </div>
        </Card>

        {/* Alignment */}
        <Card className="p-4">
          <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-2">Ocular Alignment</p>
          <p className="font-mono text-2xl text-stone-900">{result.alignment}°</p>
          <p className="text-xs text-stone-500 mt-1">
            {Math.abs(parseFloat(result.alignment)) > 8 ? "Above threshold — strabismus likely" : "Within normal range"}
          </p>
        </Card>

        {/* Cross-check */}
        <Card className="p-4 flex items-center gap-3">
          <div className={`w-10 h-10 rounded-full flex items-center justify-center ${result.crossCheck === 'agree' ? 'bg-emerald-50' : 'bg-amber-50'}`}>
            {result.crossCheck === 'agree' ? <CheckCircle2 size={20} className="text-emerald-700" /> : <AlertCircle size={20} className="text-amber-700" />}
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-stone-900">GoCheckKids cross-verification</p>
            <p className="text-xs text-stone-500 mt-0.5">
              {result.crossCheck === 'agree' ? "Independent model agrees with this verdict" : "Independent model disagrees — review carefully"}
            </p>
          </div>
        </Card>
      </div>

      <div className="fixed bottom-0 inset-x-0 bg-stone-50/95 backdrop-blur-md border-t border-stone-200 p-4 space-y-2" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        {!pass && (
          <Button onClick={onReferral} variant="accent" icon={MapPin} className="w-full">Find an Ophthalmologist</Button>
        )}
        <Button onClick={onSave} variant={pass ? "primary" : "secondary"} icon={Check} className="w-full">
          Save & Return Home
        </Button>
      </div>
    </div>
  );
};

// Great-circle distance in km between two {lat,lng} points.
const haversineKm = (a, b) => {
  if (!a || !b) return null;
  const R = 6371;
  const toRad = (d) => d * Math.PI / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat), lat2 = toRad(b.lat);
  const h = Math.sin(dLat/2)**2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng/2)**2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

const DHAKA_CENTER = { lat: 23.7465, lng: 90.3760 };

const ReferralMap = ({ patient, result, onSend, onBack }) => {
  const [selected, setSelected] = useState(null);
  const [sent, setSent] = useState(false);

  // Two possible referral origins
  const site = patient.screeningSite || patient.location || null;
  const home = patient.residence || null;
  const hasHome = !!home;

  // Default origin: residence if we have it (more convenient for the family), else the site.
  const [origin, setOrigin] = useState(hasHome ? 'residence' : 'site');

  const originCoords = (origin === 'residence' && home) ? home : (site || DHAKA_CENTER);
  const originIsFallback = !site && origin === 'site';

  const siteTypeLabel = SITE_TYPES.find(t => t.id === patient.siteType)?.label || 'Screening site';

  // Compute real distances from the chosen origin and sort nearest-first.
  const ranked = MOCK_OPHTHALMOLOGISTS
    .map(d => {
      const km = haversineKm(originCoords, { lat: d.lat, lng: d.lng });
      return { ...d, computedKm: km != null ? km : d.dist };
    })
    .sort((a, b) => a.computedKm - b.computedKm);

  return (
    <div className="min-h-dvh bg-stone-50 pb-32">
      <AppHeader title="Refer to Specialist" onBack={onBack} />

      {/* Origin toggle */}
      <div className="px-4 pt-4">
        <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-2 px-1">Find doctors near</p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setOrigin('residence')}
            disabled={!hasHome}
            className={`p-3 rounded-xl border text-left transition-colors ${
              origin === 'residence'
                ? 'border-teal-700 bg-teal-50 ring-2 ring-teal-100'
                : hasHome ? 'border-stone-200 bg-white' : 'border-stone-200 bg-stone-50 opacity-50'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Home size={14} className={origin === 'residence' ? 'text-teal-800' : 'text-stone-500'} />
              <span className="text-sm font-medium text-stone-900">Residence</span>
            </div>
            <p className="text-[10px] text-stone-500 mt-1 truncate">
              {hasHome ? (patient.address || 'Home GPS captured') : 'No home GPS — capture in record'}
            </p>
          </button>
          <button
            onClick={() => setOrigin('site')}
            className={`p-3 rounded-xl border text-left transition-colors ${
              origin === 'site'
                ? 'border-teal-700 bg-teal-50 ring-2 ring-teal-100'
                : 'border-stone-200 bg-white'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <MapPin size={14} className={origin === 'site' ? 'text-teal-800' : 'text-stone-500'} />
              <span className="text-sm font-medium text-stone-900">{siteTypeLabel}</span>
            </div>
            <p className="text-[10px] text-stone-500 mt-1 truncate">
              {patient.siteName || (site ? 'Screening GPS captured' : 'Approx. (Dhaka)')}
            </p>
          </button>
        </div>
        {originIsFallback && (
          <p className="text-[10px] text-amber-700 mt-1.5 px-1">No GPS was captured; distances are approximate from Dhaka centre.</p>
        )}
      </div>

      {/* Stylized map */}
      <div className="relative h-60 mt-4 bg-gradient-to-b from-teal-50 to-stone-100 overflow-hidden border-y border-stone-200">
        <svg viewBox="0 0 400 300" className="w-full h-full">
          <g stroke="#D6D3D1" strokeWidth="6" fill="none">
            <path d="M 0 80 Q 200 100 400 70" />
            <path d="M 0 180 L 400 200" />
            <path d="M 100 0 L 90 300" />
            <path d="M 280 0 Q 290 150 270 300" />
          </g>
          <g stroke="#E7E5E4" strokeWidth="2" fill="none">
            <path d="M 0 130 L 400 140" />
            <path d="M 180 0 L 175 300" />
            <path d="M 350 0 L 360 300" />
          </g>
          <rect x="200" y="150" width="60" height="50" fill="#A7C4A0" opacity="0.4" rx="4" />
          {/* Origin marker */}
          <circle cx="200" cy="170" r="14" fill="#0F766E" opacity="0.2" />
          <circle cx="200" cy="170" r="6" fill="#0F766E" stroke="white" strokeWidth="2" />
          {/* Nearest 4 doctor pins, ordered by current origin */}
          {ranked.map((d, i) => {
            const positions = [[150, 110], [300, 120], [110, 210], [320, 220]];
            const [x, y] = positions[i] || [200, 150];
            const active = selected?.id === d.id;
            return (
              <g key={d.id} onClick={() => setSelected(d)} style={{ cursor: 'pointer' }}>
                <line x1="200" y1="170" x2={x} y2={y} stroke="#E8A33D" strokeWidth="1" strokeDasharray="3,3" opacity={active ? 0.8 : 0.25} />
                <circle cx={x} cy={y} r={active ? 18 : 12} fill="#E8A33D" opacity="0.2" />
                <circle cx={x} cy={y} r={active ? 10 : 8} fill="#E8A33D" stroke="white" strokeWidth="2" />
                <text x={x} y={y + 3} textAnchor="middle" fill="white" fontSize="10" fontWeight="bold">{i + 1}</text>
              </g>
            );
          })}
        </svg>
        <div className="absolute top-3 left-3 bg-white/95 rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5 shadow-sm">
          {origin === 'residence' ? <Home size={11} className="text-teal-700" /> : <Navigation size={11} className="text-teal-700" />}
          {origin === 'residence' ? 'Residence' : siteTypeLabel}
        </div>
      </div>

      <div className="p-4 space-y-3">
        <h2 className="text-xs font-semibold text-stone-500 uppercase tracking-wider px-1">
          Nearest specialists{origin === 'residence' ? ' to home' : ` to ${siteTypeLabel.toLowerCase()}`}
        </h2>
        {ranked.map((d, i) => (
          <Card
            key={d.id}
            className={`p-4 ${selected?.id === d.id ? 'border-amber-400 ring-2 ring-amber-100' : ''}`}
            onClick={() => setSelected(d)}
          >
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-sm font-bold shrink-0">
                {i + 1}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-stone-900 text-sm">{d.name}</p>
                <p className="text-xs text-teal-800 mt-0.5">{d.spec}</p>
                <p className="text-xs text-stone-500 mt-0.5">{d.hosp}</p>
                <div className="flex items-center gap-3 mt-2 text-xs text-stone-500">
                  <span className="flex items-center gap-1"><MapPin size={11} /> {d.computedKm.toFixed(1)} km</span>
                  <span className="flex items-center gap-1"><Star size={11} className="text-amber-500 fill-amber-500" /> {d.rating}</span>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="fixed bottom-0 inset-x-0 bg-stone-50/95 backdrop-blur-md border-t border-stone-200 p-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        <Button
          onClick={() => { onSend({ ...selected, referFrom: origin, referFromCoords: originCoords }); setSent(true); }}
          disabled={!selected || sent}
          variant="accent"
          className="w-full"
          icon={Send}
        >
          {sent ? "Referral sent" : selected ? `Send referral to ${selected.name.split(' ').slice(-1)[0]}` : "Select a specialist"}
        </Button>
      </div>
    </div>
  );
};

// ============ DOCTOR SCREENS ============

const DoctorHome = ({ user, patients, onPatient }) => {
  const pending = patients.filter(p => p.result?.verdict === 'REFER' && !p.diagnosis);
  const reviewed = patients.filter(p => p.diagnosis);
  return (
    <div className="min-h-dvh bg-stone-50 pb-24">
      <div className="bg-gradient-to-b from-teal-900 to-teal-800 px-6 pt-12 pb-8 text-stone-100">
        <p className="text-sm text-teal-200/80">Welcome,</p>
        <h1 className="font-serif text-2xl mt-0.5">{user.name}</h1>
        <p className="text-xs text-teal-200/60 mt-0.5">BM&DC: {user.bmdc}</p>
        <div className="grid grid-cols-2 gap-3 mt-6">
          <div className="bg-teal-800/60 rounded-xl p-3 border border-teal-700/40 relative">
            <p className="text-2xl font-serif text-amber-300">{pending.length}</p>
            <p className="text-[10px] text-teal-200/80 uppercase tracking-wider mt-1">Awaiting review</p>
            {pending.length > 0 && <div className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-400 animate-pulse" />}
          </div>
          <div className="bg-teal-800/60 rounded-xl p-3 border border-teal-700/40">
            <p className="text-2xl font-serif text-amber-300">{reviewed.length}</p>
            <p className="text-[10px] text-teal-200/80 uppercase tracking-wider mt-1">Diagnosed</p>
          </div>
        </div>
      </div>

      <div className="p-4 space-y-4">
        <div>
          <div className="flex items-center justify-between px-1 mb-2">
            <h2 className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Incoming referrals</h2>
            {pending.length > 0 && <Badge tone="danger">{pending.length} new</Badge>}
          </div>
          {pending.length === 0 ? (
            <Card className="p-6 text-center">
              <CheckCircle2 size={28} className="text-emerald-500 mx-auto mb-2" />
              <p className="text-sm text-stone-600">No pending referrals.</p>
              <p className="text-xs text-stone-400 mt-1">You're all caught up.</p>
            </Card>
          ) : (
            <div className="space-y-2">
              {pending.map(p => (
                <Card key={p.id} className="p-4" onClick={() => onPatient(p)}>
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-700 flex items-center justify-center font-serif">
                      {p.name?.[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-medium text-stone-900 text-sm truncate">{p.name}</p>
                        <p className="text-xs text-stone-400 shrink-0">{new Date(p.createdAt).toLocaleDateString('en-GB', { day:'numeric', month:'short' })}</p>
                      </div>
                      <p className="text-xs text-stone-500 mt-0.5">Age {p.age} · referred by {p.operatorName || 'Screener'}</p>
                      {p.result?.flags?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {p.result.flags.slice(0, 3).map(f => <Badge key={f} tone="warning">{f}</Badge>)}
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>

        {reviewed.length > 0 && (
          <div>
            <h2 className="text-xs font-semibold text-stone-500 uppercase tracking-wider px-1 mb-2">Recently diagnosed</h2>
            <div className="space-y-2">
              {reviewed.slice(0, 3).map(p => (
                <Card key={p.id} className="p-3.5 flex items-center gap-3" onClick={() => onPatient(p)}>
                  <div className="w-9 h-9 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-serif text-sm">
                    {p.name?.[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-stone-900 truncate">{p.name}</p>
                    <p className="text-xs text-stone-500 truncate">{p.diagnosis?.primary}</p>
                  </div>
                  <ChevronRight size={16} className="text-stone-300" />
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const PatientDetail = ({ patient, role, onDiagnose, onTreatment, onBack, onAddFollowUp, onRescreen }) => {
  return (
    <div className="min-h-dvh bg-stone-50 pb-32">
      <AppHeader title={patient.name} onBack={onBack} />

      <div className="p-4 space-y-4">
        {/* Patient card */}
        <Card className="p-5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-full bg-teal-50 text-teal-900 flex items-center justify-center font-serif text-xl">
              {patient.name?.[0]}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-serif text-lg text-stone-900">{patient.name}</p>
              <p className="text-xs text-stone-500">Age {patient.age}{patient.sex ? ` · ${patient.sex}` : ''} · {patient.motherName ? `Mother: ${patient.motherName}` : 'Mother not recorded'}</p>
              <p className="text-xs text-stone-500 mt-0.5">{patient.address}</p>
              {patient.phone && <p className="text-xs text-teal-800 mt-1 flex items-center gap-1"><Phone size={11} /> {patient.phone}</p>}
            </div>
          </div>
        </Card>

        {/* Screening result */}
        {patient.result && (
          <Card className="p-4">
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider">AI Screening</p>
              <Badge tone={patient.result.verdict === 'PASS' ? 'success' : 'danger'}>{patient.result.verdict}</Badge>
            </div>
            {patient.concerns?.length > 0 && (
              <div className="mb-3 pb-3 border-b border-stone-100">
                <p className="text-[10px] text-stone-400 uppercase tracking-wider mb-1.5">Reported concerns</p>
                <div className="flex flex-wrap gap-1">
                  {patient.concerns.map(cid => {
                    const c = CONCERN_OPTIONS.find(x => x.id === cid);
                    return c ? <Badge key={cid} tone="info">{c.label}</Badge> : null;
                  })}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-stone-50 rounded-lg p-2.5">
                <p className="text-stone-400">OD Sphere</p>
                <p className="font-mono text-sm text-stone-900">{patient.result.rightEye.sphere} D</p>
              </div>
              <div className="bg-stone-50 rounded-lg p-2.5">
                <p className="text-stone-400">OS Sphere</p>
                <p className="font-mono text-sm text-stone-900">{patient.result.leftEye.sphere} D</p>
              </div>
              <div className="bg-stone-50 rounded-lg p-2.5">
                <p className="text-stone-400">Alignment</p>
                <p className="font-mono text-sm text-stone-900">{patient.result.alignment}°</p>
              </div>
              <div className="bg-stone-50 rounded-lg p-2.5">
                <p className="text-stone-400">AI Confidence</p>
                <p className="font-mono text-sm text-stone-900">{(patient.result.confidence * 100).toFixed(0)}%</p>
              </div>
            </div>
            {patient.result.flags?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {patient.result.flags.map(f => <Badge key={f} tone="warning">{f}</Badge>)}
              </div>
            )}
            {role === 'operator' && !patient.diagnosis && onRescreen && (
              <button
                onClick={onRescreen}
                className="mt-3 w-full text-xs text-teal-800 font-medium py-2 border border-dashed border-stone-300 rounded-lg hover:bg-stone-50"
              >
                Re-screen with updated concerns
              </button>
            )}
          </Card>
        )}

        {/* Diagnosis */}
        {patient.diagnosis ? (
          <Card className="p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Final Diagnosis</p>
              <Badge tone="info">By Dr. {patient.diagnosis.doctorName?.split(' ').slice(-1)[0]}</Badge>
            </div>
            <p className="font-serif text-base text-stone-900">{patient.diagnosis.primary}</p>
            {patient.diagnosis.notes && <p className="text-sm text-stone-600 mt-2 leading-relaxed">{patient.diagnosis.notes}</p>}
          </Card>
        ) : role === 'doctor' && (
          <Button onClick={onDiagnose} variant="primary" icon={FileText} className="w-full">Enter Diagnosis</Button>
        )}

        {/* Treatment */}
        {patient.treatment && (
          <Card className="p-4">
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-2">Treatment Plan</p>
            <p className="text-sm text-stone-900">{patient.treatment.plan}</p>
            {patient.treatment.modules?.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {patient.treatment.modules.map(m => <Badge key={m} tone="info">{m}</Badge>)}
              </div>
            )}
          </Card>
        )}
        {patient.diagnosis && !patient.treatment && role === 'doctor' && (
          <Button onClick={onTreatment} variant="secondary" icon={Heart} className="w-full">Create Treatment Plan</Button>
        )}

        {/* Follow-ups */}
        {patient.followUps?.length > 0 && (
          <Card className="p-4">
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-2">Follow-ups</p>
            <div className="space-y-2">
              {patient.followUps.map((f, i) => (
                <div key={i} className="flex items-center gap-2.5 text-sm">
                  <Calendar size={14} className="text-teal-700" />
                  <span className="text-stone-900">{new Date(f.date).toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })}</span>
                  <span className="text-stone-500 text-xs">{f.note}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
        {patient.treatment && role === 'doctor' && (
          <Button onClick={onAddFollowUp} variant="ghost" icon={Plus} className="w-full">Schedule Follow-up</Button>
        )}
      </div>
    </div>
  );
};

const DiagnosisForm = ({ patient, doctor, onSave, onBack }) => {
  const [primary, setPrimary] = useState("");
  const [notes, setNotes] = useState("");

  const presets = [
    "Mild myopia, both eyes",
    "Refractive amblyopia, left eye",
    "Anisometropic amblyopia",
    "Intermittent exotropia",
    "Congenital esotropia",
    "Hyperopic astigmatism",
    "Strabismic amblyopia",
    "Normal — false referral",
  ];

  return (
    <div className="min-h-dvh bg-stone-50 pb-32">
      <AppHeader title="Enter Diagnosis" onBack={onBack} />
      <div className="p-5 space-y-5">
        <Card className="p-4 bg-stone-50 border-stone-200">
          <p className="text-xs text-stone-500">Patient</p>
          <p className="font-serif text-base text-stone-900">{patient.name}, age {patient.age}</p>
        </Card>

        <Field label="Primary Diagnosis">
          <Input value={primary} onChange={setPrimary} placeholder="Type or pick from suggestions below" />
        </Field>

        <div>
          <p className="text-xs font-medium text-stone-500 mb-2">Common diagnoses</p>
          <div className="flex flex-wrap gap-2">
            {presets.map(p => (
              <button
                key={p}
                onClick={() => setPrimary(p)}
                className={`text-xs px-3 py-1.5 rounded-full border transition-colors ${primary === p ? 'bg-teal-900 text-white border-teal-900' : 'bg-white border-stone-200 text-stone-700'}`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <Field label="Clinical Notes">
          <textarea
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder="Examination findings, additional observations, plan rationale…"
            rows={5}
            className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-teal-700 focus:bg-white transition-colors resize-none"
          />
        </Field>
      </div>
      <div className="fixed bottom-0 inset-x-0 bg-stone-50/95 backdrop-blur-md border-t border-stone-200 p-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        <Button
          onClick={() => onSave({ primary, notes, doctorName: doctor.name, doctorBmdc: doctor.bmdc, date: Date.now() })}
          disabled={!primary}
          className="w-full"
          icon={Check}
        >
          Save Diagnosis
        </Button>
      </div>
    </div>
  );
};

const TreatmentForm = ({ patient, onSave, onBack }) => {
  const [plan, setPlan] = useState("");
  const [modules, setModules] = useState([]);
  const [recallMonths, setRecallMonths] = useState(0);   // spectacle recall

  const moduleOptions = [
    { id: "color", label: "Colour vision (screen & adapt)", icon: Palette },
    { id: "amblyopia", label: "Amblyopia training (CureSight-style)", icon: Target },
    { id: "vision", label: "Vision exercises", icon: Eye },
    { id: "patching", label: "Occlusion patching", icon: Award },
    { id: "atropine", label: "Atropine 0.01% (myopia control)", icon: Heart },
    { id: "dims", label: "DIMS spectacles (myopia control)", icon: Eye },
  ];

  return (
    <div className="min-h-dvh bg-stone-50 pb-32">
      <AppHeader title="Treatment Plan" onBack={onBack} />
      <div className="p-5 space-y-5">
        <Field label="Plan Summary">
          <textarea
            value={plan}
            onChange={e => setPlan(e.target.value)}
            placeholder="Glasses prescription, patching schedule, exercise routine, review dates…"
            rows={5}
            className="w-full px-4 py-3 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-teal-700 focus:bg-white transition-colors resize-none"
          />
        </Field>

        <div>
          <p className="text-xs font-medium text-stone-600 tracking-wide uppercase mb-3">Prescribe in-app modules</p>
          <div className="space-y-2">
            {moduleOptions.map(m => {
              const Icon = m.icon;
              const active = modules.includes(m.id);
              return (
                <Card
                  key={m.id}
                  className={`p-3.5 flex items-center gap-3 ${active ? 'border-teal-700 ring-2 ring-teal-100' : ''}`}
                  onClick={() => setModules(prev => active ? prev.filter(x => x !== m.id) : [...prev, m.id])}
                >
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${active ? 'bg-teal-900 text-white' : 'bg-stone-100 text-stone-500'}`}>
                    <Icon size={18} />
                  </div>
                  <p className="flex-1 text-sm font-medium text-stone-900">{m.label}</p>
                  {active && <Check size={18} className="text-teal-700" />}
                </Card>
              );
            })}
          </div>
        </div>

        <div>
          <p className="text-xs font-medium text-stone-600 tracking-wide uppercase mb-1">Spectacle recall</p>
          <p className="text-xs text-stone-500 mb-3 leading-relaxed">If you prescribed glasses, set when the child should return to recheck the prescription. DilNaz schedules the reminder automatically.</p>
          <div className="flex flex-wrap gap-2">
            {[{l:'None',v:0},{l:'3 mo',v:3},{l:'6 mo',v:6},{l:'12 mo',v:12}].map(o => (
              <button key={o.v} onClick={() => setRecallMonths(o.v)}
                className={`px-3.5 py-2 rounded-xl text-sm font-medium border transition-colors ${recallMonths === o.v ? 'bg-teal-900 text-white border-teal-900' : 'bg-white border-stone-200 text-stone-700'}`}>
                {o.l}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="fixed bottom-0 inset-x-0 bg-stone-50/95 backdrop-blur-md border-t border-stone-200 p-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        <Button
          onClick={() => onSave({
            plan,
            modules: modules.map(m => moduleOptions.find(x => x.id === m).label),
            recallMonths,
            date: Date.now(),
          })}
          disabled={!plan}
          className="w-full"
          icon={Check}
        >
          Save Plan
        </Button>
      </div>
    </div>
  );
};

const FollowUpForm = ({ onSave, onBack }) => {
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  return (
    <div className="min-h-dvh bg-stone-50 pb-32">
      <AppHeader title="Schedule Follow-up" onBack={onBack} />
      <div className="p-5 space-y-5">
        <Field label="Follow-up Date">
          <Input value={date} onChange={setDate} type="date" />
        </Field>
        <Field label="Purpose">
          <Input value={note} onChange={setNote} placeholder="e.g., Recheck visual acuity after 6 weeks of patching" />
        </Field>
      </div>
      <div className="fixed bottom-0 inset-x-0 bg-stone-50/95 backdrop-blur-md border-t border-stone-200 p-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        <Button onClick={() => onSave({ date: new Date(date).getTime(), note })} disabled={!date || !note} className="w-full" icon={Check}>
          Schedule
        </Button>
      </div>
    </div>
  );
};

// ============ TREATMENT MODULES ============

const TreatmentHub = ({ onOpen, onBack }) => {
  const modules = [
    { id: "color", title: "Colour Vision (screen & adapt)", desc: "Detects red-green deficiency — no cure exists, so this screens and helps adaptation", icon: Palette, color: "from-rose-400 to-amber-400" },
    { id: "amblyopia", title: "Amblyopia Training", desc: "Dichoptic exercise — strengthens the weaker eye while watching", icon: Target, color: "from-teal-600 to-blue-600" },
    { id: "vision", title: "Vision Exercises", desc: "Accommodation, convergence, and tracking drills", icon: Eye, color: "from-amber-500 to-rose-500" },
  ];
  return (
    <div className="min-h-dvh bg-stone-50 pb-24">
      <AppHeader title="Treatment Modules" onBack={onBack} />
      <div className="p-4 space-y-3">
        {modules.map(m => {
          const Icon = m.icon;
          return (
            <Card key={m.id} className="p-5 overflow-hidden relative" onClick={() => onOpen(m.id)}>
              <div className={`absolute top-0 right-0 w-32 h-32 rounded-full bg-gradient-to-br ${m.color} opacity-10 -translate-y-12 translate-x-12`} />
              <div className="flex items-start gap-4 relative">
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${m.color} flex items-center justify-center text-white shadow-sm`}>
                  <Icon size={22} strokeWidth={2} />
                </div>
                <div className="flex-1">
                  <p className="font-serif text-lg text-stone-900">{m.title}</p>
                  <p className="text-xs text-stone-500 mt-1 leading-relaxed">{m.desc}</p>
                </div>
                <ChevronRight size={20} className="text-stone-400" />
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
};

const ColorBlindnessTest = ({ onBack }) => {
  const [plateIdx, setPlateIdx] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [input, setInput] = useState("");
  const [showResult, setShowResult] = useState(false);

  const plate = ISHIHARA_PLATES[plateIdx];

  const submit = () => {
    const correct = input.trim() === plate.normal;
    setAnswers([...answers, { plate: plate.id, answer: input, correct, expected: plate.normal }]);
    setInput("");
    if (plateIdx < ISHIHARA_PLATES.length - 1) setPlateIdx(plateIdx + 1);
    else setShowResult(true);
  };

  if (showResult) {
    const correctCount = answers.filter(a => a.correct).length;
    const passed = correctCount >= 3;
    return (
      <div className="min-h-dvh bg-stone-50">
        <AppHeader title="Color Vision Result" onBack={onBack} />
        <div className="p-5">
          <Card className={`p-6 text-center ${passed ? 'bg-emerald-900' : 'bg-amber-700'} text-white border-0`}>
            <div className="w-16 h-16 mx-auto rounded-full bg-white/20 flex items-center justify-center mb-3">
              {passed ? <Check size={32} strokeWidth={3} /> : <AlertTriangle size={28} />}
            </div>
            <p className="font-serif text-2xl mb-1">{correctCount} / {ISHIHARA_PLATES.length}</p>
            <p className="text-sm opacity-90">{passed ? "Normal color vision likely" : "Possible color vision deficiency"}</p>
          </Card>
          <div className="mt-5 space-y-2">
            {answers.map((a, i) => (
              <Card key={i} className="p-3 flex items-center gap-3">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${a.correct ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
                  {a.correct ? <Check size={16} /> : <X size={16} />}
                </div>
                <p className="text-sm text-stone-700 flex-1">Plate {a.plate}</p>
                <p className="text-xs text-stone-500">You said {a.answer || '—'} · Expected {a.expected}</p>
              </Card>
            ))}
          </div>
          {!passed && (
            <Card className="p-4 mt-4 bg-amber-50 border-amber-200">
              <p className="text-xs text-amber-900 leading-relaxed">
                <strong>Note:</strong> This is a screening test only. A formal Ishihara test with calibrated plates should be done in a clinical setting before any diagnosis.
              </p>
            </Card>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-stone-50 pb-32">
      <AppHeader title={`Plate ${plateIdx + 1} of ${ISHIHARA_PLATES.length}`} onBack={onBack} />
      <div className="p-5">
        <p className="text-sm text-stone-600 text-center mb-6">What number do you see?</p>

        {/* Stylized Ishihara plate */}
        <div className="relative w-64 h-64 mx-auto mb-8 rounded-full overflow-hidden bg-stone-100 shadow-inner">
          <svg viewBox="0 0 200 200" className="w-full h-full">
            {/* Background dots */}
            {[...Array(180)].map((_, i) => {
              const angle = (i * 137.5) * Math.PI / 180;
              const r = 5 + (i % 8) * 11;
              const x = 100 + r * Math.cos(angle);
              const y = 100 + r * Math.sin(angle);
              if (Math.sqrt((x-100)**2 + (y-100)**2) > 95) return null;
              const isFigure = isPointInDigit(x, y, plate.number);
              const colorSet = isFigure ? plate.colors.slice(0, 1) : plate.colors.slice(1);
              const color = colorSet[i % colorSet.length];
              const radius = 3 + (i % 4);
              return <circle key={i} cx={x} cy={y} r={radius} fill={color} />;
            })}
          </svg>
        </div>

        <Field label="Your Answer">
          <Input value={input} onChange={setInput} placeholder="Type the number you see" />
        </Field>
        <Button onClick={submit} disabled={!input} className="w-full mt-4" icon={ArrowRight}>
          {plateIdx === ISHIHARA_PLATES.length - 1 ? "See Result" : "Next Plate"}
        </Button>
        <p className="text-xs text-center text-stone-400 mt-4">If you can't see any number, type "0" or leave it.</p>
      </div>
    </div>
  );
};

// Crude digit-shape check for the Ishihara plate (decorative — not a real calibrated test)
function isPointInDigit(x, y, digit) {
  // Map to a normalized space: digit drawn between (60,70) and (140,130)
  if (digit === "12") {
    // "1" stroke
    if (x > 70 && x < 85 && y > 70 && y < 130) return true;
    // "2" curves
    if (x > 95 && x < 130) {
      if (y > 70 && y < 85 && x > 100) return true;
      if (y > 85 && y < 100 && x > 120) return true;
      if (y > 100 && y < 115) return true;
      if (y > 115 && y < 130 && x < 125) return true;
    }
    return false;
  }
  if (digit === "8") {
    const cx1 = 100, cy1 = 88;
    const cx2 = 100, cy2 = 112;
    const d1 = Math.sqrt((x-cx1)**2 + (y-cy1)**2);
    const d2 = Math.sqrt((x-cx2)**2 + (y-cy2)**2);
    return (d1 > 8 && d1 < 13) || (d2 > 10 && d2 < 15);
  }
  if (digit === "29") {
    // 2
    if (x > 70 && x < 95) {
      if (y > 70 && y < 80) return true;
      if (y > 85 && y < 95 && x > 88) return true;
      if (y > 100 && y < 110) return true;
      if (y > 115 && y < 125) return true;
    }
    // 9
    if (x > 105 && x < 130) {
      const cx = 117, cy = 88;
      const d = Math.sqrt((x-cx)**2 + (y-cy)**2);
      if (d > 8 && d < 13) return true;
      if (x > 124 && x < 128 && y > 88 && y < 130) return true;
    }
    return false;
  }
  if (digit === "5") {
    if (x > 80 && x < 120) {
      if (y > 70 && y < 80) return true;
      if (x < 90 && y > 80 && y < 95) return true;
      if (y > 95 && y < 105) return true;
      if (x > 110 && y > 105 && y < 120) return true;
      if (y > 120 && y < 130) return true;
    }
    return false;
  }
  return false;
}

const AmblyopiaTraining = ({ onBack }) => {
  const [running, setRunning] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [score, setScore] = useState(0);
  const [target, setTarget] = useState({ x: 50, y: 50 });
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!running || done) return;
    const tick = setInterval(() => {
      setSeconds(s => {
        if (s >= 30) { setDone(true); setRunning(false); return s; }
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(tick);
  }, [running, done]);

  useEffect(() => {
    if (!running) return;
    const move = setInterval(() => {
      setTarget({ x: 15 + Math.random() * 70, y: 25 + Math.random() * 50 });
    }, 1500);
    return () => clearInterval(move);
  }, [running]);

  const hit = () => {
    setScore(s => s + 1);
    setTarget({ x: 15 + Math.random() * 70, y: 25 + Math.random() * 50 });
  };

  return (
    <div className="min-h-dvh bg-stone-900">
      <div className="bg-stone-900 text-white px-4 py-3 flex items-center gap-3">
        <button onClick={onBack} className="p-2 -ml-2"><ChevronLeft size={22} /></button>
        <h1 className="text-sm font-medium flex-1">Amblyopia Training</h1>
        <div className="text-xs flex items-center gap-3">
          <span>⏱ {seconds}s</span>
          <span>🎯 {score}</span>
        </div>
      </div>

      {!running && !done && (
        <div className="p-6 text-stone-100">
          <Card className="p-5 bg-stone-800 border-stone-700">
            <h2 className="font-serif text-xl text-white mb-2">How this works</h2>
            <p className="text-sm text-stone-300 leading-relaxed mb-3">
              For real treatment, the child wears red-blue dichoptic glasses. The strong eye sees a blurred version while the weak eye sees a crisp target — this forces the weak eye to do the work.
            </p>
            <p className="text-xs text-stone-400 mb-4">
              In this prototype, simply tap the moving target as many times as you can in 30 seconds. A real CureSight-style session lasts 60 minutes daily, with eye-tracking measuring compliance.
            </p>
            <Button onClick={() => setRunning(true)} variant="accent" className="w-full" icon={Target}>Start 30-Second Session</Button>
          </Card>
        </div>
      )}

      {running && (
        <div className="relative h-[calc(100dvh-3.5rem)] overflow-hidden">
          {/* Simulated dichoptic background — blurred 'strong eye' content */}
          <div className="absolute inset-0 bg-gradient-to-br from-rose-900/40 via-amber-900/30 to-rose-900/40 blur-md" />
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-stone-600 text-6xl font-serif blur-sm select-none">cinema</p>
          </div>
          {/* Crisp target for 'weak eye' */}
          <button
            onClick={hit}
            className="absolute w-16 h-16 rounded-full bg-cyan-400 shadow-[0_0_30px_rgba(34,211,238,0.8)] active:scale-90 transition-transform"
            style={{ left: `${target.x}%`, top: `${target.y}%` }}
          >
            <Target className="text-cyan-900 mx-auto" size={28} />
          </button>
        </div>
      )}

      {done && (
        <div className="p-6">
          <Card className="p-6 text-center bg-teal-900 text-white border-0">
            <div className="w-16 h-16 mx-auto rounded-full bg-teal-700 flex items-center justify-center mb-3">
              <CheckCircle2 size={32} />
            </div>
            <p className="font-serif text-2xl mb-1">Session complete</p>
            <p className="text-sm opacity-80">{score} successful fixations in 30 seconds</p>
            <p className="text-xs text-teal-200/70 mt-3">A real treatment course runs daily for 12–16 weeks.</p>
          </Card>
          <Button onClick={onBack} variant="secondary" className="w-full mt-4">Done</Button>
        </div>
      )}
    </div>
  );
};

const VisionExercises = ({ onBack }) => {
  const [exercise, setExercise] = useState(null);
  const exercises = [
    { id: 'pencil', title: 'Pencil push-ups', desc: 'Strengthens convergence', dur: '2 min' },
    { id: 'palming', title: 'Palming', desc: 'Reduces eye strain', dur: '3 min' },
    { id: 'rotation', title: 'Eye rotations', desc: 'Improves extraocular muscle range', dur: '1 min' },
    { id: 'focus', title: 'Near-far focus', desc: 'Trains accommodation', dur: '2 min' },
  ];

  if (exercise) {
    return (
      <div className="min-h-dvh bg-stone-50">
        <AppHeader title={exercise.title} onBack={() => setExercise(null)} />
        <div className="p-5 flex flex-col items-center">
          <IrisRing size={120} animated />
          <h2 className="font-serif text-2xl mt-6 text-stone-900">{exercise.title}</h2>
          <p className="text-sm text-stone-500 mt-1 text-center max-w-xs">{exercise.desc}</p>
          <Card className="p-5 mt-8 w-full">
            <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3">Instructions</p>
            <ol className="space-y-2 text-sm text-stone-700">
              {getExerciseSteps(exercise.id).map((s, i) => (
                <li key={i} className="flex gap-2"><span className="text-amber-600 font-serif">{i+1}.</span><span>{s}</span></li>
              ))}
            </ol>
          </Card>
          <Button onClick={() => setExercise(null)} variant="secondary" className="w-full mt-6" icon={Check}>Mark as Done</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-stone-50">
      <AppHeader title="Vision Exercises" onBack={onBack} />
      <div className="p-4 space-y-3">
        {exercises.map(ex => (
          <Card key={ex.id} className="p-4 flex items-center gap-3" onClick={() => setExercise(ex)}>
            <div className="w-11 h-11 rounded-xl bg-teal-50 text-teal-900 flex items-center justify-center">
              <Eye size={20} />
            </div>
            <div className="flex-1">
              <p className="font-medium text-stone-900 text-sm">{ex.title}</p>
              <p className="text-xs text-stone-500 mt-0.5">{ex.desc}</p>
            </div>
            <Badge>{ex.dur}</Badge>
          </Card>
        ))}
      </div>
    </div>
  );
};

const getExerciseSteps = (id) => {
  const steps = {
    pencil: ["Hold a pencil at arm's length.", "Slowly bring it toward your nose, keeping it in single focus.", "Stop when you see double, then move it back out.", "Repeat 10 times."],
    palming: ["Rub your palms together to warm them.", "Cup them gently over closed eyes — don't press.", "Breathe slowly for 3 minutes.", "Open eyes slowly."],
    rotation: ["Look up, then down, smoothly. 10 times.", "Look left, then right. 10 times.", "Roll eyes clockwise 5 times.", "Roll counter-clockwise 5 times."],
    focus: ["Hold thumb 15 cm from your face.", "Focus on it for 5 seconds.", "Now focus on something across the room for 5 seconds.", "Repeat for 2 minutes."],
  };
  return steps[id] || [];
};

const PatientList = ({ patients, onPatient, onBack, role }) => (
  <div className="min-h-dvh bg-stone-50 pb-24">
    <AppHeader title="All Patients" onBack={onBack} />
    <div className="p-4 space-y-2">
      {patients.length === 0 ? (
        <Card className="p-8 text-center">
          <Users size={32} className="text-stone-300 mx-auto mb-2" />
          <p className="text-sm text-stone-500">No patients in the system yet.</p>
        </Card>
      ) : (
        [...patients].sort((a,b) => b.createdAt - a.createdAt).map(p => (
          <PatientRow key={p.id} patient={p} onClick={() => onPatient(p)} />
        ))
      )}
    </div>
  </div>
);

const FollowUpList = ({ patients, onPatient, onBack }) => {
  const allFollowUps = patients.flatMap(p => (p.followUps || []).map(f => ({ ...f, patient: p })))
    .sort((a, b) => a.date - b.date);
  return (
    <div className="min-h-dvh bg-stone-50 pb-24">
      <AppHeader title="Follow-ups" onBack={onBack} />
      <div className="p-4 space-y-3">
        {allFollowUps.length === 0 ? (
          <Card className="p-8 text-center">
            <Calendar size={32} className="text-stone-300 mx-auto mb-2" />
            <p className="text-sm text-stone-500">No follow-ups scheduled.</p>
          </Card>
        ) : (
          allFollowUps.map((f, i) => {
            const overdue = f.date < Date.now();
            return (
              <Card key={i} className="p-4 flex items-center gap-3" onClick={() => onPatient(f.patient)}>
                <div className={`w-12 h-12 rounded-xl flex flex-col items-center justify-center text-xs font-medium ${overdue ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>
                  <span className="text-base font-serif">{new Date(f.date).getDate()}</span>
                  <span className="text-[9px] uppercase">{new Date(f.date).toLocaleDateString('en-GB', { month: 'short' })}</span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-stone-900 truncate">{f.patient.name}</p>
                  <p className="text-xs text-stone-500 truncate">{f.note}</p>
                </div>
                {overdue && <Badge tone="danger">Overdue</Badge>}
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
};

// ============ PROGRAM ANALYTICS ============
// The public-health instrument: measures the referral pathway and surfaces
// who falls through it. Pathway status is derived from existing records —
// referred (REFER verdict), visited (diagnosis recorded), treated (treatment created).
const computeAnalytics = (patients) => {
  const screened = patients.filter(p => p.result);
  const referred = screened.filter(p => p.result?.verdict === 'REFER');
  const visited  = referred.filter(p => p.diagnosis);
  const treated  = visited.filter(p => p.treatment);

  const bySex = (list, sex) => list.filter(p => p.sex === sex);
  const rate = (a, b) => b > 0 ? Math.round((a / b) * 100) : 0;

  const sexStats = (sex) => {
    const s = bySex(referred, sex);
    const v = bySex(visited, sex);
    return { referred: s.length, visited: v.length, visitRate: rate(v.length, s.length) };
  };

  return {
    screened: screened.length,
    referred: referred.length,
    visited: visited.length,
    treated: treated.length,
    referralRate: rate(referred.length, screened.length),
    visitRate: rate(visited.length, referred.length),
    treatmentRate: rate(treated.length, visited.length),
    notVisited: referred.length - visited.length,
    boys: sexStats('Boy'),
    girls: sexStats('Girl'),
  };
};

const FunnelBar = ({ label, count, total, pct, tone }) => {
  const width = total > 0 ? Math.max(6, Math.round((count / total) * 100)) : 6;
  const tones = { teal: 'bg-teal-700', amber: 'bg-amber-500', blue: 'bg-sky-600', green: 'bg-emerald-600' };
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1">
        <span className="text-sm text-stone-700">{label}</span>
        <span className="text-sm font-mono text-stone-900">{count}{pct != null && <span className="text-stone-400"> · {pct}%</span>}</span>
      </div>
      <div className="h-3 bg-stone-100 rounded-full overflow-hidden">
        <div className={`h-full rounded-full ${tones[tone]}`} style={{ width: `${width}%` }} />
      </div>
    </div>
  );
};

const Analytics = ({ patients, onBack, onLearningLoop }) => {
  const a = computeAnalytics(patients);
  const gap = a.boys.visitRate - a.girls.visitRate;
  const labelled = patients.filter(p => p.result && p.diagnosis).length;

  return (
    <div className="min-h-dvh bg-stone-50 pb-24">
      <AppHeader title="Program Analytics" onBack={onBack} />
      <div className="p-4 space-y-4">

        {a.screened === 0 ? (
          <Card className="p-8 text-center">
            <TrendingUp size={32} className="text-stone-300 mx-auto mb-2" />
            <p className="text-sm text-stone-500">No screenings yet.</p>
            <p className="text-xs text-stone-400 mt-1">Pathway metrics appear once children are screened and referred.</p>
          </Card>
        ) : (
          <>
            {/* The funnel */}
            <Card className="p-5">
              <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-4">Referral pathway</p>
              <div className="space-y-3.5">
                <FunnelBar label="Screened" count={a.screened} total={a.screened} tone="teal" />
                <FunnelBar label="Referred" count={a.referred} total={a.screened} pct={a.referralRate} tone="amber" />
                <FunnelBar label="Visited specialist" count={a.visited} total={a.screened} pct={a.visitRate} tone="blue" />
                <FunnelBar label="Received treatment" count={a.treated} total={a.screened} pct={a.treatmentRate} tone="green" />
              </div>
              <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-stone-100 text-center">
                <div><p className="font-serif text-2xl text-amber-600">{a.referralRate}%</p><p className="text-[10px] text-stone-500 uppercase tracking-wider mt-0.5">Referral rate</p></div>
                <div><p className="font-serif text-2xl text-sky-700">{a.visitRate}%</p><p className="text-[10px] text-stone-500 uppercase tracking-wider mt-0.5">Visit rate</p></div>
                <div><p className="font-serif text-2xl text-emerald-700">{a.treatmentRate}%</p><p className="text-[10px] text-stone-500 uppercase tracking-wider mt-0.5">Treatment rate</p></div>
              </div>
            </Card>

            {/* The leak — referred but never arrived */}
            {a.notVisited > 0 && (
              <Card className="p-4 border-amber-200 bg-amber-50/50">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                    <AlertTriangle size={18} className="text-amber-700" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-amber-900">{a.notVisited} referred {a.notVisited === 1 ? 'child has' : 'children have'} not reached a specialist</p>
                    <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">These are the cases for outreach — the pathway's real bottleneck. Handle follow-up contact outside the app.</p>
                  </div>
                </div>
              </Card>
            )}

            {/* Gender gap in follow-through */}
            <Card className="p-5">
              <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-4">Follow-through by sex</p>
              <div className="space-y-4">
                <div>
                  <div className="flex items-baseline justify-between mb-1">
                    <span className="text-sm text-stone-700">Boys</span>
                    <span className="text-sm font-mono text-stone-900">{a.boys.visited}/{a.boys.referred} · {a.boys.visitRate}%</span>
                  </div>
                  <div className="h-3 bg-stone-100 rounded-full overflow-hidden"><div className="h-full bg-teal-700 rounded-full" style={{ width: `${Math.max(2, a.boys.visitRate)}%` }} /></div>
                </div>
                <div>
                  <div className="flex items-baseline justify-between mb-1">
                    <span className="text-sm text-stone-700">Girls</span>
                    <span className="text-sm font-mono text-stone-900">{a.girls.visited}/{a.girls.referred} · {a.girls.visitRate}%</span>
                  </div>
                  <div className="h-3 bg-stone-100 rounded-full overflow-hidden"><div className="h-full bg-pink-500 rounded-full" style={{ width: `${Math.max(2, a.girls.visitRate)}%` }} /></div>
                </div>
              </div>
              {(a.boys.referred > 0 && a.girls.referred > 0) && Math.abs(gap) >= 10 && (
                <div className="mt-4 pt-4 border-t border-stone-100">
                  <p className="text-xs text-stone-600 leading-relaxed">
                    <span className="font-medium text-stone-900">{Math.abs(gap)}-point gap.</span> {gap > 0 ? 'Girls' : 'Boys'} are less likely to reach a specialist after referral — worth investigating for cultural or access barriers.
                  </p>
                </div>
              )}
            </Card>

            <p className="text-[11px] text-stone-400 text-center leading-relaxed px-4">
              Educational and cultural gaps need fields beyond sex; sex is the one captured at registration today. Visit and treatment status are derived from doctor entries.
            </p>
          </>
        )}

        {/* Self-learning loop entry — always available (also hosts dataset import) */}
        <Card className="p-4" onClick={onLearningLoop}>
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-teal-900 text-white flex items-center justify-center shrink-0">
              <GitBranch size={20} />
            </div>
            <div className="flex-1">
              <p className="font-medium text-stone-900 text-sm">Self-learning loop</p>
              <p className="text-xs text-stone-500 mt-0.5">{labelled} confirmed label{labelled === 1 ? '' : 's'} from ophthalmologists · import verified datasets</p>
            </div>
            <ChevronRight size={18} className="text-stone-400" />
          </div>
        </Card>
      </div>
    </div>
  );
};

// ============ SELF-LEARNING LOOP ============
// Every case the ophthalmologist confirms becomes a labelled training example:
// the screening verdict/measurements paired with the clinician's diagnosis (the
// ground truth). "Normal — false referral" diagnoses are the negative labels.
// Developers can also import externally verified datasets into the same loop.
const buildLabels = (patients) => patients
  .filter(p => p.result && p.diagnosis)
  .map(p => {
    const screenRefer = p.result.verdict === 'REFER';
    const dx = (p.diagnosis.primary || '').toLowerCase();
    const confirmedNormal = dx.includes('normal') || dx.includes('false referral');
    // Agreement = screening said refer AND doctor found a real condition, or
    // screening passed AND doctor confirmed normal.
    const agree = screenRefer ? !confirmedNormal : confirmedNormal;
    return {
      id: p.id,
      name: p.name,
      screenVerdict: p.result.verdict,
      confidence: p.result.confidence,
      diagnosis: p.diagnosis.primary,
      label: confirmedNormal ? 'normal' : 'condition',
      agree,
      source: 'clinic',
      date: p.diagnosis.date,
    };
  });

const LearningLoop = ({ patients, dataset, onImport, onBack }) => {
  const clinicLabels = buildLabels(patients);
  const importedCount = dataset.length;
  const totalLabels = clinicLabels.length + importedCount;
  const agreed = clinicLabels.filter(l => l.agree).length;
  const agreementRate = clinicLabels.length ? Math.round((agreed / clinicLabels.length) * 100) : 0;
  const falseReferrals = clinicLabels.filter(l => l.screenVerdict === 'REFER' && l.label === 'normal').length;
  const fileRef = useRef(null);
  const [importMsg, setImportMsg] = useState(null);

  const onFile = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const rows = Array.isArray(parsed) ? parsed : (parsed.records || []);
        if (!rows.length) throw new Error('No records found');
        // Keep only verified rows with a label; tag provenance and timestamp.
        const clean = rows
          .filter(r => r && (r.label || r.diagnosis))
          .map((r, i) => ({
            id: r.id || `ds_${Date.now()}_${i}`,
            label: (r.label || (String(r.diagnosis).toLowerCase().includes('normal') ? 'normal' : 'condition')),
            diagnosis: r.diagnosis || r.label,
            source: r.source || file.name.replace(/\.json$/i, ''),
            verified: r.verified !== false,
            features: r.features || null,
            importedAt: Date.now(),
          }));
        onImport(clean);
        setImportMsg({ ok: true, text: `Imported ${clean.length} verified record${clean.length === 1 ? '' : 's'} into the loop.` });
      } catch (err) {
        setImportMsg({ ok: false, text: `Could not read dataset: ${err.message}. Expected a JSON array of records with a "label" or "diagnosis" field.` });
      }
      if (fileRef.current) fileRef.current.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <div className="min-h-dvh bg-stone-50 pb-24">
      <AppHeader title="Self-learning Loop" onBack={onBack} />
      <div className="p-4 space-y-4">
        <Card className="p-5">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="font-serif text-2xl text-teal-800">{totalLabels}</p><p className="text-[10px] text-stone-500 uppercase tracking-wider mt-0.5">Training labels</p></div>
            <div><p className="font-serif text-2xl text-emerald-700">{agreementRate}%</p><p className="text-[10px] text-stone-500 uppercase tracking-wider mt-0.5">Screen ↔ doctor</p></div>
            <div><p className="font-serif text-2xl text-amber-600">{falseReferrals}</p><p className="text-[10px] text-stone-500 uppercase tracking-wider mt-0.5">False referrals</p></div>
          </div>
          <p className="text-[11px] text-stone-400 leading-relaxed mt-4 pt-3 border-t border-stone-100">
            Each diagnosis a registered ophthalmologist confirms pairs with the screening output to form a labelled example. The clinician is always the ground truth; the model retrains on these labels as the program runs.
          </p>
        </Card>

        {/* Developer: import verified dataset */}
        <Card className="p-4 border-teal-200 bg-teal-50/30">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white border border-teal-200 flex items-center justify-center shrink-0">
              <Database size={18} className="text-teal-800" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-stone-900">Import verified dataset</p>
              <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">Developer-curated labelled records (JSON) are added to the loop alongside clinic labels. {importedCount > 0 && <span className="text-teal-800 font-medium">{importedCount} imported.</span>}</p>
            </div>
          </div>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={onFile} className="hidden" />
          <Button onClick={() => fileRef.current?.click()} variant="secondary" className="w-full mt-3" icon={Upload}>Choose JSON file</Button>
          {importMsg && (
            <p className={`text-[11px] mt-2 leading-relaxed ${importMsg.ok ? 'text-emerald-700' : 'text-rose-700'}`}>{importMsg.text}</p>
          )}
        </Card>

        {/* Recent labels */}
        <div>
          <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-2 px-1">Recent confirmed labels</p>
          {clinicLabels.length === 0 ? (
            <Card className="p-6 text-center">
              <GitBranch size={28} className="text-stone-300 mx-auto mb-2" />
              <p className="text-sm text-stone-500">No confirmed labels yet.</p>
              <p className="text-xs text-stone-400 mt-1">They appear once an ophthalmologist records a diagnosis on a screened child.</p>
            </Card>
          ) : (
            <div className="space-y-2">
              {clinicLabels.slice().reverse().slice(0, 12).map(l => (
                <Card key={l.id} className="p-3.5 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-stone-900 truncate">{l.name}</p>
                    <p className="text-xs text-stone-500 truncate">Screen: {l.screenVerdict} → Doctor: {l.diagnosis}</p>
                  </div>
                  <Badge tone={l.agree ? 'success' : 'danger'}>{l.agree ? 'agree' : 'mismatch'}</Badge>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const Profile = ({ user, onLogout, onBack }) => (
  <div className="min-h-dvh bg-stone-50 pb-24">
    <AppHeader title="Profile" onBack={onBack} />
    <div className="p-5 space-y-4">
      <Card className="p-6 text-center">
        <div className="w-20 h-20 mx-auto rounded-full bg-teal-900 text-white flex items-center justify-center font-serif text-2xl mb-3">
          {user.name?.[0]}
        </div>
        <p className="font-serif text-xl text-stone-900">{user.name}</p>
        <p className="text-xs text-stone-500 mt-1">{user.role === 'doctor' ? (user.bmdc ? `BM&DC ${user.bmdc}` : '') : [user.designation, user.facility].filter(Boolean).join(' · ')}</p>
        <Badge tone="info">{user.role === 'doctor' ? 'Ophthalmologist' : 'Screener'}</Badge>
      </Card>
      <Card className="p-4">
        <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3">Account</p>
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-500">Signed in with</span>
            <span className="text-sm text-stone-900 capitalize">{user.method || 'device'}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-stone-500 shrink-0">User ID</span>
            <span className="text-xs text-stone-700 font-mono truncate">{user.userId || '—'}</span>
          </div>
          {user.deviceId && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-stone-500 shrink-0">Device</span>
              <span className="text-xs text-stone-700 font-mono truncate">{user.deviceId}</span>
            </div>
          )}
          {user.role !== 'doctor' && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-stone-500 shrink-0">Authorization</span>
              <span className={`text-xs font-medium ${user.authVerified ? 'text-emerald-700' : 'text-amber-700'}`}>
                {user.authVerified ? 'Verified' : user.authorized ? 'Provisional' : '—'}
              </span>
            </div>
          )}
          {user.role === 'doctor' && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-stone-500 shrink-0">BM&DC check</span>
              <span className={`text-xs font-medium ${user.bmdcVerified ? 'text-emerald-700' : 'text-stone-500'}`}>
                {user.bmdcVerified ? 'Confirmed' : 'Not confirmed'}
              </span>
            </div>
          )}
        </div>
      </Card>
      <Card className="p-4">
        <p className="text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3">About DilNaz</p>
        <p className="text-sm text-stone-700 leading-relaxed mb-2">
          AI-assisted pediatric vision screening built for community health programs in Bangladesh.
        </p>
        <p className="text-xs text-stone-500 leading-relaxed">
          The screening AI is calibrated to AAPOS criteria with GoCheckKids cross-verification. All findings require confirmation by a registered ophthalmologist before any clinical action.
        </p>
      </Card>
      <Button onClick={onLogout} variant="danger" icon={LogOut} className="w-full">Sign Out</Button>
    </div>
  </div>
);

const RescreenConcerns = ({ patient, onContinue, onBack }) => {
  const [concerns, setConcerns] = useState(patient.concerns || []);
  return (
    <div className="min-h-dvh bg-stone-50 pb-32">
      <AppHeader title="Update Concerns" onBack={onBack} />
      <div className="p-5 space-y-4">
        <Card className="p-4 bg-amber-50 border-amber-200">
          <p className="text-xs text-amber-900 leading-relaxed">
            Re-screening <strong>{patient.name}</strong>. Update the clinical observations below, then continue to a fresh capture. The previous result will be replaced.
          </p>
        </Card>
        <div>
          <p className="text-xs font-medium text-stone-600 tracking-wide uppercase mb-3">Clinical Observations</p>
          <div className="space-y-2">
            {CONCERN_OPTIONS.map(c => {
              const active = concerns.includes(c.id);
              const urgent = c.id === 'white';
              return (
                <button
                  key={c.id}
                  onClick={() => setConcerns(prev => active ? prev.filter(x => x !== c.id) : [...prev, c.id])}
                  className={`w-full p-3.5 rounded-xl border text-left flex items-start gap-3 transition-colors ${
                    active
                      ? urgent ? 'border-rose-400 bg-rose-50' : 'border-teal-700 bg-teal-50'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 mt-0.5 ${
                    active
                      ? urgent ? 'bg-rose-600 border-rose-600' : 'bg-teal-800 border-teal-800'
                      : 'border-stone-300'
                  }`}>
                    {active && <Check size={12} className="text-white" strokeWidth={3} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={`text-sm font-medium flex items-center gap-1.5 ${
                      active ? urgent ? 'text-rose-900' : 'text-teal-900' : 'text-stone-800'
                    }`}>
                      {c.label}
                      {urgent && <AlertCircle size={12} className="text-rose-600" />}
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5">{c.hint}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
      <div className="fixed bottom-0 inset-x-0 bg-stone-50/95 backdrop-blur-md border-t border-stone-200 p-4" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        <Button onClick={() => onContinue(concerns)} className="w-full" icon={Camera}>Continue to Screening</Button>
      </div>
    </div>
  );
};

const SaveStatusBanner = ({ saveError, lastSavedAt, patientCount }) => {
  if (saveError) {
    return (
      <div className="bg-rose-50 border-b border-rose-200 px-4 py-2.5 flex items-start gap-2">
        <AlertCircle size={16} className="text-rose-700 mt-0.5 shrink-0" />
        <div className="flex-1">
          <p className="text-xs font-medium text-rose-900">Records aren't saving</p>
          <p className="text-[10px] text-rose-700 mt-0.5 leading-relaxed">{saveError}. Data may be lost on reload. This usually means the artifact sandbox is blocking storage — deploy to a real domain to fix.</p>
        </div>
      </div>
    );
  }
  if (!lastSavedAt) return null;
  const secs = Math.floor((Date.now() - lastSavedAt) / 1000);
  const when = secs < 5 ? 'just now' : secs < 60 ? `${secs}s ago` : `${Math.floor(secs/60)}m ago`;
  return (
    <div className="bg-emerald-50/60 px-4 py-1.5 flex items-center gap-1.5 justify-center">
      <CheckCircle2 size={11} className="text-emerald-700" />
      <p className="text-[10px] text-emerald-800">{patientCount} record{patientCount !== 1 ? 's' : ''} saved · {when}</p>
    </div>
  );
};

// ============ MAIN APP ============

export default function App() {
  const [screen, setScreen] = useState('booting');
  const [user, setUser] = useState(null);
  const [patients, setPatients] = useState([]);
  const [dataset, setDataset] = useState([]);   // developer-imported verified labels
  const [currentPatient, setCurrentPatient] = useState(null);
  const [captureData, setCaptureData] = useState(null);
  const [tab, setTab] = useState('home');
  const [saveError, setSaveError] = useState(null);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [hydrated, setHydrated] = useState(false);
  const [pendingRole, setPendingRole] = useState(null);   // role chosen before sign-in
  const [pendingAuth, setPendingAuth] = useState(null);    // {userId, method} after provider sign-in

  // Keep a ref of patients so async saves always use the latest list,
  // not a stale closure from a previous render.
  const patientsRef = useRef([]);
  useEffect(() => { patientsRef.current = patients; }, [patients]);

  useEffect(() => {
    (async () => {
      const list = await loadPatients();
      setPatients(list);
      setDataset(await loadDataset());
      // Restore a previous session if one exists — keeps the user signed in.
      const session = await loadSession();
      if (session && session.userId && session.role) {
        setUser(session);
        setScreen(session.role === 'doctor' ? 'doctorHome' : 'operatorHome');
      } else {
        setScreen('welcome');
      }
      setHydrated(true);
    })();
  }, []);

  // Upsert by id, using ref to avoid stale-closure bugs, and persist immediately.
  const upsertPatient = async (patient) => {
    const current = patientsRef.current;
    const exists = current.some(p => p.id === patient.id);
    const list = exists
      ? current.map(p => p.id === patient.id ? patient : p)
      : [...current, patient];
    patientsRef.current = list;
    setPatients(list);
    const res = await savePatients(list);
    if (res.ok) { setSaveError(null); setLastSavedAt(Date.now()); }
    else setSaveError(res.error);
    return res.ok;
  };

  // Merge developer-imported labelled records into the self-learning loop, de-duped by id.
  const importDataset = async (records) => {
    const byId = new Map(dataset.map(r => [r.id, r]));
    records.forEach(r => byId.set(r.id, r));
    const merged = Array.from(byId.values());
    setDataset(merged);
    await saveDataset(merged);
  };

  // ---- Routing helpers ----
  const goHome = () => setScreen(user?.role === 'doctor' ? 'doctorHome' : 'operatorHome');
  const logout = async () => {
    await clearSession();
    setUser(null); setCurrentPatient(null); setPendingRole(null); setPendingAuth(null);
    setScreen('welcome'); setTab('home');
  };

  const completeSignIn = async (profile) => {
    await saveSession(profile);   // persist userId + role + name across sessions
    setUser(profile);
    setScreen(profile.role === 'doctor' ? 'doctorHome' : 'operatorHome');
  };

  // ---- Boot / Welcome / Auth ----
  if (screen === 'booting') {
    return (
      <div className="min-h-dvh bg-stone-50 flex flex-col items-center justify-center">
        <IrisRing size={96} animated />
        <p className="font-serif text-2xl text-stone-900 mt-5">DilNaz</p>
        <Loader2 size={18} className="text-stone-400 animate-spin mt-3" />
      </div>
    );
  }

  if (screen === 'welcome') return <Welcome onRole={(r) => { setPendingRole(r); setScreen('signIn'); }} />;

  if (screen === 'signIn') return <SignInMethods
    role={pendingRole}
    onBack={() => setScreen('welcome')}
    onAuthenticated={(auth) => { setPendingAuth(auth); setScreen('completeProfile'); }} />;

  if (screen === 'completeProfile') return <CompleteProfile
    role={pendingRole}
    auth={pendingAuth}
    onBack={() => setScreen('signIn')}
    onComplete={completeSignIn} />;

  const NavWrap = ({ children, role }) => (
    <>
      {children}
      <BottomNav current={tab} role={role} onNav={(t) => {
        setTab(t);
        if (role === 'doctor') {
          if (t === 'home') setScreen('doctorHome');
          if (t === 'patients') setScreen('patientList');
          if (t === 'followup') setScreen('followupList');
          if (t === 'analytics') setScreen('analytics');
          if (t === 'profile') setScreen('profile');
        } else {
          if (t === 'home') setScreen('operatorHome');
          if (t === 'patients') setScreen('patientList');
          if (t === 'treatment') setScreen('treatmentHub');
          if (t === 'analytics') setScreen('analytics');
          if (t === 'profile') setScreen('profile');
        }
      }} />
    </>
  );

  // ---- Operator flow ----
  if (screen === 'operatorHome') return <NavWrap role="operator">
    <SaveStatusBanner saveError={saveError} lastSavedAt={lastSavedAt} patientCount={patients.length} />
    <OperatorHome user={user} patients={patients}
      onNew={() => setScreen('newPatient')}
      onPatient={(p) => { setCurrentPatient(p); setScreen('patientDetail'); }} />
  </NavWrap>;

  if (screen === 'newPatient') return <NewPatient
    onBack={() => setScreen('operatorHome')}
    onSubmit={async (p) => {
      const withOp = { ...p, operatorName: user.name, operatorFacility: user.facility, operatorDesignation: user.designation, operatorPhone: user.phone, operatorId: user.userId, operatorDeviceId: user.deviceId };
      setCurrentPatient(withOp);
      await upsertPatient(withOp);  // persist immediately — don't wait for screening to finish
      setScreen('screenSetup');
    }} />;

  if (screen === 'screenSetup') return <ScreeningSetup
    patient={currentPatient}
    onBack={() => setScreen('newPatient')}
    onContinue={() => setScreen('screenCapture')} />;

  if (screen === 'screenCapture') return <ScreeningCapture
    patient={currentPatient}
    onBack={() => setScreen('screenSetup')}
    onCapture={(data) => { setCaptureData(data); setScreen('screenProcess'); }} />;

  if (screen === 'screenProcess') return <ScreeningProcessing
    patient={currentPatient}
    captureData={captureData}
    onComplete={async (result) => {
      const updated = { ...currentPatient, result };
      setCurrentPatient(updated);
      await upsertPatient(updated);
      setScreen('screenResult');
    }} />;

  if (screen === 'screenResult') return <ScreeningResult
    patient={currentPatient}
    result={currentPatient.result}
    onBack={() => setScreen('operatorHome')}
    onReferral={() => setScreen('referralMap')}
    onSave={() => { setScreen('operatorHome'); setCurrentPatient(null); }} />;

  if (screen === 'referralMap') return <ReferralMap
    patient={currentPatient}
    result={currentPatient.result}
    onBack={() => setScreen('screenResult')}
    onSend={async (doc) => {
      const updated = { ...currentPatient, referral: { doctor: doc, sentAt: Date.now() } };
      setCurrentPatient(updated);
      await upsertPatient(updated);
      setTimeout(() => setScreen('operatorHome'), 1500);
    }} />;

  // ---- Doctor flow ----
  if (screen === 'doctorHome') return <NavWrap role="doctor">
    <SaveStatusBanner saveError={saveError} lastSavedAt={lastSavedAt} patientCount={patients.length} />
    <DoctorHome user={user} patients={patients}
      onPatient={(p) => { setCurrentPatient(p); setScreen('patientDetail'); }} />
  </NavWrap>;

  if (screen === 'patientDetail') return <PatientDetail
    patient={patients.find(p => p.id === currentPatient.id) || currentPatient}
    role={user?.role}
    onBack={goHome}
    onDiagnose={() => setScreen('diagnosisForm')}
    onTreatment={() => setScreen('treatmentForm')}
    onAddFollowUp={() => setScreen('followUpForm')}
    onRescreen={() => setScreen('rescreenConcerns')} />;

  if (screen === 'rescreenConcerns') return <RescreenConcerns
    patient={currentPatient}
    onBack={() => setScreen('patientDetail')}
    onContinue={async (updatedConcerns) => {
      const updated = { ...currentPatient, concerns: updatedConcerns, result: null };
      setCurrentPatient(updated);
      await upsertPatient(updated);  // persist concerns now, in case screening is interrupted
      setScreen('screenSetup');
    }} />;

  if (screen === 'diagnosisForm') return <DiagnosisForm
    patient={currentPatient}
    doctor={user}
    onBack={() => setScreen('patientDetail')}
    onSave={async (diagnosis) => {
      const updated = { ...currentPatient, diagnosis };
      setCurrentPatient(updated);
      await upsertPatient(updated);
      setScreen('patientDetail');
    }} />;

  if (screen === 'treatmentForm') return <TreatmentForm
    patient={currentPatient}
    onBack={() => setScreen('patientDetail')}
    onSave={async (treatment) => {
      let updated = { ...currentPatient, treatment };
      // Auto-schedule a spectacle recall as a follow-up.
      if (treatment.recallMonths > 0) {
        const due = new Date();
        due.setMonth(due.getMonth() + treatment.recallMonths);
        const recall = { date: due.getTime(), note: `Spectacle recheck (${treatment.recallMonths} mo)`, autoRecall: true };
        updated = { ...updated, followUps: [...(currentPatient.followUps || []), recall] };
      }
      setCurrentPatient(updated);
      await upsertPatient(updated);
      setScreen('patientDetail');
    }} />;

  if (screen === 'followUpForm') return <FollowUpForm
    onBack={() => setScreen('patientDetail')}
    onSave={async (followUp) => {
      const updated = { ...currentPatient, followUps: [...(currentPatient.followUps || []), followUp] };
      setCurrentPatient(updated);
      await upsertPatient(updated);
      setScreen('patientDetail');
    }} />;

  // ---- Shared ----
  if (screen === 'patientList') return <NavWrap role={user?.role}>
    <PatientList patients={patients} role={user?.role} onBack={goHome}
      onPatient={(p) => { setCurrentPatient(p); setScreen('patientDetail'); }} />
  </NavWrap>;

  if (screen === 'followupList') return <NavWrap role="doctor">
    <FollowUpList patients={patients}
      onBack={goHome}
      onPatient={(p) => { setCurrentPatient(p); setScreen('patientDetail'); }} />
  </NavWrap>;

  if (screen === 'treatmentHub') return <NavWrap role="operator">
    <TreatmentHub onBack={goHome}
      onOpen={(id) => setScreen(id === 'color' ? 'colorTest' : id === 'amblyopia' ? 'amblyopiaTrain' : 'visionEx')} />
  </NavWrap>;

  if (screen === 'colorTest') return <ColorBlindnessTest onBack={() => setScreen('treatmentHub')} />;
  if (screen === 'amblyopiaTrain') return <AmblyopiaTraining onBack={() => setScreen('treatmentHub')} />;
  if (screen === 'visionEx') return <VisionExercises onBack={() => setScreen('treatmentHub')} />;

  if (screen === 'analytics') return <NavWrap role={user?.role}>
    <Analytics patients={patients} onBack={goHome} onLearningLoop={() => setScreen('learningLoop')} />
  </NavWrap>;

  if (screen === 'learningLoop') return <NavWrap role={user?.role}>
    <LearningLoop patients={patients} dataset={dataset} onImport={importDataset} onBack={() => setScreen('analytics')} />
  </NavWrap>;

  if (screen === 'profile') return <NavWrap role={user?.role}>
    <Profile user={user} onLogout={logout} onBack={goHome} />
  </NavWrap>;

  return <div className="p-10 text-center">Loading…</div>;
}
