# DilNaz — Deployment & Demo Setup

A web app (Android + iOS, runs in any modern mobile browser) for AI-assisted pediatric vision screening and referral. This package gets you to a live **Path A workflow demo** quickly. Path B (real screening accuracy, validated against the ophthalmologist) comes after ethical clearance and a trained model.

> **Read this first.** The screening result in this build is a *demonstration* output, not a real diagnosis. The app shows a clear banner saying so. For the demo, the OSB ophthalmologist's examination is the source of truth. Do not present the app's screening number as a clinical reading.

---

## What runs out of the box

The app runs in **LOCAL mode** with zero backend setup — all data stays on the one device, works offline. That is enough to demonstrate the whole workflow on a single phone or laptop. To share data live between the screener's phone and the ophthalmologist's screen, switch to **SUPABASE mode** (step 4).

---

## 1. Prerequisites

- Node.js 18 or newer (`node -v` to check). Install from nodejs.org.
- A computer to run the dev server, and a phone on the **same Wi-Fi** to test the camera.

## 2. Install

```bash
npm install
```

## 3. Run the demo (LOCAL mode — no account needed)

```bash
npm run dev
```

> **Screener authorization:** the screener sign-in now asks for a developer-issued authorization code (tied to the operator ID + device, per the deployment design). For the demo, enter `DILNAZ-DEMO`. Ophthalmologists enter their BM&DC number and can open the public register to cross-check it.

The terminal prints two URLs, e.g.:

```
  Local:   http://localhost:5173/
  Network: http://192.168.0.12:5173/   <-- open THIS on your phone
```

On your phone's browser (Chrome on Android, Safari on iOS), open the **Network** URL. The camera and GPS need a secure context: `localhost` works on the same machine, but a phone on the LAN may need HTTPS. The simplest reliable path for the phone is to deploy (step 5) and open the public HTTPS link, or use a tunnel (e.g. `npx localtunnel --port 5173`).

To add to the home screen (so it opens full-screen like an app): on iOS Safari use Share → Add to Home Screen; on Android Chrome use the menu → Add to Home Screen.

## 4. (Optional) SUPABASE mode — share data across devices

This is what lets the screener's phone and the ophthalmologist's screen see the same patients live.

1. Create a free project at supabase.com. Copy the **Project URL** and the **anon public key** (Settings → API).
2. In the Supabase **SQL editor**, run:
   ```sql
   create table app_kv (
     key text primary key,
     value text,
     updated_at timestamptz default now()
   );
   alter table app_kv enable row level security;
   create policy "kv all" on app_kv for all using (true) with check (true);
   ```
   (The permissive policy is fine for the pilot. Tighten it before storing real patient data — see the architecture document.)
3. Copy `.env.example` to `.env` and fill in:
   ```
   VITE_SUPABASE_URL=https://YOURPROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...your-anon-key...
   ```
4. Restart `npm run dev` (or redeploy). The app now uses the shared backend automatically — no code change.

> Note: this `app_kv` shared-storage approach is the fast pilot path. The full relational schema (separate patients / screenings / referrals tables, image storage, auth) is in `DilNaz_Architecture.md` and is the right structure for Path B and production.

## 5. Deploy to a public HTTPS link (recommended for the real demo)

HTTPS is required for the camera and GPS to work on phones. Easiest route:

1. Push this folder to a GitHub repository.
2. Go to vercel.com, import the repo. Framework preset: **Vite**. Build command `npm run build`, output dir `dist`.
3. If using Supabase mode, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as Environment Variables in the Vercel project settings.
4. Deploy. You get a link like `https://dilnaz.vercel.app` — share it by SMS/QR to the screener and to OSB.

(Netlify works identically: build `npm run build`, publish `dist`.)

---

## What is real vs simulated in this build

| Capability | Status in this build |
|---|---|
| Operator sign-in + **developer authorization** (per ID & device) | Real gate; demo code `DILNAZ-DEMO` published so the demo isn't blocked |
| Operator profile (name, designation, institute, phone, auto-GPS) | Real |
| Registration, OCR autofill | Real (OCR needs the deployed HTTPS build) |
| Mandatory fields (name, mother's name, age, one identifier) | Enforced |
| GPS for site & residence | Real |
| Camera capture, headset distance | Real capture; **screening read is simulated** |
| Screening result / refraction numbers | **Simulated — labelled as a demo result** |
| GoCheckKids cross-check | Recorded comparison; not one-button-linked |
| Referral, diagnosis, treatment, follow-up | Real workflow + storage |
| Analytics (referral rate, gaps) | Real, computed from entered data |
| **Self-learning loop** (confirmed diagnoses → labels) | Real label assembly + agreement metrics; model not yet trained |
| **Verified dataset import** (developer) | Real JSON import into the loop (see `sample-dataset.json`) |

The single thing that turns this from Path A into Path B is a **trained screening model**, which requires real labelled data (collected through this pilot) plus ML work and clinical validation.

---

## Files

- `src/App.jsx` — the full app
- `src/storage.js` — local/Supabase storage shim
- `DEMO_RUNBOOK.md` — step-by-step demo script + disclosure to read aloud
- `CONSENT_AND_DEVICE_CHECKLIST.md` — what to prepare for the school and OSB
- `DilNaz_Architecture.md` — full backend schema for Path B / production
- `sample-dataset.json` — example verified labelled records for the Self-learning loop import

## Support

Built as a prototype; not for clinical use until validated and ethically approved.
