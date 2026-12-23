import json,hashlib,collections as C
from pathlib import Path
R=lambda p:json.load(open(p))
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
screen=R('screen.json');result={};held={}
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];rawfields=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
for co,towns in screen.items():
 if co=='09007':held[co]='special-island candidate separate geometry check';continue
 sources={};all_data={}
 for office in ['mayor','township']:
  s=R(f'assets/village-elections/2005-{office}-regional/{co}.json')
  g={u['id']:u for u in s['units']};can={a['id']:a for a in s['candidates']};raw={}
  for typ in ['tickets','profiles']:
   file=f'{co}-{office}-{typ}.json';url=next(p for p in s['provenance'] if '/'+typ+'/' in p['url'] and '/L/' in p['url'])
   assert sha('raw/'+file)==url['sha256'];sources[office+'-'+typ]=url
   raw[typ]=C.defaultdict(list)
   for group in R('raw/'+file).values():
    for r in group:
     k=':'.join(r[x] for x in ('prv_code','city_code','area_code','dept_code','li_code'));raw[typ][k].append(r)
  all_data[office]=(s,g,can,raw)
 rows=[]
 for town in towns:
  tc=town['town'];ok=True;reason=None;counts={}
  for office in ['mayor','township']:
   s,g,can,raw=all_data[office];units=[u for u in s['units']if u['townCode']==tc];count=0
   rawids={k for k,rr in raw['profiles'].items() if len(rr)==1 and ''.join(rr[0][n]for n in ('ris_prv_code','ris_city_code','ris_dept_code'))==tc and rr[0]['li_code']!='0000'}
   if rawids!={u['id']for u in units}:ok=False;reason=f'{office} full raw town roster differs';break
   for u in units:
    id=u['id'];tickets=raw['tickets'][id];profiles=raw['profiles'][id]
    if len(profiles)!=1 or len(tickets)!=len(u['votes']) or any(r['tbox_no']!='0000' or r['area_name']!=u['nameOfficial'] or ''.join(r[n]for n in ('ris_prv_code','ris_city_code','ris_dept_code'))!=tc for r in tickets+profiles):
     ok=False;reason=f'{office} raw row scope {id}';break
    if [profiles[0][k]for k in rawfields]!=[u['statistics'][k]for k in fields] or {int(can[i]['number']):v for i,v in u['votes']}!={r['cand_no']:r['ticket_num']for r in tickets}:
     ok=False;reason=f'{office} votes/statistics {id}';break
    if any({int(can[i]['number']):can[i]['nameOfficial'] for i,v in u['votes']}[r['cand_no']]!=r['cand_name'] for r in tickets):
     ok=False;reason=f'{office} candidate name {id}';break
    count+=len(tickets)
   if not ok:break
   counts[office]={'rawUnits':len(units),'rawVoteCells':count,'statistics':4*len(units)}
  if not ok:held[co+'-'+tc]=reason;continue
  rows.append(dict(town,rawChecks=counts))
 if rows:result[co]={'sources':sources,'towns':rows}
print('counties',len(result),'towns',sum(len(x['towns'])for x in result.values()),'maps',sum(y['new']for x in result.values()for y in x['towns']),'held',held)
json.dump({'counties':result,'held':held},open('verified.json','w'),ensure_ascii=False,indent=2)
