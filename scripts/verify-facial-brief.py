"""Facial-page brief fidelity and source-preservation checks."""
from pathlib import Path
import json,re
from seo_html import Parser
root=Path('.next/server/app')
p=Parser((root/'services/lasers/facial-hair-removal.html').read_text()).root
meta={n.attrs.get('name',n.attrs.get('property')):n.attrs.get('content') for n in p.find('meta')}
description='Facial laser hair removal in Aventura for the upper lip, chin, jawline, neck and sideburns, on all skin types with the Splendor X. Book a consultation.'
for key in ['description','og:description','twitter:description']:assert meta[key]==description,key
for key in ['og:title','twitter:title']:assert meta[key]=='Facial Laser Hair Removal in Aventura, FL',key
assert p.find('title')[0].text()=='Facial Laser Hair Removal in Aventura, FL | Kami Aesthetics'
assert any(n.attrs.get('alt')=='Upper lip and chin laser hair removal with the Splendor X at Kami Aesthetics, Aventura' for n in p.find('img'))
headings=[n.text() for n in p.find('h2')]
order=['Facial Laser Hair Removal for Women and Men','Areas We Treat on the Face and Neck','How the Splendor X Works on Facial Hair','Who Is a Good Candidate?','What to Expect Before, During and After','Results, Sessions and Maintenance','Facial Laser Hair Removal Pricing','How Much Will You Save With Laser?','Facial Laser Hair Removal FAQs','Ready for Smoother Skin?','You May Also Like']
positions=[headings.index(h) for h in order];assert positions==sorted(positions),headings
assert any(len(n.find('li'))==6 and 'Smoother skin under makeup' in n.text() for n in p.find('ul'))
assert any(len(n.find('li'))==6 and 'Chin and jawline' in n.text() and 'outer ear hair' in n.text() for n in p.find('ul'))
tech=next(n for n in reversed(p.find('section')) if any(h.text()=='How the Splendor X Works on Facial Hair' for h in n.find('h2')))
original=Path('src/data/treatments.ts').read_text().split('slug: "facial-hair-removal"',1)[1].split('slug: "leg-hair-removal"',1)[0]
labels=re.findall(r'\{ label: "([^"]+)", description:',original)
assert [h.text() for h in tech.find('h3')]==labels
assert len([n for n in tech.find('div') if 'border border-white/10' in n.attrs.get('class','')])==4
assert any('selected' in n.attrs and n.attrs.get('value')=='full-face' and '$384' in n.text() for n in p.find('option'))
faq_links={a.attrs.get('href') for d in p.find('details') for a in d.find('a')}
assert '/blog/laser-hair-removal-cost' in faq_links
assert '/services/lasers/neck-hair-removal' in faq_links
assert 'Book a facial laser consultation in Aventura.' in p.text()
schemas=[]
for n in p.find('script'):
 if n.attrs.get('type')=='application/ld+json':
  value=json.loads(n.text());schemas.extend(value if isinstance(value,list) else [value])
service=next(n for n in schemas if n.get('@type')=='Service')
assert service['serviceType']=='Facial laser hair removal'
assert service['isRelatedTo']['@id']=='https://kamiaesthetics.com/services/lasers/laser-hair-removal#service'
crumbs=next(n for n in schemas if n.get('@type')=='BreadcrumbList')['itemListElement']
assert [n['name'] for n in crumbs]==['Home','Services','Laser Treatments','Laser Hair Removal','Facial']
for route,anchor in [('blog/facial-laser-hair-removal-women','facial laser hair removal in Aventura'),('blog/laser-hair-removal-pcos','laser hair removal for facial hair'),('services/lasers/upper-lip-hair-removal','facial laser hair removal'),('services/lasers/neck-hair-removal','facial laser hair removal')]:
 page=Parser((root/(route+'.html')).read_text()).root
 assert any(a.text()==anchor and a.attrs.get('href')=='/services/lasers/facial-hair-removal' for a in page.find('a')),route
report={'status':'passed','checks':['Exact metadata and social titles','Hero alt','H2 section order','Six benefit bullets and six treatment-area items','Four original technology cards and labels preserved','Full-face calculator defaults to $384','Cost/neck links inside FAQ answers','Facial breadcrumb and related-service schema','All four requested reverse links','Exact sticky copy'],'exceptions':['Owner-confirmed prices and Full Brazilian offer supersede placeholders','No implication that Kami offers electrolysis','Conservative eye-area and regrowth wording retained','Real treatment and consented before/after photos not supplied','Future chin/pricing/PCOS service links deferred'],'deployment':'local only'}
Path('docs/seo-implementation-2026-12-01/facial-brief-verification.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
