"""Check the generated IPL page against Igor's supplied brief, not just schema validity."""
from html.parser import HTMLParser
from pathlib import Path
import json

from seo_html import Parser

page=Parser(Path('.next/server/app/services/lasers/ipl-treatments.html').read_text()).root
expected='IPL photofacial in Aventura with the Lumenis Stellar M22 for sun spots, redness, rosacea and broken capillaries. Book a consultation at Kami Aesthetics.'
meta={n.attrs.get('name',n.attrs.get('property')):n.attrs.get('content') for n in page.find('meta')}
for key in ['description','og:description','twitter:description']: assert meta[key]==expected,key
for key in ['og:title','twitter:title']: assert meta[key]=='IPL Photofacial in Aventura, FL | Kami Aesthetics',key
assert any(n.attrs.get('alt')=='IPL photofacial with the Lumenis Stellar M22 at Kami Aesthetics in Aventura, FL' for n in page.find('img'))
headings=[n.text() for n in page.find('h2')]
expected_order=['What Is an IPL Photofacial?','What IPL Can Help With','Who Is a Good Candidate for IPL?','What to Expect at Your IPL Appointment','Recovery and Aftercare','IPL Photofacial Pricing','Why We Use the Lumenis Stellar M22','IPL Photofacial FAQs','Book Your IPL Photofacial Consultation','You May Also Like']
positions=[headings.index(h) for h in expected_order]; assert positions==sorted(positions),headings
assert any(len(n.find('li'))==6 and 'Consultation.' in n.text() for n in page.find('ol'))
assert any(len(n.find('li'))==5 and 'Sun spots, age spots' in n.text() for n in page.find('ul'))
assert any(len(n.find('li'))==6 and any(a.attrs.get('href')=='tel:+19544697153' for a in n.find('a')) for n in page.find('ul'))
tech=next(n for n in reversed(page.find('section')) if any(h.text()=='Why We Use the Lumenis Stellar M22' for h in n.find('h2')))
assert [h.text() for h in tech.find('h3')]==['OPT™ Pulse Technology','Multiple Filters','ExpertFilter™']
assert len([n for n in tech.find('div') if 'border border-white/10' in n.attrs.get('class','')])==3
assert 'Fade sun spots and redness: book an IPL photofacial consultation.' in page.text()
links={n.attrs.get('href') for n in page.find('a')}
for path in ['/services/lasers/resurfx','/team/paul-goldberg','/team/valeriia-tiertyshnikova','/blog/ipl-photofacial-sun-damage','/services/injectables/biorevitalization','/services/lasers/laser-hair-removal']:assert path in links,path
report={'status':'passed','checks':['Exact metadata/social descriptions and titles','Exact hero alt','Required section order, with consent-blocked results section excluded','Five benefit bullets, six numbered steps, six aftercare bullets','Clickable phone inside aftercare','Three technology cards','Exact desktop sticky text','Required provider, service and article links'],'remaining':['Before/after section gated on verified ownership, consent and treatment history','Face-and-neck, chest and hands prices not supplied','Future IPL sun-spot/rosacea pages not live','lastReviewed retains actual November 19 clinical approval date rather than claiming a new review'],'deployment':'local only'}
Path('docs/seo-implementation-2026-12-01/ipl-brief-verification.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
