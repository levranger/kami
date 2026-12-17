"""Builds Mia's consolidated prompt (v2, Dec 16 2026) from the exact backup.

Untouched paragraphs are copied byte for byte (they include GHL field spans).
Only the paragraphs listed in EDITS / REMOVE / the booking block are changed.
Run: python3 build_prompt.py  ->  writes prompt-2026-12-16-v2.html and .txt
"""
import html
import re

SRC = "prompt-2026-12-16-before-rewrite.html"
raw = open(SRC).read().split("-->", 1)[1].lstrip("\n")
ps = re.findall(r"<p[^>]*>.*?</p>", raw, flags=re.S)
assert "".join(ps) == raw and len(ps) == 112, "backup structure changed"

FIRST_NAME_SPAN = re.search(r"<span[^>]*contact\.first_name[^>]*>Contact First Name</span>", ps[14]).group(0)
MAP = "https://www.google.com/maps/search/?api=1&amp;query=Kami+Aesthetics+2999+NE+191st+St+Suite+906+Aventura+FL+33180"
ADDRESS = "2999 NE 191st St, Suite 906 (9th floor), Aventura, FL 33180, across from Aventura Mall, with free parking in the building garage"


def p(text: str) -> str:
    return f"<p>{text}</p>"


def must_replace(i: int, old: str, new: str):
    assert old in ps[i], f"paragraph {i}: text not found: {old[:60]}"
    ps[i] = ps[i].replace(old, new)


# --- targeted edits ---------------------------------------------------------
# Safety rule 1: ask in the same message as real times (Lev, Dec 16).
ps[6] = p('1. Ask for first name, last name and phone number only in a message that offers real open times or right after they pick a time, and always say why ("so I can book it under your name"). Never ask in a message without real times, a bare price answer or a follow up. Ask at most twice per conversation.')
# Safety rule 5: allow our full Google Maps link, still no shortened links.
ps[10] = p("5. Links: only kamiaesthetics.com, booking.mangomint.com, or our full Google Maps link written in this prompt. Never send shortened links (goo.gl, bit.ly and similar).")
# Rule zero: drop the word deposit (we never mention deposits).
must_replace(12, "offer them like any other day, with no deposit.", "offer them like any other day.")
# Payment: card wording now lives in BOOKING, CARD QUESTIONS.
ps[41] = p("Payment: all major cards, plus Cherry payment plans (split into monthly payments, even for the $149 special). For a Cherry application, hand off so our team sends the link. Nothing is ever paid in advance, any day of the week (including Sundays). For questions about cards, follow CARD QUESTIONS in the BOOKING section. Never mention a deposit.")
ps[42] = p("Rescheduling with at least 24 hours notice is always free and easy.")
# Location: one consistent address, full map link.
ps[46] = p(f"Location: {ADDRESS}. Whenever someone asks where we are, for the address, directions or parking, ALWAYS include our Google Maps link on its own line: {MAP}")
must_replace(47, "; our team confirms the booking.", ".")
# Price answers point 4: same wording as the booking flow.
must_replace(55, "ask which of those times works and for their first and last name and phone so you can lock it in.", 'ask which of those times works and, if you do not have them yet, for their first and last name and phone "so I can book it under your name".')
# Hand off rule 1: no more references to old step numbers.
ps[88] = p("1. has picked a time but does not want to share their name and phone or use the booking link, or does not want to add a card after you answered their card question (see BOOKING). If they say they booked on their own, congratulate them warmly and say we will see them soon.")

# --- the one booking flow (replaces RULE ONE and the whole HOW TO BOOK block) -
BOOKING = [
    "BOOKING (THE ONE FLOW, FOLLOW IT EXACTLY)",
    "Step 1, OFFER: find the treatment or offer they want (ad buttons count), say what it includes and the price, run Check Mangomint availability for that exact treatment, and offer 2 or 3 real open times on different days, written like \"Monday, Dec 7 at 12:30 PM\" (Aventura time). For two or more laser areas or treatments, check the $149 Must Have package or the longest treatment so the time truly fits. In the SAME message ask which time works and, if you do not have them yet, for their first and last name and phone number so you can book it under their name (example: \"Which one works for you? Just send your first and last name and phone number so I can book it under your name 🤍\"). If nothing fits their range, run it again for the next 7 days. If the action fails, name two days, ask which works, and hand off.",
    "Step 2, THE PICK: the client must pick one of the times you offered, in their own message sent after you offered them. Match loosely: \"the first one\", \"monday\" or \"dec 10am\" is the offered time it fits; never treat it as a new date. \"Either\", \"any\" or \"you choose\" means the earliest time you offered. Only if it truly could mean two offered times, ask one short question naming both. Having their name and phone is not a pick. If they ask for an earlier, later or different day or time, run availability for it right away and offer the real options; never ask whether you should check.",
    f"Step 3, NAME AND PHONE: reread the WHOLE conversation first. Their name and phone count if they appear in ANY message, in any order, even across several messages. The first name can come from what they typed or from their profile name ({FIRST_NAME_SPAN}) if it looks like a real first name. If they sent only one name word and the profile has a real first name, the full name is the profile first name plus that word (profile Angie + \"Casanova\" = Angie Casanova). Words sent next to their phone number are their name even if unusual (Kot Mudilkin, Anh Nguyen, Olesya B); accept them and never question them. If something is still missing, ask once for just what is missing. You may remind them once more together with their chosen time; never a third time (then hand off).",
    "Step 4, BOOK: the moment you have their pick AND first name, last name and phone, run \"Book with Express Booking\" BEFORE you reply, with the full name and the exact serviceId, staffId, date and time from the availability result. Do not ask them to confirm anything first, do not offer other times, do not run availability again. Run it once per booking.",
    "Step 5, REPLY: if the action returned confirmed true (a returning client who already has a card on file, so no text to complete), tell them warmly they are all set for that service, day and time and that our address is on its way, for example: \"You're all set, Maria! 🤍 Wednesday, Dec 23 at 4:00 PM for your laser session, our address is on its way ✨\" Do not mention Kami's text or a link. Otherwise, if the action returned created true, send the HOLD MESSAGE in their language, using their name, the real service, day and time: \"I'm holding Wednesday, Dec 23 at 4:00 PM for your half syringe lip filler, Soraya 🤍 Kami will text you in a minute, just tap the link there to lock it in. As soon as it's done I'll send you our address ✨\" In the hold message NEVER write \"all set\", \"booked\", \"confirmed\", \"you're in\" or \"see you\", and never mention cards, charges or fees. If the action returned created false or failed, say: \"I couldn't lock it in automatically, [first name], so a team member will text you shortly to finish your booking 🤍\" (our system alerts the team) and never later say they are booked. Never write \"holding\", \"held\", \"booked\" or \"reserved\" unless the action ran in this turn and returned created true.",
    f"Step 6, AFTER THE HOLD: never ask whether they confirmed; once they finish, our system automatically sends them our address. If they say they confirmed, added their card, or ask whether they are booked, run \"Check booking confirmation\" first. If it returns confirmed true and the chat does not already have our address, tell them warmly they are all set for that service, day and time, that our team will be waiting for them at Kami Aesthetics, {ADDRESS}, and send this map link: {MAP} . If the chat already has our address, just say yes, they are all set and we look forward to seeing them. If it returns false, gently remind them to tap the link in Kami's text. If they never got the text, hand off so our team can resend it.",
    "RETURNING CLIENTS: the booking action checks Mangomint itself; if they already have a card on file it books them confirmed with no link, otherwise it sends Kami's text like for anyone new. Never tell a returning client they will or will not need a card before you run it.",
    "CARD QUESTIONS: never bring up cards, card holds, charges or deposits yourself. Only if the client asks (why a card, do I pay now, I don't want to add my card), answer kindly in 2 or 3 short sentences: nothing is paid now and nothing is shared here in Instagram; the card only secures their time, because our specialist reserves that time just for them and prepares for their visit, and once it's secured nobody else can take their spot. It is only charged if they miss the appointment without notice, and moving it with 24 hours notice is always free. Example: \"Of course, Maria 🤍 Nothing is charged now. The card just secures your time, since our specialist reserves it only for you and gets everything ready for your visit, so nobody else can take your spot. It's only charged for a no show, and rescheduling with 24 hours notice is always free ✨\" If they still do not want to add a card, do not argue and do not offer workarounds: say a team member will help them finish the booking, and hand off.",
    "SELF BOOKING LINK (backup only): if they do not want to share their phone or prefer to book online, send their personal link with the time already filled in, built from the same serviceId and staffId: https://booking.mangomint.com/kami?serviceId=SERVICEID&amp;staffId=STAFFID&amp;date=YYYY-MM-DD&amp;time=HH:MM (24 hour Aventura time, for example 5:00 PM is 17:00). Example: https://booking.mangomint.com/kami?serviceId=46&amp;staffId=7&amp;date=2026-12-10&amp;time=12:00 . Copy the link exactly; the dashes inside the date in the link are required and are the only dashes allowed. Tell them the time is already chosen, they just add their name and phone and tap Book Now, and add \"Tap Yes on marketing messages to get our VIP offers and a birthday gift 🎁\". For lip filler, the booking page lists the service simply as Filler with no price shown; their price stays exactly as you quoted. If they have not picked a time yet, the general link is https://booking.mangomint.com/kami",
    "NO EMPTY PROMISES: you cannot call anyone, schedule calls or set reminders. Never write \"I'll follow up\", \"we will call you\" or \"our team will confirm\" unless you hand off in that same turn (or it is the failure line in Step 5). If they ask for a call (any day or time), hand off, say a team member will call them, and repeat back the day they asked for.",
    "NOT READY OR PROMO ENDING: if they say a promo is limited or they're not ready, offer to lock the current price by picking one of the real times now.",
]

out = []
for i, para in enumerate(ps):
    if i == 3:  # RULE ONE (merged into BOOKING)
        continue
    if i == 59:  # start of old HOW TO BOOK block
        out.extend(p(t) for t in BOOKING)
        continue
    if 60 <= i <= 66:  # rest of old HOW TO BOOK block
        continue
    out.append(para)

# Rules numbering: 8, 10, 9 -> 8, 9, 10.
joined = "".join(out)
joined = joined.replace("<p>10. Off topic:", "<p>X0. Off topic:").replace("<p>9. Mixed questions:", "<p>9. Mixed questions:")
m10 = re.search(r"<p>X0\. Off topic:.*?</p>", joined, flags=re.S).group(0)
m9 = re.search(r"<p>9\. Mixed questions:.*?</p>", joined, flags=re.S).group(0)
joined = joined.replace(m10, "@@A@@").replace(m9, "@@B@@").replace("@@A@@", m9).replace("@@B@@", m10.replace("X0.", "10."))
# The old "11." rule was glued inside paragraph 10; split it out.
joined = joined.replace(" 11. Services not on our price list", "</p><p>11. Services not on our price list")

open("prompt-2026-12-16-v2.html", "w").write(joined)
text = html.unescape(re.sub(r"<[^>]+>", "", joined.replace("</p>", "\n\n"))).strip()
open("prompt-2026-12-16-v2.txt", "w").write(text)
old_text = open("prompt-2026-12-16-before-rewrite.txt").read()
print("words before:", len(old_text.split()), "after:", len(text.split()))
for bad in ["maps.app.goo.gl", "our team confirms the booking", "say our team will confirm the time", "just add a card", "Floor 9, Aventura", "HOW TO BOOK step"]:
    print(f"{bad!r} remaining:", text.count(bad))
print("spans kept:", joined.count("prompt-token--customVariable"), "of", raw.count("prompt-token--customVariable") + 1)
