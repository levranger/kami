# Experiment: Express Booking holds that never expire

Started Sun Dec 20, 2026 (commit 98c4b4f, live prompt edited the same day).
Checkpoint: Tue Dec 29, 2026. Full audit: Mon Jan 11, 2027.
Rule while it runs: no other changes to the booking flow, so the result can be read cleanly.

## What changed

Before: a Mia booking was an Express Booking hold that expired after 24 hours if the client did not fill in Kami's form (details plus card). Mia's wording implied a deadline. Expired holds got one re-hold and a rebook DM.

Now:
1. The hold lasts until the visit (Mangomint deadline = visit time, 1 hour to 30 days).
2. Mia says the spot is saved, no rush, no deadline. Cards are never mentioned.
3. About a day after booking (visit more than 1.5 days away): one soft DM to fill in the form.
4. 18 to 54 hours before the visit: "Can you reply YES to confirm?" plus the address.
5. Morning before the visit, still unconfirmed: task for Yeva, either "Call to confirm" (no answer) or "Confirmed by DM, no card yet" (replied YES).
6. Runs 5 times a day (8:35 AM, 10:35 AM, 1:35 PM, 4:35 PM, 7:35 PM ET). DMs only 9 AM to 9 PM.

## Change during the experiment

Dec 21, 9:45 PM: wording made firmer (clear ask to confirm through Kami's link, still no deadline). Compare holds created before and after this point separately.

## Why

Since Dec 1: 34 holds, 22 confirmed, 5 expired, none of the expired clients rebooked. Every expiration was booked 3+ days out. Under 3 days lead time: 12 of 12 confirmed. 3+ days: 11 of 16. 16 of 22 confirmations came within about an hour. The hypothesis: the 24 hour deadline was killing far-out bookings without adding commitment, and the urgency wording hurt more than it helped.

## Baseline (before Dec 20)

| Metric | Baseline |
|---|---|
| Holds confirmed (form filled) | 22 of 34 (65%), 5 expired, 5 pending |
| Confirmed, under 3 days lead | 12 of 12 (100%) |
| Confirmed, 3+ days lead | 11 of 16 (69%) |
| Confirmed within about 1 hour | 16 of 22 confirmations |
| No-show rate | about 10% (medspa benchmark about 4%) |
| New-client appointments | Dec 1 to 18: 57 (Nov full month: 68) |
| Injector schedule filled | about 90% in December |

Caveat: small numbers. 5 expirations is not much evidence; the near vs far split is borderline significant.

## What we measure

Pulled from `/api/express/stats?since=2026-12-20` (Bearer CRON_SECRET or MORNING_BRIEF_KEY), plus Mangomint for show-ups.

1. Share of holds that end up confirmed (form filled) by the visit. Split by lead time under 3 days and 3+ days.
2. Share confirmed within 1 hour (tells us if the softer wording lost the instant confirmers).
3. Show-up rate of Mia holds, split three ways: form filled, replied YES only, neither (Yeva called). Source: Mangomint appointment state and the cancellations/no-show report.
4. Capacity risk: holds still unconfirmed 48 hours before the visit, and how many slots Yeva released the day before and whether they were refilled. Also shown daily in the morning brief.
5. Yeva workload: number of call tasks per week.
6. Complaints or confusion in DMs about the nudge or YES message (read in Muse, read only).

## Decision rules at the audit

- Keep the change if confirmed plus showed-up for 3+ day bookings is at or above the old 69%, and the no-show rate did not rise.
- If unconfirmed holds 48 hours out are frequent on the injector's calendar and released slots go unfilled, move Yeva's call from the morning before to 2 days before.
- If instant confirmations dropped noticeably, look at Mia's hold wording first.
- If Yeva has more than about 5 call tasks a week, revisit the nudge wording before adding more messages.
- Do not judge on fewer than about 25 new holds; if there are fewer, extend the experiment.

## Ideas parked for after the audit (not evidence-backed enough to do now)

- A check that the form text arrived, sent shortly after booking.
- Naming the specialist and the reserved time in the YES message.
- A calendar link at the end of the booking.
- Dec 22, ~1 PM ET: link reframed as "short health form and consent so your provider can prepare". Measure confirm rate for holds created after this separately.
- Dec 22 ~12:45 PM ET: reminders also re-send Mangomint's link text (2 per hold). Third change in the experiment window.

## Change during the experiment (Dec 22, ~4 PM ET)
Lev chose to ship the no-show fixes now instead of after the checkpoint. Express holds now also get Mangomint's 2-day reminder text and confirmation email, and the server's confirm ask moved to ~3 days before. Late cancels via Mia carry the fee. Compare holds created before and after this point separately.
