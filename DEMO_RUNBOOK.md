# DilNaz — Demo Runbook (Path A: Workflow Demonstration)

A tight script for the school visit and the OSB Eye Hospital session. Total demo time per child: ~3–4 minutes. The goal is to show the *pathway* end to end, not to make a clinical claim.

---

## Before you start (read aloud — the honest framing)

> "This is a demonstration of a screening *workflow*. The app shows an example screening result so you can see how the system works — it is **not** a medical diagnosis. Every child's actual eye assessment is done by the ophthalmologist at OSB. With your consent, we'd like to register the child, show the screening step, and demonstrate how a referral reaches the doctor."

Get verbal guardian/teacher consent before registering any child (see the consent checklist).

---

## Part 1 — At the school (screener)

1. **Open the app** on the phone (home-screen icon or the link). Choose **Continue as Screener**, sign in (any method), then complete the profile: name, **designation** (e.g. Teacher/Nurse), **institute**, **phone**. Enrolment GPS is captured automatically. Enter the **authorization code** issued by the program — for the demo, `DILNAZ-DEMO`. (This is the developer-permission, per-device gate from the design.)
2. **New screening → register the child.**
   - Tap **Scan to autofill** and photograph the school ID or birth certificate if available (or use "Run on sample document" to show the OCR step). Check the fields.
   - Confirm name, age, sex, and a mandatory ID (birth reg / NID / mobile). Tick any clinical observations the teacher reports.
   - Confirm the screening-site GPS; capture residence GPS if near home.
3. **Screening setup → Open camera.** Show the eye-target rings. Tap the distance badge → turn on **Headset mode** (16″) if the headset is present, or set a working distance.
4. **Capture** the 8-frame burst. The app shows the **demonstration result** (note the amber banner). Point out the refraction table, alignment, confidence, and the GoCheckKids cross-check line.
5. If the result is **REFER**, tap **Find an Ophthalmologist** → choose OSB → **Send referral.** Explain the residence-vs-school origin toggle.

> If you brought an iPhone with GoCheckKids: run it on the same child and read its result aloud, then point out where DilNaz records the comparison. (The two apps are independent; this is a manual cross-check.)

## Part 2 — At OSB Eye Hospital (ophthalmologist)

1. Open the app, **Continue as Ophthalmologist**, sign in with name + BM&DC number. Tap **Open BM&DC register to verify** to show the number is cross-checkable against the name on the public register, and tick the confirmation. *(For the live cross-device view, both devices must be in Supabase mode — see README step 4. In local mode, demonstrate Part 2 on the same device.)*
2. The referred child appears in the **Queue**. Open the case — show the registration data, the (demo) screening result, capture conditions, and images.
3. The ophthalmologist performs the **real examination**, then records the actual **Diagnosis** in the app, creates a **Treatment** plan (set a spectacle recall if glasses are prescribed), and schedules a **Follow-up**.
4. Open **Insights** to show the referral pathway funnel and the follow-through-by-sex gap building up as cases flow through.
5. From Insights, open **Self-learning loop**: each diagnosis the ophthalmologist confirms becomes a labelled training example (screening verdict vs. clinical ground truth), with screen↔doctor agreement and false-referral counts. To show developer dataset ingestion, tap **Import verified dataset** and choose `sample-dataset.json` (included in this package) — the imported labels are added to the loop.

## Part 3 — The close (the point of the program)

Show the **Insights** tab and say:

> "Detection is only half the problem. The number that matters in a country short of specialists is how many referred children actually *reach* the doctor — and whether girls reach them as often as boys. DilNaz measures exactly that, so the program can find and fix the gaps."

---

## What to emphasize / what to avoid

**Emphasize:** a teacher can screen a whole school with a phone; only flagged children take the specialist's scarce time; the system measures the referral pathway and equity gaps; it's cheap; it will learn from confirmed diagnoses once Path B begins.

**Avoid:** stating the app's screening number as a real diagnosis; comparing the app's accuracy to OSB's exam (that's Path B, post-clearance); promising the AI "works" today — it's an assistant being validated.

---

## Failure recovery (things that can go wrong live)

- **Camera won't open:** you're not on HTTPS. Use the deployed Vercel link, not a LAN IP. The app falls back to a demo capture screen so you can continue the workflow.
- **GPS denied:** tap retry, or proceed — referral falls back to the screening site / Dhaka centre.
- **Two devices don't share data:** you're in local mode. Either demo both roles on one device, or set up Supabase mode beforehand (README step 4).
- **OCR fails:** expected on slow networks — use "Run on sample document" to show the step.

Keep the phone charged, on Wi-Fi, with the link already open and the home-screen icon installed before you walk in.
