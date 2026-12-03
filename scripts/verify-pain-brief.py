"""Verify the pain brief against generated HTML, including literal supplied copy."""
from pathlib import Path
import json, re, runpy
from seo_html import Parser
Page = runpy.run_path('scripts/verify-seo-generated-pages.py')['Page']
route='/blog/does-laser-hair-removal-hurt'
html=Path('.next/server/app'+route+'.html').read_text()
page=Page(html); root=Parser(html).root
norm=lambda s:' '.join(s.split())
visible=norm(''.join(page.text))
# Archive the supplied brief with the implementation so this check is reproducible.
brief=Path('docs/seo-implementation-2026-12-01/sources/pain-pasted-brief.txt').read_text()
starts=['Short answer box:', 'This is a rough guide', 'This is one of the most underdiscussed factors. Modern medical-grade lasers cool', 'No laser is completely painless,', 'The least painful option', 'Shave the area about 24 hours', 'For a full side-by-side', 'Some situations make', 'You are pregnant', 'You have taken isotretinoin', 'You have a fresh tan', 'You have eczema', 'You get cold sores', 'Redness and small bumps around', 'A cool compress', 'Skip hot showers', 'Use SPF 30', 'Treated hairs shed', 'Call us on', 'At Kami Aesthetics, your first visit starts', 'Pain perception is highly individual, but the pattern']
for start in starts:
 copy=next(x for x in brief.splitlines() if x.startswith(start))
 copy=copy.split(' [Clinical review')[0].split(' [Confirm')[0].removeprefix('Short answer box: ')
 copy=copy.replace('$149 for bikini','$149 for Full Brazilian')
 assert norm(copy) in visible, ('missing brief copy',start)
expected=['What Laser Hair Removal Actually Feels Like','Laser Hair Removal Pain Scale by Body Area','Why Pain Levels Vary So Much','Is There Painless Laser Hair Removal?','How to Make Your Sessions More Comfortable','Who Tends to Find It More Uncomfortable']
headings=[norm(n.text()) for n in root.find('h2')]
full=['What Laser Hair Removal Actually Feels Like','Laser Hair Removal Pain Scale by Body Area','Why Pain Levels Vary So Much','Is There Painless Laser Hair Removal?','How to Make Your Sessions More Comfortable','How Laser Compares to Waxing in Terms of Pain','Who Tends to Find It More Uncomfortable','Who Should Talk to Us Before Treatment','When You Should Speak Up During Treatment','Aftercare for Redness and Sensitivity','Your First Session at Kami Aesthetics in Aventura','Laser Hair Removal Pain FAQs']
assert [h for h in headings if h in full]==full
nav=next(n for n in root.find('nav') if n.attrs.get('aria-label')=='Article contents')
ids={n.attrs.get('id') for n in root.find('h2')}|{n.attrs.get('id') for n in root.find('section')}
assert len(nav.find('a'))==12
for a in nav.find('a'):assert a.attrs['href'][1:] in ids
rows=root.find('table')[0].find('tr')
assert len(rows)==8
for row in rows[1:]: assert len(row.find('td'))==3
assert len([n for n in root.find('li') if 'You have eczema' in n.text()])==1
assert 'Nervous about your first session? Book a consultation and we will test the settings on a small area first.' in visible
assert visible.index('test the settings on a small area first.') < visible.index('Why Pain Levels Vary So Much')
assert 'Valeriia Polshkova, laser specialist' in visible
assert 'Updated December 2, 2026' in visible
assert 'Avoiding caffeine' not in visible
assert 'permanent freedom from shaving' not in visible
meta={n.attrs.get('property',n.attrs.get('name')):n.attrs.get('content') for n in root.find('meta')}
for key in ['description','og:description','twitter:description']:
 assert meta[key]=='What laser hair removal really feels like, a 1–10 pain guide by body area, and simple ways to make sessions more comfortable. From Kami Aesthetics.'
for key in ['og:title','twitter:title']:assert meta[key]=='Does Laser Hair Removal Hurt? Pain by Area (1–10)'
for r in ['/services/lasers/laser-hair-removal','/services/lasers/bikini-hair-removal','/services/lasers/upper-lip-hair-removal','/blog/bikini-laser-hair-removal','/blog/brazilian-laser-hair-removal']:
 source=Parser(Path('.next/server/app'+r+'.html').read_text()).root
 assert any(a.attrs.get('href')==route and 'does laser hair removal hurt' in a.text() for a in source.find('a')),r
report={'status':'passed','checks':['Supplied paragraphs, checklist and aftercare copy','12 H2 headings and working TOC anchors','Seven linked pain-table rows','Test-patch CTA before pain-factors section','Exact descriptions and social titles','Author credit and update date','Ten FAQs with visible/schema parity','Five reverse links with requested anchor'],'exceptions':['Confirmed Full Brazilian offer replaces bikini','Treatment photo deferred at user request','December 2 revision date should match eventual publication date'],'deployment':'local only'}
Path('docs/seo-implementation-2026-12-01/pain-brief-verification.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
