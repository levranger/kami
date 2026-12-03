from html.parser import HTMLParser
from pathlib import Path
import json,re
class Page(HTMLParser):
 def __init__(self,html):
  super().__init__();self.tags=[];self.text=[];self.links=[];self.json=[];self.h1=[];self.canonical=[];self.details=[];self.heading=[];self.title='';self.script='';self.isjson=False;self.detail=None;self.feed(html)
 def handle_starttag(self,tag,attrs):
  attrs=dict(attrs);self.tags.append(tag)
  if tag=='a':self.links.append(attrs.get('href',''))
  if tag=='link' and attrs.get('rel')=='canonical':self.canonical.append(attrs.get('href'))
  if tag=='script':self.isjson=attrs.get('type')=='application/ld+json';self.script=''
  if tag=='details':self.detail={'q':'','a':''}
  if tag=='h1':self.h1.append('')
 def handle_endtag(self,tag):
  if tag=='script' and self.isjson:
   self.json.extend(json.loads(self.script) if isinstance(json.loads(self.script),list) else [json.loads(self.script)]);self.isjson=False
  if tag=='details' and self.detail:self.details.append(self.detail);self.detail=None
  if tag in self.tags:self.tags=self.tags[:len(self.tags)-1-self.tags[::-1].index(tag)]
 def handle_data(self,data):
  if 'script' in self.tags:
   if self.isjson:self.script+=data
   return
  if 'style' in self.tags:return
  self.text.append(data)
  if 'h1' in self.tags:self.h1[-1]+=data
  if 'title' in self.tags:self.title+=data
  if self.detail is not None:
   if 'summary' in self.tags:self.detail['q']+=data
   else:self.detail['a']+=data
routes={'/services/lasers/laser-hair-removal':14,'/services/lasers/ipl-treatments':12,'/services/lasers/facial-hair-removal':13,'/blog/laser-hair-removal-cost':9,'/blog/does-laser-hair-removal-hurt':10}
base=Path('.next/server/app');results=[]
for route,count in routes.items():
 page=Page((base/(route.lstrip('/')+'.html')).read_text());visible=' '.join(page.text)
 assert len(page.h1)==1,(route,'h1',page.h1)
 assert page.title.count('Kami Aesthetics')==1,(route,page.title)
 assert page.canonical==['https://kamiaesthetics.com'+route],(route,page.canonical)
 assert not re.search(r'\[(PRICE|Confirm|Clinical review)|PASTE-READY|PROVIDER NAME',visible),route
 faq=next(x for x in page.json if x.get('@type')=='FAQPage')['mainEntity'];assert len(faq)==count,(route,len(faq))
 assert len(page.details)==count,(route,len(page.details))
 for qa,actual in zip(faq,page.details):
  assert qa['name'].strip()==actual['q'].strip(),(route,qa['name'],actual)
  assert qa['acceptedAnswer']['text'].strip()==actual['a'].strip(),(route,qa['name'],'answer mismatch')
 for href in page.links:
  if href.startswith('/') and not href.startswith('//'):
   path=href.split('#')[0].split('?')[0]
   assert path=='/' or (base/(path.lstrip('/')+'.html')).exists(),(route,'broken link',path)
 if route.startswith('/services'):
  svc=next(x for x in page.json if x.get('@type')=='Service');assert 'performer' not in svc
  assert svc['provider']=={'@id':'https://kamiaesthetics.com/#business'}
  business=next(x for x in page.json if x.get('@type')=='MedicalBusiness')
  assert business['address']['streetAddress']=='2999 NE 191st St, Suite 906'
  assert business['openingHoursSpecification'][0]['opens']=='10:00'
  if 'facial-hair-removal' in route:
   crumbs=next(x for x in page.json if x.get('@type')=='BreadcrumbList')['itemListElement'];assert len(crumbs)==5
 if 'ipl-treatments' in route:assert '$149' not in visible and 'Real Before & After Results' not in visible
 results.append({'route':route,'title':page.title,'faqs':count,'checks':'H1, title, canonical, visible/schema FAQ parity, internal link destinations, placeholders, business facts: passed'})
assert len(list((base/'blog').glob('*.html')))==42
report={'pages':results,'blog_pages':42,'build':'Passed with temporary offline font mock; Google Places unreachable but build completed','limitations':['No live deployment','Local server bind blocked; browser not exercised','GTM receipt and completed Mangomint bookings not verified']}
Path('docs/seo-implementation-2026-12-01/verification.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
