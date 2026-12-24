import csv,json,collections,pathlib,re,hashlib
import sys
ROOT=pathlib.Path(sys.argv[1]).resolve()
root=ROOT/'reports/research-handoffs/20261222-pingtung-2026-indigenous-villages'
src=ROOT/'sources/history-expansion/research/2026-pingtung-council-precincts'
FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes']
def load(p):return json.load(open(p))
def sha(p):return hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()
region=load(ROOT/'assets/village-elections/2026-council-regional/10013.json')
towns={u['townCode'][-3:]:u['townOfficial'] for u in region['units']};regional={(u['townOfficial'],u['nameOfficial']):u for u in region['units']}
out={}
for ballot in ('plains','mountain'):
 old=load(ROOT/f'assets/village-elections/2026-council-{ballot}/10013.json')
 official=load(root/f'{ballot}-scope-sanitized.json')
 scope=collections.defaultdict(set);codes={}
 for dept,li,name,station,label in official['rows']:
  k=(towns[dept],name)
  if k in codes:assert codes[k]==dept+li
  codes[k]=dept+li
  if '不含' not in label:scope[station].add(k)
 rows=list(csv.DictReader(open(src/f'{ballot}.csv')))
 assert sha(src/f'{ballot}.csv')==old['acceptance']['sourceCsvSha256']
 station={r['station']:r for r in rows};assert len(station)==740
 p=load(ROOT/f'assets/village-precincts/2026-council-{ballot}.json')
 raw={x['station']:x for x in p['stations'] if x['countyCode']=='10013'};assert len(raw)==740
 def labels(r):return {(r['historical_town'],n.strip()) for n in r['reported_scope'].split('、')}
 def v(r):return {int(a):int(b) for a,b in (i.split(':') for i in r['candidate_votes_by_ballot_number'].split(';'))}
 def stats(r):return {k:int(r[k]) for k in FIELDS}
 occupied={(u['townOfficial'],u['nameOfficial']) for u in old['units']}
 usedstations={a for u in old['units'] for a in u['stationIds']}
 accepted=[];held=[]
 for r in rows:
  st=r['station']; names=labels(r)
  if len(names)<2 or not int(r['registered_voters']):continue
  reason=[]
  if names!=scope[st]:reason.append('not exact official scope')
  if names&occupied or st in usedstations:reason.append('existing admitted village/station')
  if any(k not in regional or k not in codes for k in names):reason.append('missing stable official name/code')
  if any('崎峰' in k[1] or '崎峯' in k[1] for k in names):reason.append('Linbian separate conflict')
  cross=[];zeros=[]
  for q in rows:
   if q is r:continue
   pos=int(q['registered_voters'])>0 or any(stats(q).values()) or any(v(q).values())
   if names & (labels(q)|scope[q['station']]):
    if pos:cross.append(q['station'])
    elif (labels(q)|scope[q['station']])<=names and q['station'] not in usedstations:zeros.append(q['station'])
    else:reason.append('zero scope not wholly in group '+q['station'])
  if cross:reason.append('overlapping positive '+','.join(cross))
  rr=raw[st];assert rr['contestId']==r['contest_id'];assert stats(r)==rr['statistics'];assert v(r)=={int(a[1]):a[2] for a in rr["votes"]};assert sum(v(r).values())==stats(r)['valid_votes']
  if reason:held.append({'station':st,'town':r['historical_town'],'name':r['reported_scope'],'why':reason});continue
  ns=[(r['historical_town'],a.strip()) for a in r['reported_scope'].split('、')]
  codes2=['10013'+codes[k] for k in ns]
  accepted.append({'row':r,'sourceRow':rows.index(r)+2,'raw':rr,'scopeCodes':codes2,'zeroOutside':zeros})
 out[ballot]={'accepted':accepted,'held':held}
 print(ballot,len(accepted),'held',len(held),'votes',sum(len(z['raw']['votes']) for z in accepted),'stats',len(accepted)*4)
 print([(z['row']['station'],z['row']['reported_scope'],z['scopeCodes']) for z in accepted])
 print('held reasons',collections.Counter(k for z in held for k in z['why']).most_common(15))
json.dump(out,open('screen.json','w'),ensure_ascii=False,indent=2)
