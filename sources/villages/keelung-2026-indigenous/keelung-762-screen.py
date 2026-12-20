import gzip,json,xlrd,re,unicodedata as U,hashlib
from pathlib import Path
import sys
P=Path(sys.argv[1]);J=lambda f:json.loads((P/f).read_bytes());G=lambda f:json.load(gzip.open(f))
N=lambda v:U.normalize('NFC',v.strip()).replace('･','．')
def names(aa):return sorted({N(y) for x in aa for y in re.split('[、，,\n]+',x) if y.strip()})
def n(x):return int(str(x).strip().replace(',',''))
K=('registered_voters','ballots_cast','valid_votes','invalid_votes')
def vals(data,ids):
 v=list(map(n,data[:len(ids)]));t=list(map(n,data[len(ids):len(ids)+7]));assert sum(v)==t[0] and t[0]+t[1]==t[2]<=t[6];return dict(zip(ids,v)),dict(zip(K,[t[6],t[2],t[0],t[1]]))
W=xlrd.open_workbook('keelung.xls');parent=J('assets/history-2026.json')
out={'schemaVersion':1,'researchPR':762,'fixedHead':'016fbc0a315bfd18a35b18cfde44288d57087d35','archive':'https://vote.cec.gov.tw/home/assets/all.zip','workbookSha256':hashlib.sha256(Path('keelung.xls').read_bytes()).hexdigest(),'status':'candidate source-screen only', 'ballots':{}}
for b,d in [('plains','08'),('mountain','09')]:
 cid='council:10017:'+d;S=W.sheet_by_name('第'+str(int(d))+'選舉區');i=next(i for i,x in enumerate(S.row_values(1)) if '有效票數' in str(x));rc={z['ballot_number']:z for z in parent['candidacies'] if z['contest_id']==cid}; ids=[]
 for m in S.row_values(2)[3:i]:
  k,name,party=m.split('\n');assert ''.join(N(name).split())==''.join(N(rc[k]['candidate_name_official']).split()),(name,rc[k]);ids.append(rc[k]['candidacy_id'])
 raw={x['station']:x for x in J('assets/village-precincts/2026-council-'+b+'-10017.json')['stations'] if x['contestId']==cid};a={x['station']:x for x in G('station-scope-review.json.gz') if x['contestId']==cid}
 oo={};town=None;last=None;parents={}
 for j in range(5,S.nrows):
  t,v,s,*vals0=S.row_values(j)
  if not any([t,v,s,*vals0]):continue
  if t:town=t;parents[t]=vals(vals0,ids);last=None;continue
  if not s and not any(vals0) and v:oo[last]['labels'].append(v);oo[last]['rows'].append(j+1);continue
  s=s.zfill(4);assert s.isdecimal() and s not in oo and town;votes,stat=vals(vals0,ids)
  assert a[s]['town']==raw[s]['townOfficial']==town and stat==a[s]['statistics']==raw[s]['statistics']
  assert votes==a[s]['candidateVotes']=={z[0]:z[2] for z in raw[s]['votes']}
  last=s;oo[s]=dict(town=town,labels=[v],rows=[j+1],votes=votes,stats=stat,sourceState=a[s]['scopeState'])
 assert len(oo)==len(a)==len(raw)==288
 for t,(pv,ps) in parents.items():
  rows=[q for q in oo.values() if q['town']==t];assert all(sum(q['votes'][k] for q in rows)==z for k,z in pv.items()) and all(sum(q['stats'][k] for q in rows)==z for k,z in ps.items())
 for k in rc.values():assert sum(z['votes'][k['candidacy_id']] for z in oo.values())==k['votes']
 previous=[z for s in ('','-expanded','-762-772-original') for z in J('assets/village-precincts/2026-council-reporting-10017-'+b+s+'.json')['units']]
 fresh=[];reused=[];held=[]
 for z in G('village-units.json.gz'):
  if z['contestId']!=cid:continue
  mem=names([m['name'] for m in z['members']]);station=z['stationNumbers'];current=[oo[s] for s in station]
  vt={k:sum(r['votes'][k] for r in current) for k in ids};st={k:sum(r['stats'][k] for r in current) for k in K}
  exact=mem==names([m for q in current for m in q['labels']]) and vt==z['candidateVotes'] and st==z['statistics']
  aok={**z,'officialWorksheetRows':{n:oo[n]['rows'] for n in station},'sameOfficialScope':exact}
  collision=any(r['contestId']==cid and (r['townOfficial']==z['town'] and set(r['originalMembers']).intersection(mem) or any(e['station'] in station for e in r['stationEvidence'])) for r in previous)
  if collision:reused.append(aok)
  elif not exact:held.append(aok)
  else:fresh.append(aok)
 strict=[z for z in fresh if z['status']=='complete_for_observed_eligible_precincts_in_town' and len(z['members'])==1]
 unresolved=[{'station':k,'town':v['town'],'valid':v['stats']['valid_votes']} for k,v in oo.items() if v['sourceState']=='unresolved']
 out['ballots'][b]=dict(contestId=cid,exactStations=len(oo),townControls=len(parents),fresh=fresh,strict=strict,retainedMixedArchiveOverlap=len(reused),held=held,unresolved=unresolved)
 print(b,len(previous),'disjoint',len(fresh),'strict',len(strict),'overlap',len(reused),'ambiguous',len(held),'unresolved',len(unresolved),sum(z['valid'] for z in unresolved))
 print('strict',[(z['town'],z['members'][0]['name'],z['statistics']['valid_votes']) for z in strict])
Path('keelung-762-screen.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
