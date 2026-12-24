# Mia prompt changes

- 2026-12-16 v2: backup prompt-2026-12-16-before-rewrite.html; v2 file.
- 2026-12-17 v3: LANGUAGE defaults to English unless the client typed Russian or Spanish (prompt-2026-12-17-v3.html).
- Between Dec 17 and Dec 18 someone edited the live prompt directly in GHL (laser prep/aftercare, $149 package 20 to 30 min, SIDE QUESTION WHILE BOOKING in Step 2, rule 7 keeps booking going, $570 full syringe New Year promo, name/phone ask rules). No file copy of that version.
- 2026-12-18: one sentence changed in the Team paragraph.
  Old: "LANGUAGES: all our providers speak English and Russian. If asked about Spanish, say our providers speak English and Russian and that you can help them here in Spanish."
  New: "LANGUAGES: all our providers speak English, Russian and Spanish, so if asked, say yes, the whole visit can be in their language."
- 2026-12-19: new HEALTH, RESULTS AND DOWNTIME section; handoff is last resort; "Lack of information" scenario off; medical scenario is now symptoms only.
- 2026-12-20: Mia moves and cancels visits herself through the action "Look up move or cancel appointment" (POST /api/mangomint/lookup with "action"). EXISTING CLIENTS section and handoff item 6 rewritten. Built-in scenario "Reschedule, cancel, late or sick" is off; "Ready to book" became "Booking help or running late". Rollback: turn that scenario back on and restore the prompt backup from 2026-12-20 (kept outside this repo).
- 2026-12-20 (evening): NO-EXPIRY HOLDS. Backup of the live prompt before this change is in Lev's Chrome localStorage on app.gohighlevel.com, key "mia-prompt-backup-2026-12-20-before-noexpiry".
  1. Step 5 hold example. Old: "I'm holding Wednesday, Dec 23 at 4:00 PM for your half syringe lip filler, Soraya 🤍 Kami will text you in a minute, just tap the link there to lock it in. As soon as it's done I'll send you our address ✨"
     New: "Your spot is saved, Soraya 🤍 Wednesday, Dec 23 at 4:00 PM for your half syringe lip filler. Kami will text you a short form to fill in your details whenever you have a minute, and I'll send you our address before your visit ✨" + no-urgency rule + YES-reply rule.
  2. Booking-confirmation check. Old: "If it returns false, gently remind them to tap the link in Kami's text." New: "If it returns false, tell them their spot is saved and they can fill in the short form from Kami's text whenever they have a minute, no rush and no deadline."
  3. GHL action "Book with Express Booking", What to say after. Old: "If confirmed is true: say they are all set for that day and time and our address is on its way. If only created is true: say you are holding it, Kami will text them, tap the link to lock it in; never all set, booked or cards. Otherwise: you could not lock it in, a team member will text shortly."
     New: "If confirmed is true: they are all set, address on its way. If only created is true: their spot is saved, Kami will text a short form to fill in whenever they have a minute; no deadline, no urgency, never all set, booked or cards. Otherwise: a team member will text shortly."
  Server (commit 98c4b4f): Express deadline = visit time; old holds renewed quietly; day-after nudge; 2-day YES ask with address; day-before call task for Yeva; cron 5x/day.

## 2026-12-20 (evening): tracking for the no-expiry experiment
- Plan, baseline and decision rules: ops/mia/EXPERIMENT-no-expiry.md. Checkpoint Dec 29, audit Jan 11, 2027. No other booking-flow changes until then.
- New read-only endpoint /api/express/stats?since=YYYY-MM-DD (same Bearer keys as the crons).
- New column express_pending.call_kind records the day-before outcome (call = no answer, dm_yes = replied YES).
- Morning brief now lists holds visiting in the next 48h that are still unconfirmed.
- No prompt changes.

## 2026-12-20: influencer collab form (website)
- New page kamiaesthetics.com/collab (noindex, share the link with creators). Fields: contact, platforms and followers, audience (top cities, % Miami area, gender split, ages), engagement (last 30 days), 1 to 8 screenshots (required), treatment, content, notes.
- Screenshots are shrunk in the browser and attached to the email. Each application is saved in the collab_applications table and emailed to levranger@gmail.com and yevapolshkova@gmail.com (override with COLLAB_EMAIL_TO), reply-to the creator, with a "quick read" of the numbers.
- Spam guard: hidden honeypot field, max 5 applications per IP per hour. If the email fails, the application is still saved and Lev gets an alert.

## 2026-12-20 (late): collab form simplified to screenshots only
- Per Lev: no typed numbers. Form is now name, Instagram, email, phone, 4 required screenshots (Reach, Top cities, Age range, Gender), optional notes.
- Each slot shows an original example "insights" screen (drawn in code, sample numbers, no real account) plus where to find it in Instagram.
- Email attaches reach.jpg, cities.jpg, age.jpg, gender.jpg and lists what to check.

## 2026-12-20 (night): lookup finds clients whose Mangomint last name differs
- Why: Salta gave "Galiulina", Mangomint has "Salta Galify" (her Instagram handle). Exact last-name match failed, Mia said she couldn't find her.
- Now: phone first, then last name (a typo or two allowed), else the GHL contact's first name. Phone with no name match: Mia must ask for the visit date (outcome "verify") and nothing is revealed until it matches.
- When matched by first name or date, Yeva gets a task to fix the name in Mangomint.
- Tests: tests/change-visit.test.ts (11 pass). No prompt change; the reply message tells Mia what to do on "verify".

## 2026-12-20 (night): collab requests get the form link (prompt)
- Rule 7 old: "Collaboration or influencer requests: say thank you and that our manager Yeva handles collaborations, then hand off."
- Rule 7 new: "Collaboration or influencer requests (creators, bloggers, UGC, PR): say thank you and send our creator application link https://kamiaesthetics.com/collab where they upload a few screenshots of their audience insights. Our team reviews every application and replies within a few days. Do not hand off, do not promise a collab or free treatment, and do not ask for their numbers in the chat."
- Backup: Chrome localStorage on app.gohighlevel.com, key "mia-prompt-backup-2026-12-20-before-collab". Verified after reload, 12 tokens intact.

## 2026-12-21: handoff log and daily audit
- Every Mia handoff is saved in table mia_handoffs: the last 20 messages up to Mia's handoff line, when the team first replied, and later the AI verdict (category, reason, avoidable, fix).
- Detection: GHL Human Handover only assigns the chat (no webhook), so capture scans recent IG/FB chats for Mia's fixed handoff wording (EN/RU/ES, see HANDOFF_RE in src/lib/handoffs.ts). Runs inside the 5 daily /api/cron/express runs; the first run backfills 7 days.
- Daily audit: /api/cron/handoffs?mode=audit at 02:30 UTC (9:30 PM EST). AI reviews new handoffs, stores verdicts plus a report in mia_handoff_audits, emails Lev (levranger@gmail.com) with counts, team reply time, unanswered handoffs, proposed prompt/knowledge/tool changes and knowledge gaps. Phone numbers are masked before the AI sees them. Nothing is changed automatically.

## 2026-12-21 (evening): firmer confirm wording for holds (prompt + reminders)
- Goal (Lev): clearly ask clients to confirm through Kami's text (which adds the card), still no deadline since holds don't expire.
- Prompt Step 5 hold example old: "Your spot is saved, Soraya 🤍 Wednesday, Dec 23 at 4:00 PM for your half syringe lip filler. Kami will text you a short form to fill in your details whenever you have a minute, and I'll send you our address before your visit ✨"
- New: "I'm holding Wednesday, Dec 23 at 4:00 PM for your half syringe lip filler, Soraya 🤍 To confirm it, just tap the link in the text Kami sent to your phone. It takes about a minute ✨"
- "No urgency..." sentence -> "Always ask clearly for the confirmation, but never invent urgency: the hold does not expire..." ; form question answer -> it confirms the appointment and takes about a minute.
- YES rule -> on yes/done run Check booking confirmation; if not confirmed, say the link is the last step.
- Step 6 false branch -> "holding their spot, it just needs their confirmation through the link in Kami's text".
- Booking action after-text (old) "...their spot is saved, Kami will text a short form to fill in whenever they have a minute; no deadline, no urgency, never all set, booked or cards..." -> "...you are holding it for them; ask them to confirm by tapping the link in Kami's text (about a minute). No deadline, never all set or booked, no cards..."
- Code: day-after nudge and 2-days-before DM now ask to confirm through the link (EN/RU/ES). The 2-days-before message no longer asks for YES.
- NOT done: re-sending Mangomint's link SMS from code. That call resets the Express deadline (likely to the 24h default), which would bring expiry back. Needs one supervised test first.
- Backup: Chrome localStorage on app.gohighlevel.com, key "mia-prompt-backup-2026-12-21-before-confirm-wording". Verified after reload, 12 tokens intact.

## 2026-12-21 (late): handoff audit fixes after the first email
- First email said "11 handoffs today" but it was the 7-day backfill (most from Dec 18 to 20, before the fixes). Now the header and subject split today vs earlier days, and each handoff shows its date.
- The audit AI gets an ALREADY_LIVE list (src/lib/handoffs.ts) so it stops proposing shipped fixes; handoffs before a fix's date are marked "fixed since". Add a line there whenever Mia gains a capability.

## 2026-12-21 (late): reminder language fix
- Bug: Sofía's chat was Spanish but our reminders went in English. Language came only from the client's own messages; her only reply was "Recibido".
- Now: client's words first (more short Spanish words recognized), then the language Mia used in the last 6 outbound messages. Tests in /home/claude/tests/lang.test.ts.

## 2026-12-22 — Link framed as health form + consent, not "confirm/card"
Why: the Express Booking link is also the medical intake and consent, which lets the provider check contraindications and prepare. Framing it only as "confirm" reads like "give us your card first".
- Prompt (backup key `mia-prompt-backup-2026-12-22-before-intake-wording`):
  - Hold example: "To confirm it, just tap the link in the text Kami sent to your phone. It takes about a minute ✨" → "Kami just texted you a short health form and consent, so our Nurse Practitioner can review it before your visit and have everything ready for you. Tap the link to fill it in and confirm, it takes a couple of minutes ✨" (laser: "our laser specialist").
  - Link question: now "Present the link as the health and consent form that lets us prepare for their visit, never as a payment step..." (was "it confirms their appointment and saves their details for the visit, and takes about a minute.")
  - Step 6 false branch: "it just needs their confirmation through the link in Kami's text, which takes about a minute." → "the last step is the short health form and consent in Kami's text, which confirms it and takes a couple of minutes."
- Book action after-text: "ask them to confirm by tapping the link in Kami's text (about a minute)" → "ask them to fill in the short health form and consent in Kami's text, which confirms it".
- Code: nudgeText / confirmAskText (EN/ES/RU) reworded the same way. Still no deadline and no card mention.
- Experiment note: third wording period starts Dec 22 ~1 PM ET; compare confirm rate separately.

## 2026-12-22 (follow-up) — Say plainly it's the appointment confirmation
Lev: don't hide that the link confirms the appointment; the health form is part of it.
- Prompt (backup `mia-prompt-backup-2026-12-22-before-confirm-plus-intake`): hold example now "Kami just texted you a link to confirm your appointment. It also includes a short health form and consent, so our Nurse Practitioner can review it...". Link rule: "Always say plainly that the link confirms their appointment... never hide what the link does... If they ask about a card, answer honestly as in CARD QUESTIONS." Step 6: "the last step is confirming it through the link in Kami's text, which also has a short health form and consent".
- Book action after-text: "ask them to confirm their appointment through the link in Kami's text (it also has a short health form and consent)".
- Reminder DMs (EN/ES/RU): confirm first, health form second.

## 2026-12-22 — Reminders now go out by text too (Mangomint link re-send)
Mangomint support (AI agent, in-app chat): no built-in automatic re-send of the Express Booking link, but "Resend Text To Complete" can be used as often as needed (no documented limit); it restarts the time limit.
- On the day-after nudge and the ~2-days-before ask, the server first re-reads the hold in Mangomint:
  - already confirmed → marks it confirmed, sends nothing;
  - cancelled → sends nothing;
  - still pending → calls resend-finalize-notifications (same number (213) 606-6507, same link), then sends the IG/FB DM.
- If Mangomint can't be read, the DM still goes but no text.
- New columns sms_resends, last_sms_at; /api/express/stats shows smsResends per hold.
- Max 2 texts per hold from this (plus the original). Uses Mangomint's internal app API, so it could stop working if they change it; failures are logged and DMs still go.

## 2026-12-22 ~2:40 PM — Auto follow-up timing (GHL "Contact Stopped Replying")
Muse (Dec 1–22, IG): 254 silences, FU1 sent on 112, 21 replies, 5 booked/held; FU2 at 3 days never delivered (outside IG 24h window).
- Was: FU1 20 hours, FU2 3 days. Now: FU1 5 hours, FU2 15 hours (both inside 24h even if GHL counts FU2 from FU1).
- Follow-up active hours (8 AM–9 PM, every day) now use Business timezone instead of Contact timezone (IG contacts have no timezone).
- Dynamic Channel Switching (fallback to SMS after 24h) is on but GHL has no phone number configured, so it can't send. Rollback: set 20 h / 3 days and Contact timezone.
- Check: ~Dec 29, compare FU reply and booking rate vs this baseline (FU1 reply 18.8%, booked 4.5%).

## 2026-12-22 ~4 PM — No-show audit fixes (Lev approved items 2, 3, 5, 6)
Audit: May–Dec 21, 2,161 bookings; no-shows 8.9% (benchmark ~4–5%), cancels inside 24h 9.9%, bookings made 14+ days ahead lose 34%.
Mangomint settings (changed in the app):
- Appointment Booked, 2 days before: added "Email to client to request confirmation" and "Text message reminder to client" (with form requests). Only one text confirmation request is allowed; it stays at 1 day before.
- Late Cancellations: staff cancellations default to Late Cancellation within 24 hours (was 1 hour).
- Express Booking default time limit: 30 days (was 24 hours), so Yeva's Express bookings don't auto-cancel before the visit.
- Waitlist Entries > New opening: internal email to Yevapolshkova@gmail.com.
Code (needs deploy):
- Express confirm ask moved from 18–54 h before to 54–78 h before (no overlap with Mangomint's 2-day text).
- callList.ts: visits still Unconfirmed the day before (not Mia holds) → one "Call to confirm" task for Yeva (GHL task by phone, else email). Within 21 h, or all of tomorrow from the 4:35 PM run. Table unconfirmed_calls.
- slotEvents.ts (webhook): cancel 30 min–24 h before → email Yeva "Slot opened"; no-show → task "Charge $50 no-show fee". Table slot_events.
- Mia cancels inside 24 h → LateCancellation, Yeva gets "Charge $50 late cancel fee". Lev: fee is $50 (no-show and late cancel); Mia never mentions the fee, she just offers to reschedule first.

## 2026-12-23 — Meta Conversions API (Instagram DM ads), built but OFF
- Kami dataset 958339362247309 (kamiaesthetics.com): "Health & wellness - other", Core setup only (strips custom params/URL parts; standard events not blocked). Category review requested Dec 23.
- New src/lib/meta/capi.ts: queues "LeadSubmitted" (Mangomint appointment created/confirmed) and "Purchase" (sale completed, with amount) by client phone → GHL contact → attributionSource.igSid. Payload = ig_account_id + ig_sid + time (+ amount for Purchase). No treatment/service/staff/form data, by construction (tested).
- Table meta_events (also stores ad_id for the ad-to-booking report). Flushed from the Mangomint webhook and the express cron. Events older than ~7 days marked expired.
- Sends only when META_CAPI_ENABLED=true AND META_CAPI_TOKEN, META_DATASET_ID, META_IG_ACCOUNT_ID are set (Lev adds in Vercel). Optional META_CAPI_TEST_CODE for Events Manager test mode.
- /api/express/stats now includes metaCapi counts.
- Rollback: unset META_CAPI_ENABLED.

## 2026-12-24 — Visit lengths (Lev)
- Server (src/lib/mangomint/visitLength.ts): Botox(42) 45, Filler(46) 60, Laser hair removal(53) 45, Must Have(57/58) 30 are FIXED (override Mia's durationMins); IPL(47–51) at least 45. Was: Botox 30, Filler 45, Must Have 60 (mismatched with Mangomint).
- Mangomint service durations changed to match (availability is computed from them): Botox 1 hr → 45 min, Filler 50 min → 1 hr. Laser 45 / Must Have Offer 30 / IPL Face 45 already matched.

## 2026-12-24 — Collab link not sent (fix)
Cause: Stop Bot scenario "Not a client (pitch, scam, spam)" covers "sponsorships"/pitching, so creator collab requests stopped the bot before rule 7 could send the link.
- Stop Bot trigger condition: appended "Never for creators, bloggers, influencers or UGC asking to collaborate: they get the collab link (rule 7), not a stop."
- Prompt rule 8: appended "A creator, blogger, influencer or UGC asking to collaborate is NOT a pitch: always reply with rule 7 and the collab link." Backup key mia-prompt-backup-2026-12-24-before-collab-fix.
