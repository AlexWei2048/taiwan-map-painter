#!/usr/bin/env python3
"""Verify originals and generate research-only proposals from /159, /175 and fixed main/live assets."""
import hashlib,csv,json,sys,re
from pathlib import Path
from collections import Counter
from decimal import Decimal
d=Path(sys.argv[1]); read=lambda f:json.loads((d/f).read_bytes()); sha=lambda f:hashlib.sha256((d/f).read_bytes()).hexdigest()
def rows(f):
 with (d/f).open(encoding='utf-8',newline='') as s:return list(csv.DictReader(s))
def save(f,v): (d/f).write_text(json.dumps(v,ensure_ascii=False,indent=2)+"\n")
def nf(x):return x.replace('臺','台')
jm='assets/history-local-1994-council.json'
assert sha(jm)==sha('live1994.json')
old=read(jm); s=read('159/source-manifest.json')
for x in s['sources']: assert sha('159/'+str(x['article_id'])+'.pdf')==x['sha256'],x
r=rows('159/official-overview.csv')
# Values below also checked manually in the source image, not derived from totals.
assert [int(x['issued_not_cast']) for x in r]==[31,1,16,0,4,0,3,1,3,1,2,0,0]
lookup={x['number']:(i,x) for i,x in enumerate(old['districts']) if x['county']=='臺北縣'}
assert len(lookup)==12
cand=[]
for x,y in zip(r[1:],rows('159/official-scopes.csv'),strict=True):
 n=int(x['district_number']); assert int(y['district_number'])==n
 i,z=lookup[n];v=int(x['issued_not_cast'])
 assert 'issued_not_cast' not in z
 assert set(z['scope'].split('、'))==set(y['scope_as_printed'].split('、'))
 assert all(z[k]==int(x[k]) for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes'])
 assert z['ballots_cast']==z['valid_votes']+z['invalid_votes']
 assert len(z['candidates'])==int(x['candidates_total']) and z['seats']==int(x['elected_total'])
 cand.append({'selector':{'county':'臺北縣','date':'1994-01-29','district':n,'electorate':z['electorate'],'scopeAsPrinted':y['scope_as_printed']},
 'baselineIndex':i,'expected':'missing-key-not-null','target':'issued_not_cast','proposed':v})
assert sum(x['proposed'] for x in cand)==31
assert r[0]['registered_rate_pct_as_printed']=='62.53'
assert (Decimal(r[0]['registered_voters'])*100/Decimal(r[0]['population_as_printed'])).quantize(Decimal('.01'))==Decimal('62.86')
save('issued-not-cast-candidate.json',{'status':'research-preview-not-production','sidecarOnly':False,'target':jm,'formalAndPagesSha256':sha(jm),
 'source':s['sources'][0],'rows':cand,'derivedCountyControlNotSeparatePatch':31,'explicitZeroCount':sum(x['proposed']==0 for x in cand),
 'alreadyMatchingCoreStatistics':48,'discrepancyNotPatched':{'field':'electorateOverPopulation','printed':'62.53','recalculated':'62.86'},
 'guard':'New key supplemental only. No change to four core figures, geographic keys, historical boundaries, completeness or derived total.'})
e=read('175/evidence.json')
assert sha('175/announcement.pdf')==e['source']['sha256']
assert sha('quota.json')==sha('live-quota.json') and sha('taipei.json')==sha('live-taipei.json')
known=read('quota.json')
raw=rows('175/district-seats-and-reservations.csv')
assert Counter(x['office'] for x in raw)=={'legislative':34,'provincial-council':24,'council':11}
assert {k:sum(int(x['source_seats']) for x in raw if x['office']==k) for k in ['legislative','provincial-council','council']}=={'legislative':101,'provincial-council':77,'council':94}
data={n:read('sources/history-expansion/'+n+'-1989-secondary-staging.json')['contests'] for n in ['legislative','provincial-council']}
for x in raw:
 kind=x['office']; label=x['scope_key']
 if kind not in data: continue
 match=[v for v in data[kind] if nf(v['district'])==nf(label)]
 if not match:match=[v for v in data[kind] if nf(v.get('county') or '')==nf(label)]
 r,=match;assert r['sourceSeats']==int(x['source_seats'])
proof=[]
for x in raw:
 val=x['source_women_reserved_seats']
 if not val:continue
 kind=x['office']; n=int(re.search(r'第(\d+)選舉區',x['scope_key'])[1]) if kind=='council' else None
 if kind=='council' and '台北市' in x['scope_key']:
  old_q=read('taipei.json')['districts'][n-1]['statutory_women_reserved_seats_from_city_history']
  task=None
 else:
  k,=[y for y in known['records'] if y['year']==1989 and y['office']==kind and ((n and y.get('district')==n) or (not n and nf(y['county'])==nf(x['scope_key'])))]
  old_q=k['womenReservedSeats'];task=k.get('taskId')
 assert old_q==int(val)
 proof.append({'office':kind,'scopeAsPrinted':x['scope_key'],'valueAlreadyPresent':old_q,'taskId':task,'sourcePage':int(x['pdf_page'])})
assert len(proof)==19
groups=e['legislativeSharedQuotaGroups']
assert [(x['seats'],x['source_women_reserved_seats']) for x in groups]==[(58,5),(12,1),(8,1)]
save('original-quota-source-intake.json',{'status':'research-preview-not-production','source':e['source'],'sourceOriginalForm':True,
 'recommendedTreatment':'Separate citation/authority record; existing 19 positive quota values unchanged. Keep lower-level counts and zero proofs untouched.',
 'verifiedExistingPositiveCitationTargets':proof,'scopeRestrictedGroupEvidence':groups,
 'groupDisposition':'group level only; 5/1/1 cannot be copied into 25 regional district records; final later corrections not determined',
 'blankNote':'No source blanks interpreted as 0; Kaohsiung D4 old derived zero does not become direct-original.',
 'formalAndPagesExistingQuotaEvidenceSha256':sha('quota.json')})
