"""Check the laser hub's brief fidelity and its area-page dependencies."""
from pathlib import Path
import json
from seo_html import Parser
root=Path('.next/server/app')
page=Parser((root/'services/lasers/laser-hair-removal.html').read_text()).root
meta={n.attrs.get('name',n.attrs.get('property')):n.attrs.get('content') for n in page.find('meta')}
expected='Laser hair removal in Aventura with the Lumenis Splendor X, for all skin types. New clients: $149 for Full Brazilian, underarms and half legs. Book a consult.'
for key in ['description','og:description','twitter:description']:assert meta[key]==expected,key
assert any(n.attrs.get('alt')=='Laser hair removal with the Lumenis Splendor X at Kami Aesthetics in Aventura, FL' for n in page.find('img'))
headings=[n.text() for n in page.find('h2')]
order=['Laser Hair Removal at Kami Aesthetics','Areas We Treat','How the Splendor X Works','Who Is a Good Candidate?','What to Expect Before and After Treatment','Laser Hair Removal Pricing and the $149 New-Client Package','How Much Will You Save With Laser?','Visiting Us From Aventura, Sunny Isles and Hallandale','Laser Hair Removal FAQs','Ready for Smoother Skin?','You May Also Like']
positions=[headings.index(h) for h in order];assert positions==sorted(positions),headings
assert any(len(n.find('li'))==6 and 'Cryo-Touch' in n.text() for n in page.find('ul'))
assert any(len(n.find('li'))==5 and 'Consultation.' in n.text() for n in page.find('ol'))
tech=next(n for n in reversed(page.find('section')) if any(h.text()=='How the Splendor X Works' for h in n.find('h2')))
assert [h.text() for h in tech.find('h3')]==['BLEND X™ Technology','Square Spot Shape','Dual Cooling System','Speed & Efficiency']
assert len([n for n in tech.find('div') if 'border border-white/10' in n.attrs.get('class','')])==4
areas=['facial','upper-lip','eyebrow','ear','neck','underarm','bikini','arm','leg','stomach','chest','back']
links={n.attrs.get('href') for n in page.find('a')}
for area in areas:
 path=f'/services/lasers/{area}-hair-removal';assert path in links,path
 area_page=Parser((root/(path.lstrip('/')+'.html')).read_text()).root
 assert any(a.attrs.get('href')=='/services/lasers/laser-hair-removal' and a.text()=='laser hair removal in Aventura' for a in area_page.find('a')),area
 schemas=[]
 for script in area_page.find('script'):
  if script.attrs.get('type')=='application/ld+json':
   value=json.loads(script.text());schemas.extend(value if isinstance(value,list) else [value])
 crumbs=next(x for x in schemas if x.get('@type')=='BreadcrumbList')['itemListElement']
 assert len(crumbs)==5 and crumbs[-2]['name']=='Laser Hair Removal',area
faq_links={a.attrs.get('href') for d in page.find('details') for a in d.find('a')}
for path in ['/blog/laser-hair-removal-cost','/blog/does-laser-hair-removal-hurt','/blog/is-laser-hair-removal-permanent','/services/lasers/laser-hair-removal-dark-skin']:assert path in faq_links,path
assert any('bg-gold' in a.attrs.get('class','') and a.text()=='Get Directions' for a in page.find('a'))
assert 'Suite 906, 9th Floor' in page.text()
assert 'Claim the $149 new-client laser package.' in page.text()
report={'status':'passed','checks':['Exact descriptions with owner-corrected Full Brazilian offer','Exact hero alt','Required H2 order','Six benefit bullets and five numbered steps','Four retained technology cards','12 linked areas and 12 return links/breadcrumbs','Links inside FAQ answers','Directions button and floor label','Sticky-bar copy'],'exceptions':['Owner November 19 corrections override stale offer, hours and prices','Electrolysis not advertised as a Kami service','Provider/clinic photos, video and consented result photos not supplied','Mangomint package deep link and booking attribution not verified','Future service-page links deferred until their destinations exist'],'deployment':'local only'}
Path('docs/seo-implementation-2026-12-01/lhr-brief-verification.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
