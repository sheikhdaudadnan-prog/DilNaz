// ============================================================================
// DilNaz — Supabase data layer
// ----------------------------------------------------------------------------
// One module shared by the mobile capture app and the ophthalmologist web app.
// It replaces the prototype's window.storage with real Supabase calls and adds
// an offline queue for the phone (camps with no signal).
//
// Setup:
//   npm install @supabase/supabase-js
//   Provide SUPABASE_URL and SUPABASE_ANON_KEY (env vars / app config).
//
// Storage adapter:
//   The offline queue persists locally. Inject an adapter so the same code
//   runs on web (localStorage) and React Native (AsyncStorage / expo-sqlite).
//   Web default is used automatically; RN apps call setStorageAdapter(...).
// ============================================================================

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true },
});

// ---------------------------------------------------------------------------
// Storage adapter (for the offline queue)
// ---------------------------------------------------------------------------
const webAdapter = {
  getItem: (k) => Promise.resolve(typeof localStorage !== 'undefined' ? localStorage.getItem(k) : null),
  setItem: (k, v) => Promise.resolve(typeof localStorage !== 'undefined' ? localStorage.setItem(k, v) : null),
};
let storageAdapter = webAdapter;
export const setStorageAdapter = (adapter) => { storageAdapter = adapter; };

// Generate a stable client-side id used for idempotent upserts.
export const clientId = (suffix) =>
  `ph_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}-${suffix}`;

// ===========================================================================
// AUTHENTICATION
// ===========================================================================

// OAuth providers (Apple / Google). Redirects to the provider, returns on callback.
export const signInWithProvider = (provider) =>
  supabase.auth.signInWithOAuth({ provider }); // provider: 'apple' | 'google'

// Phone or email OTP.
export const signInWithOtp = ({ phone, email }) =>
  supabase.auth.signInWithOtp(phone ? { phone } : { email });

export const verifyOtp = ({ phone, email, token }) =>
  supabase.auth.verifyOtp(
    phone ? { phone, token, type: 'sms' } : { email, token, type: 'email' }
  );

export const getSession = async () => {
  const { data } = await supabase.auth.getSession();
  return data.session;
};

export const signOut = () => supabase.auth.signOut();

// Create / update the app_users profile row after sign-in (the "complete profile" step).
export const completeProfile = async ({ role, name, method, facility, bmdc }) => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');
  const { data, error } = await supabase
    .from('app_users')
    .upsert({ id: user.id, role, name, method, facility: facility || null, bmdc: bmdc || null })
    .select()
    .single();
  if (error) throw error;
  return data;
};

export const getAppUser = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('app_users').select('*').eq('id', user.id).single();
  return data;
};

// ===========================================================================
// PHONE-SIDE WRITES  (create patient + screening + images + referral)
// Each accepts the bundle shape from the architecture doc and upserts on
// client_id so a re-sent (previously offline) bundle never duplicates.
// ===========================================================================

export const uploadBundle = async (bundle) => {
  // 1. Patient
  const { data: patient, error: pErr } = await supabase
    .from('patients')
    .upsert(bundle.patient, { onConflict: 'client_id' })
    .select('id, client_id')
    .single();
  if (pErr) throw pErr;

  // 2. Screening (resolve patient_client_id -> patient.id)
  const screeningRow = { ...bundle.screening, patient_id: patient.id };
  delete screeningRow.patient_client_id;
  const { data: screening, error: sErr } = await supabase
    .from('screenings')
    .upsert(screeningRow, { onConflict: 'client_id' })
    .select('id')
    .single();
  if (sErr) throw sErr;

  // 3. Images: upload files to Storage, then record paths
  if (bundle.imageFiles?.length) {
    for (const img of bundle.imageFiles) {
      const path = `${screening.id}/${img.filename}`;
      await supabase.storage
        .from('screening-images')
        .upload(path, img.blob, { contentType: 'image/jpeg', upsert: true });
      await supabase.from('images').upsert(
        { screening_id: screening.id, storage_path: `screening-images/${path}` },
        { onConflict: 'storage_path' }
      );
    }
  }

  // 4. Referral (optional)
  if (bundle.referral) {
    await supabase.from('referrals').upsert(
      { ...bundle.referral, screening_id: screening.id, patient_id: patient.id },
      { onConflict: 'client_id' }
    );
  }

  return { patientId: patient.id, screeningId: screening.id };
};

// ===========================================================================
// OFFLINE QUEUE  (phone)
// Write locally first; drain to Supabase when connectivity returns.
// ===========================================================================

const QUEUE_KEY = 'dilnaz_sync_queue_v1';

const readQueue = async () => {
  const raw = await storageAdapter.getItem(QUEUE_KEY);
  return raw ? JSON.parse(raw) : [];
};
const writeQueue = async (q) => storageAdapter.setItem(QUEUE_KEY, JSON.stringify(q));

// Queue a bundle for upload. Returns immediately so screening never blocks on signal.
export const queueBundle = async (bundle) => {
  const q = await readQueue();
  q.push({ bundle, queuedAt: Date.now() });
  await writeQueue(q);
};

// Try to upload everything queued. Call on app start and on connectivity-regained.
export const drainQueue = async () => {
  const q = await readQueue();
  const remaining = [];
  for (const item of q) {
    try {
      await uploadBundle(item.bundle);
    } catch (e) {
      remaining.push(item); // keep for the next attempt
    }
  }
  await writeQueue(remaining);
  return { uploaded: q.length - remaining.length, pending: remaining.length };
};

// Convenience: upload now if online, otherwise queue.
export const submitScreening = async (bundle) => {
  try {
    const res = await uploadBundle(bundle);
    return { ...res, queued: false };
  } catch (e) {
    await queueBundle(bundle);
    return { queued: true };
  }
};

// ===========================================================================
// WEB-SIDE READS  (ophthalmologist)
// ===========================================================================

// Pending referral queue with the patient + screening behind each one.
export const getReferralQueue = async () => {
  const { data, error } = await supabase
    .from('referrals')
    .select(`
      id, origin, origin_coords, status, created_at,
      patient:patients ( id, name, age, address, phone, concerns, residence, screening_site ),
      screening:screenings ( id, verdict, right_eye, left_eye, alignment, flags,
                             confidence, working_distance_m, headset, arm_in, ir_mode, urgent ),
      doctor:doctor_id ( name )
    `)
    .eq('status', 'pending')
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data;
};

// Full case for one patient (history of screenings, diagnoses, treatments, follow-ups).
export const getCaseDetail = async (patientId) => {
  const [{ data: patient }, { data: screenings }, { data: diagnoses },
         { data: treatments }, { data: followups }] = await Promise.all([
    supabase.from('patients').select('*').eq('id', patientId).single(),
    supabase.from('screenings').select('*').eq('patient_id', patientId).order('created_at', { ascending: false }),
    supabase.from('diagnoses').select('*').eq('patient_id', patientId).order('created_at', { ascending: false }),
    supabase.from('treatments').select('*').eq('patient_id', patientId).order('created_at', { ascending: false }),
    supabase.from('followups').select('*').eq('patient_id', patientId).order('due_date', { ascending: true }),
  ]);
  return { patient, screenings, diagnoses, treatments, followups };
};

// Short-lived signed URLs for a screening's images (bucket is private).
export const getScreeningImageUrls = async (screeningId) => {
  const { data: rows } = await supabase
    .from('images').select('storage_path').eq('screening_id', screeningId);
  if (!rows?.length) return [];
  const urls = [];
  for (const r of rows) {
    const path = r.storage_path.replace(/^screening-images\//, '');
    const { data } = await supabase.storage
      .from('screening-images').createSignedUrl(path, 300);
    if (data?.signedUrl) urls.push(data.signedUrl);
  }
  return urls;
};

// All upcoming follow-ups across patients (for the doctor's calendar).
export const getFollowups = async () => {
  const { data } = await supabase
    .from('followups')
    .select('*, patient:patients ( name )')
    .order('due_date', { ascending: true });
  return data || [];
};

// ===========================================================================
// WEB-SIDE WRITES  (ophthalmologist — downstream, online only)
// ===========================================================================

export const saveDiagnosis = async ({ referralId, patientId, primaryDx, notes }) => {
  const { data: { user } } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('diagnoses')
    .insert({ referral_id: referralId, patient_id: patientId,
              doctor_id: user.id, primary_dx: primaryDx, notes })
    .select().single();
  if (error) throw error;
  // Mark the referral resolved.
  if (referralId) {
    await supabase.from('referrals').update({ status: 'resolved' }).eq('id', referralId);
  }
  return data;
};

export const saveTreatment = async ({ diagnosisId, patientId, plan, modules }) => {
  const { data, error } = await supabase
    .from('treatments')
    .insert({ diagnosis_id: diagnosisId, patient_id: patientId, plan, modules: modules || [] })
    .select().single();
  if (error) throw error;
  return data;
};

export const scheduleFollowup = async ({ treatmentId, patientId, dueDate, note }) => {
  const { data, error } = await supabase
    .from('followups')
    .insert({ treatment_id: treatmentId, patient_id: patientId, due_date: dueDate, note })
    .select().single();
  if (error) throw error;
  return data;
};

export const acknowledgeReferral = (referralId) =>
  supabase.from('referrals').update({ status: 'acknowledged' }).eq('id', referralId);

// ===========================================================================
// REALTIME  (web app live queue updates; phone push triggers)
// ===========================================================================

// Subscribe to new referrals so the doctor's queue updates live.
export const onNewReferral = (callback) =>
  supabase
    .channel('referrals-insert')
    .on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'referrals' },
        (payload) => callback(payload.new))
    .subscribe();

// ===========================================================================
// AUTO-LEARNING EXPORT  (server-side / admin; needs service-role key)
// Pull confirmed (screening, diagnosis) pairs as training labels.
// Run this from a trusted backend, NOT a client.
// ===========================================================================
export const exportTrainingPairs = async (sinceDays = 30) => {
  const since = new Date(Date.now() - sinceDays * 86400000).toISOString();
  const { data } = await supabase
    .from('diagnoses')
    .select(`
      primary_dx, created_at,
      referral:referrals ( screening:screenings (
        id, right_eye, left_eye, alignment, flags, confidence,
        working_distance_m, headset,
        patient:patients ( age, concerns )
      ) )
    `)
    .gte('created_at', since);
  return data || [];
};
