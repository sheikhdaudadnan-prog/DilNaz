# DilNaz — Consent & Device Checklist (Demo Day)

A short, practical list to prepare before the school visit and the OSB session. This is a workflow demonstration, not research data collection; even so, treat children's information carefully.

---

## Consent and permissions

- [ ] **School authorization** — written permission from the head teacher / school authority to run the demonstration on the premises.
- [ ] **Guardian/teacher consent** — verbal consent (or a simple signed slip) before registering each child, stating that this is a screening *demonstration*, the result is illustrative, and the real assessment is by the ophthalmologist.
- [ ] **OSB Eye Hospital agreement** — confirmation that an ophthalmologist will receive referrals and perform the actual examination during the session.
- [ ] **Data note** — explain that the child's name and basic details are entered into the app; for the demo, prefer local mode (data stays on the device) unless cross-device sharing is needed.
- [ ] **Photography** — consent to capture eye images; explain images are used to show the screening step and are held privately.
- [ ] **Ethics** — full ethical clearance is being pursued for Path B (real accuracy study). For Path A, keep it a non-diagnostic workflow demonstration and avoid collecting data for research conclusions.

## Devices and connectivity

- [ ] A charged smartphone for the **screener** (Android or iPhone), with the DilNaz link open / icon installed.
- [ ] A second device (phone, tablet, or laptop) for the **ophthalmologist** at OSB.
- [ ] (Optional) An iPhone with **GoCheckKids** installed and licensed, for the manual cross-check.
- [ ] The **headset** (16″ arm) if demonstrating headset mode; otherwise the handheld distance control.
- [ ] **HTTPS link** ready — the deployed Vercel/Netlify URL (camera needs HTTPS). Test it on the actual phone the day before.
- [ ] **Wi-Fi or mobile data** at both sites; if cross-device live sharing is planned, confirm **Supabase mode** is configured and working beforehand.
- [ ] Power bank, in case.

## Environment for screening

- [ ] A spot where the room can be **dimmed** (curtains/corner) — the red reflex needs a dilated pupil.
- [ ] A way to get the child to **look at the camera** (small toy, sound, or the app's attention cues).
- [ ] A quiet queue area so children aren't rushed.

## Dry run (do this the day before)

- [ ] Open the deployed link on the actual demo phone; confirm the **camera opens** and **GPS works**.
- [ ] Register a test child end to end: register → capture → result (confirm the **demo banner** shows) → refer → diagnose → check **Insights** updates.
- [ ] If using two devices in Supabase mode, confirm a referral sent on device 1 **appears** on device 2.
- [ ] Have the **disclosure sentence** from the runbook ready to read aloud.

## Roles on the day

- [ ] **Screener** (teacher / nurse / assistant) — registers and screens.
- [ ] **Ophthalmologist** (OSB) — performs the real exam, records diagnosis/treatment.
- [ ] **Facilitator** (you) — reads the disclosure, explains the workflow and the analytics, handles questions.

---

Keep the framing consistent throughout: DilNaz **screens and routes**; the ophthalmologist **diagnoses and treats**. That honesty is what makes the demo credible to both the school and the hospital.
