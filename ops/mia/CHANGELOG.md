# Mia prompt changes

- 2026-12-16 v2: backup prompt-2026-12-16-before-rewrite.html; v2 file.
- 2026-12-17 v3: LANGUAGE defaults to English unless the client typed Russian or Spanish (prompt-2026-12-17-v3.html).
- Between Dec 17 and Dec 18 someone edited the live prompt directly in GHL (laser prep/aftercare, $149 package 20 to 30 min, SIDE QUESTION WHILE BOOKING in Step 2, rule 7 keeps booking going, $570 full syringe New Year promo, name/phone ask rules). No file copy of that version.
- 2026-12-18: one sentence changed in the Team paragraph.
  Old: "LANGUAGES: all our providers speak English and Russian. If asked about Spanish, say our providers speak English and Russian and that you can help them here in Spanish."
  New: "LANGUAGES: all our providers speak English, Russian and Spanish, so if asked, say yes, the whole visit can be in their language."
- 2026-12-19: new HEALTH, RESULTS AND DOWNTIME section; handoff is last resort; "Lack of information" scenario off; medical scenario is now symptoms only.
- 2026-12-20: Mia moves and cancels visits herself through the action "Look up move or cancel appointment" (POST /api/mangomint/lookup with "action"). EXISTING CLIENTS section and handoff item 6 rewritten. Built-in scenario "Reschedule, cancel, late or sick" is off; "Ready to book" became "Booking help or running late". Rollback: turn that scenario back on and restore the prompt backup from 2026-12-20 (kept outside this repo).
