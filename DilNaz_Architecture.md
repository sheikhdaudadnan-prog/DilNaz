# DilNaz — Backend Architecture & Build Guide

A developer handoff for the shared backend that connects the DilNaz mobile capture app to the web app for ophthalmologists. This document covers the database schema (PostgreSQL / Supabase), the upload payload from the phone, storage, authentication, row-level security, offline sync, and step-by-step setup.

> Status note: the screening AI in the current mobile app is a simulation keyed off clinical observations, not a trained model. This backend is designed so the real model can be dropped in later **without any schema change** — the model simply becomes the thing that writes the `screenings` measurement columns instead of the placeholder generator.

---

## 1. Architecture in one paragraph

There are three parts: the **phone** (capture client), a **shared backend** (Supabase: PostgreSQL + Auth + Storage + Realtime), and the **web app** (clinician and admin). The phone and web app never talk to each other — they both talk to the backend. The phone owns record *creation* and offline buffering (patients, screenings, images). The web app only ever *appends* downstream records (diagnoses, treatments, follow-ups) while online, and reads the referral queue. This asymmetry is what keeps the two clients from conflicting and confines the hard offline-sync problem to one direction of one client.

```
Phone (capture)  ──upload──▶  Backend (Supabase)  ◀──read / write──  Web app (clinician)
                  ◀─notify──   Postgres + Storage   ──notify──▶
                               confirmed diagnoses ──▶ retraining export
```

---

## 2. Technology choice

Recommended: **Supabase**.

It collapses four services you would otherwise wire together — PostgreSQL database, authentication (email, phone OTP, Google, Apple), file storage, and realtime subscriptions — into one managed product with a generous free tier. It uses standard PostgreSQL, so there is no proprietary query language to learn and you can migrate off it later if needed. Row-Level Security (RLS) is enforced in the database itself, which matters for children's medical records.

Firebase is a reasonable alternative (especially for push notifications), but its NoSQL model fits this relational, audit-trail-heavy data less naturally. The schema below assumes Supabase/PostgreSQL.

---

## 3. Database schema (PostgreSQL)

Run this in the Supabase SQL editor. It creates eight tables, the foreign-key chain that preserves case provenance, indexes, and an updated-at trigger.

```sql
-- Supabase has pgcrypto enabled; this is safe to re-run.
create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- USERS
-- Supabase manages credentials in auth.users. We mirror app-specific fields
-- in public.app_users, keyed by the same id.
-- ---------------------------------------------------------------------------
create table public.app_users (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        text not null check (role in ('operator','doctor')),
  name        text not null,
  method      text check (method in ('apple','google','phone','email')),
  facility    text,                 -- operators: clinic / camp
  bmdc        text,                 -- doctors: BM&DC registration no.
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- PATIENTS  (created by the phone)
-- client_id is the phone-generated UUID; it makes offline upserts idempotent.
-- ---------------------------------------------------------------------------
create table public.patients (
  id              uuid primary key default gen_random_uuid(),
  client_id       text unique,                     -- phone-side id for dedupe
  created_by      uuid references public.app_users(id),
  name            text not null,
  mother_name     text,
  father_name     text,
  age             int check (age >= 0 and age <= 25),
  address         text,
  nid             text,                            -- birth reg / NID
  phone           text,
  concerns        jsonb not null default '[]'::jsonb,   -- ['distance','squint',...]
  screening_site  jsonb,                           -- {lat,lng,acc,type,name}
  residence       jsonb,                           -- {lat,lng,acc} | null
  created_at      timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- SCREENINGS  (created by the phone; one or more per patient)
-- The eye measurement columns are written by the AI (today: simulation).
-- ---------------------------------------------------------------------------
create table public.screenings (
  id                  uuid primary key default gen_random_uuid(),
  client_id           text unique,
  patient_id          uuid not null references public.patients(id) on delete cascade,
  operator_id         uuid references public.app_users(id),
  verdict             text not null check (verdict in ('PASS','REFER')),
  right_eye           jsonb,        -- {sphere,cylinder,axis,pupil}
  left_eye            jsonb,        -- {sphere,cylinder,axis,pupil}
  alignment           numeric(5,1), -- degrees
  flags               jsonb not null default '[]'::jsonb,
  confidence          numeric(4,3), -- 0.000–1.000
  cross_check         text check (cross_check in ('agree','disagree')),
  working_distance_m  numeric(4,3),
  headset             boolean not null default false,
  arm_in              numeric(4,1),
  ir_mode             boolean not null default false,
  urgent              boolean not null default false,
  synced              boolean not null default true,  -- set by phone on confirm
  created_at          timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- REFERRALS  (created by the phone when the operator sends one)
-- ---------------------------------------------------------------------------
create table public.referrals (
  id            uuid primary key default gen_random_uuid(),
  client_id     text unique,
  screening_id  uuid not null references public.screenings(id) on delete cascade,
  patient_id    uuid not null references public.patients(id) on delete cascade,
  doctor_id     uuid references public.app_users(id),
  origin        text check (origin in ('residence','site')),
  origin_coords jsonb,                              -- {lat,lng}
  status        text not null default 'pending'
                  check (status in ('pending','acknowledged','resolved','closed')),
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- DIAGNOSES  (created by the web app / doctor)
-- ---------------------------------------------------------------------------
create table public.diagnoses (
  id            uuid primary key default gen_random_uuid(),
  referral_id   uuid references public.referrals(id) on delete set null,
  patient_id    uuid not null references public.patients(id) on delete cascade,
  doctor_id     uuid references public.app_users(id),
  primary_dx    text not null,
  notes         text,
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- TREATMENTS  (created by the web app / doctor)
-- ---------------------------------------------------------------------------
create table public.treatments (
  id            uuid primary key default gen_random_uuid(),
  diagnosis_id  uuid not null references public.diagnoses(id) on delete cascade,
  patient_id    uuid not null references public.patients(id) on delete cascade,
  plan          text not null,
  modules       jsonb not null default '[]'::jsonb,  -- ['Amblyopia training',...]
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- FOLLOWUPS  (created by the web app / doctor)
-- ---------------------------------------------------------------------------
create table public.followups (
  id            uuid primary key default gen_random_uuid(),
  treatment_id  uuid not null references public.treatments(id) on delete cascade,
  patient_id    uuid not null references public.patients(id) on delete cascade,
  due_date      date not null,
  note          text,
  status        text not null default 'scheduled'
                  check (status in ('scheduled','done','missed')),
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- IMAGES  (metadata only; the file lives in Storage)
-- ---------------------------------------------------------------------------
create table public.images (
  id            uuid primary key default gen_random_uuid(),
  screening_id  uuid not null references public.screenings(id) on delete cascade,
  storage_path  text not null,        -- e.g. screening-images/<screening_id>/frame-3.jpg
  created_at    timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Indexes for the common read paths
-- ---------------------------------------------------------------------------
create index on public.patients   (created_by);
create index on public.screenings (patient_id);
create index on public.screenings (operator_id);
create index on public.referrals  (status);
create index on public.referrals  (doctor_id);
create index on public.diagnoses  (patient_id);
create index on public.treatments (patient_id);
create index on public.followups  (due_date);
create index on public.images     (screening_id);
```

The chain `screenings → referrals → diagnoses → treatments → followups` means every case carries its full provenance: which operator screened, which doctor concluded, and what the original AI verdict was versus the human diagnosis. That same chain is exactly what the auto-learning export consumes (§8).

---

## 4. The upload payload from the phone

When a screening completes, the phone sends one bundle. Records carry a phone-generated `client_id` so retries (after offline buffering) are idempotent. Insert in order — patient, screening, images, then referral if the operator sent one — because of the foreign keys.

```json
{
  "patient": {
    "client_id": "ph_8f3a1c92-patient",
    "name": "Zoya Rahman",
    "mother_name": "Nasrin Akhter",
    "father_name": "Imran Rahman",
    "age": 8,
    "address": "House 12, Road 5, Mirpur, Dhaka",
    "nid": "20188534102938451",
    "phone": "01712345678",
    "concerns": ["distance", "family"],
    "screening_site": {
      "lat": 23.8067, "lng": 90.3687, "acc": 12,
      "type": "school", "name": "Mirpur Govt Primary School"
    },
    "residence": { "lat": 23.8103, "lng": 90.4125, "acc": 18 }
  },
  "screening": {
    "client_id": "ph_8f3a1c92-screening",
    "patient_client_id": "ph_8f3a1c92-patient",
    "verdict": "REFER",
    "right_eye": { "sphere": -3.50, "cylinder": -0.75, "axis": 90, "pupil": 4.8 },
    "left_eye":  { "sphere": -3.25, "cylinder": -0.50, "axis": 85, "pupil": 4.9 },
    "alignment": 1.2,
    "flags": ["Myopia", "Family history of refractive error"],
    "confidence": 0.91,
    "cross_check": "agree",
    "working_distance_m": 0.427,
    "headset": true,
    "arm_in": 16,
    "ir_mode": true,
    "urgent": false
  },
  "images": [
    { "client_id": "ph_8f3a1c92-img-1", "filename": "frame-3.jpg" },
    { "client_id": "ph_8f3a1c92-img-2", "filename": "frame-6.jpg" }
  ],
  "referral": {
    "client_id": "ph_8f3a1c92-referral",
    "origin": "residence",
    "origin_coords": { "lat": 23.8103, "lng": 90.4125 }
  }
}
```

Server-side, resolve `patient_client_id` to the inserted patient's `id` before inserting the screening. With `supabase-js`, use `upsert` with `onConflict: 'client_id'` so a re-sent bundle updates rather than duplicates:

```js
const { data: patient } = await supabase
  .from('patients')
  .upsert(payload.patient, { onConflict: 'client_id' })
  .select('id, client_id')
  .single();

await supabase.from('screenings').upsert(
  { ...payload.screening, patient_id: patient.id },
  { onConflict: 'client_id' }
);
```

Image *files* are uploaded separately to Storage (§5); only the resulting `storage_path` goes into the `images` table.

---

## 5. Storage (screening images)

Create one **private** bucket named `screening-images`. Path convention:

```
screening-images/<screening_id>/<filename>.jpg
```

Upload from the phone, then record the path:

```js
const path = `${screeningId}/frame-3.jpg`;
await supabase.storage.from('screening-images').upload(path, fileBlob, {
  contentType: 'image/jpeg', upsert: true
});
await supabase.from('images').insert({
  screening_id: screeningId,
  storage_path: `screening-images/${path}`
});
```

The web app fetches images for review with a short-lived signed URL (never make the bucket public — these are children's clinical photos):

```js
const { data } = await supabase.storage
  .from('screening-images')
  .createSignedUrl(`${screeningId}/frame-3.jpg`, 300); // 5 minutes
```

---

## 6. Authentication

The four sign-in buttons in the app map directly to Supabase Auth providers.

| App button | Supabase provider | Extra setup |
|---|---|---|
| Email | Email (magic link or OTP) | none |
| Phone number | Phone (SMS OTP) | an SMS provider (e.g. Twilio) configured in Supabase |
| Continue with Google | Google OAuth | Google Cloud OAuth client ID + secret |
| Sign in with Apple | Apple OAuth | Apple Developer account + Services ID + key |

After the provider returns a session, create or update the matching `app_users` row (this is the "complete profile" step in the app):

```js
const { data: { user } } = await supabase.auth.getUser();
await supabase.from('app_users').upsert({
  id: user.id,
  role: chosenRole,          // 'operator' | 'doctor'
  name: enteredName,
  method: 'google',
  facility: facilityOrNull,
  bmdc: bmdcOrNull
});
```

The `user.id` here is the stored user ID the app already shows on the profile screen — it now comes from Supabase instead of being minted locally.

---

## 7. Row-Level Security (RLS)

Enable RLS on every table, then add policies. The principle: operators create patients/screenings/referrals and read their own; doctors read referrals plus the patients/screenings behind them, and write diagnoses/treatments/followups. Below is a starting policy set — review with your security requirements before production.

```sql
alter table public.app_users  enable row level security;
alter table public.patients   enable row level security;
alter table public.screenings enable row level security;
alter table public.referrals  enable row level security;
alter table public.diagnoses  enable row level security;
alter table public.treatments enable row level security;
alter table public.followups  enable row level security;
alter table public.images     enable row level security;

-- Helper: is the current user a doctor?
create or replace function public.is_doctor() returns boolean
language sql stable as $$
  select exists (
    select 1 from public.app_users
    where id = auth.uid() and role = 'doctor'
  );
$$;

-- app_users: a user can see and edit only their own row.
create policy "own profile read"  on public.app_users
  for select using (id = auth.uid());
create policy "own profile write" on public.app_users
  for insert with check (id = auth.uid());
create policy "own profile update" on public.app_users
  for update using (id = auth.uid());

-- patients: operator who created it, or any doctor, may read.
create policy "patients read" on public.patients
  for select using (created_by = auth.uid() or public.is_doctor());
create policy "patients insert" on public.patients
  for insert with check (created_by = auth.uid());

-- screenings: same visibility as patients.
create policy "screenings read" on public.screenings
  for select using (operator_id = auth.uid() or public.is_doctor());
create policy "screenings insert" on public.screenings
  for insert with check (operator_id = auth.uid());

-- referrals: creating operator or any doctor may read; doctors may update status.
create policy "referrals read" on public.referrals
  for select using (public.is_doctor()
    or exists (select 1 from public.screenings s
               where s.id = referrals.screening_id and s.operator_id = auth.uid()));
create policy "referrals insert" on public.referrals
  for insert with check (true);            -- created by the screening operator
create policy "referrals update" on public.referrals
  for update using (public.is_doctor());

-- diagnoses / treatments / followups: doctors write; doctors + the originating
-- operator read.
create policy "dx doctor write" on public.diagnoses
  for insert with check (public.is_doctor());
create policy "dx read" on public.diagnoses
  for select using (true);

create policy "tx doctor write" on public.treatments
  for insert with check (public.is_doctor());
create policy "tx read" on public.treatments
  for select using (true);

create policy "fu doctor write" on public.followups
  for insert with check (public.is_doctor());
create policy "fu doctor update" on public.followups
  for update using (public.is_doctor());
create policy "fu read" on public.followups
  for select using (true);

-- images: visibility follows the screening.
create policy "images read" on public.images
  for select using (public.is_doctor()
    or exists (select 1 from public.screenings s
               where s.id = images.screening_id and s.operator_id = auth.uid()));
create policy "images insert" on public.images
  for insert with check (true);
```

The `select using (true)` policies on diagnoses/treatments/followups are permissive starting points — tighten them (e.g. to the originating operator plus the diagnosing doctor) once the access model is finalized.

---

## 8. Offline sync (phone)

Community camps often have no signal, so capture **and** the first-pass analysis stay on the phone; upload happens opportunistically. Approach:

1. Write every new record to a local store (SQLite via WatermelonDB / expo-sqlite, or a simple AsyncStorage queue) with `synced = false` and a generated `client_id`.
2. A background task drains the queue whenever connectivity returns, calling the `upsert(..., { onConflict: 'client_id' })` inserts in FK order (patient → screening → images → referral).
3. On success, flip the local record's `synced` to `true`.

Because the phone is the only creator of these records and the web app never edits them, there are no merge conflicts to resolve — last-write-wins on `client_id` is sufficient. The web app's downstream writes only happen while online, so they need no offline layer.

---

## 9. What the web app reads and writes

Reads: the referral queue (`referrals` joined to `patients` and `screenings`, filtered to `status = 'pending'`), the full case on open (including image signed URLs), and patient history. Because each referral carries `origin` and `origin_coords`, the queue can be sorted by distance to the doctor or to the family.

Writes (each appends one row, downstream only): a `diagnoses` row (then flip the referral `status` to `resolved`), a `treatments` row linked to that diagnosis, and `followups` rows. None of these touch the patient or screening records the phone created.

---

## 10. Auto-learning export

Every place a confirmed `diagnoses.primary_dx` sits beside its originating `screenings` record (and the image files) is a labeled training example: input = images + measurements + concerns; label = the doctor's confirmed diagnosis. A periodic export query feeds model retraining:

```sql
select s.id as screening_id,
       s.right_eye, s.left_eye, s.alignment, s.flags, s.confidence,
       s.working_distance_m, s.headset,
       p.age, p.concerns,
       d.primary_dx as label
from public.screenings s
join public.patients   p on p.id = s.patient_id
join public.referrals  r on r.screening_id = s.id
join public.diagnoses  d on d.referral_id = r.id
where d.created_at > now() - interval '30 days';
```

Pair each row with its images from Storage to assemble the training set. Crucially, swapping the simulation for a real model changes only *who writes* `right_eye`/`left_eye`/`confidence` — the schema and this export are unchanged.

---

## 11. Supabase setup — step by step

1. Create a project at supabase.com; note the **Project URL** and **anon public key** (Settings → API). Keep the **service-role key** server-side only.
2. Open the **SQL editor** and run the schema (§3), then the RLS block (§7).
3. **Storage** → create a private bucket `screening-images`.
4. **Authentication → Providers**: enable Email and Phone; add Google and Apple OAuth credentials when ready (these need accounts at Google Cloud and Apple Developer respectively). Configure an SMS provider for phone OTP.
5. Install the client in both apps: `npm install @supabase/supabase-js`, then initialize with the Project URL + anon key.
6. Replace the current `window.storage` calls in the mobile app with Supabase queries (online) backed by the local queue (offline, §8).
7. Build the web app as a separate React project pointed at the same Supabase project, using the reads/writes in §9.

---

## 12. Security & compliance notes

These are children's medical records, so treat the data accordingly. Keep the storage bucket private and serve images only via short-lived signed URLs. Enforce RLS on every table (never expose the service-role key to a client). Collect and record guardian consent at registration. Consider data-residency and protection obligations under Bangladeshi law and any institutional rules of the schools or hospitals you partner with, and consult someone qualified on local requirements before going live — this document is an engineering guide, not legal advice.

---

## 13. Build order (suggested)

1. Stand up Supabase: schema, RLS, storage, email auth. (Backend exists.)
2. Point the mobile app at it for online create/read; verify the screener → referral → doctor loop works across two devices. (This alone fixes the earlier data-loss and cross-device problems.)
3. Add the offline queue. (Camps work without signal.)
4. Build the web app for diagnosis/treatment/follow-up.
5. Add Google/Apple/phone auth and push notifications.
6. Begin collecting labeled data; train and swap in the real screening model — no schema change required.

The split you proposed is the right container. It makes the *plumbing* straightforward; the diagnostic model remains the hard, separate piece of work, and this architecture lets you build everything else now and drop the model in later.
