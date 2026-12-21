import json,gzip,collections,hashlib
from pathlib import Path
read=lambda p: json.loads(Path(p).read_text())
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('indexed.pdf')=='58e106edcabbdc937ccab5bb60cc96c42b36c7a4112a18943ab080f4ca966f1d'
amended={'0250','0251','0252','0257','0258'}
current={}
for b in ['plains','mountain']:
 for z in read('official-'+b+'.json')['stations']:
  k=(z['contestId'],z['station'])
  assert k not in current
  current[k]=z
archive={}
for p in ['archive-plains.json','archive-mountain.json','archive-mountain777.json']:
 for u in read(p)['units']:
  k=(u['contestId'],tuple(sorted(x['station'] for x in u['stationEvidence'])))
  assert k not in archive
  archive[k]=(p,u)
formal={(u['contestId'],tuple(sorted(u['stationIds']))):u for u in read('formal-mountain.json')['units']}
geo={x['id']:x for x in read('reference.json') if x['county']=='新竹县'}
rows=json.load(gzip.open('hc811.json.gz'))
out=[]
used=set()
for r in rows:
 cid=r['contestId']; ids=tuple(sorted(z['station'] for z in r['stations']))
 assert r['town']!='新埔鎮' and not amended.intersection(ids)
 vk=set(r['candidateVotes']); mapped=set()
 total={k:0 for k in r['statistics']}; votes={k:0 for k in vk}
 for s in r['stations']:
  k=(cid,s['station']);assert k not in used;used.add(k); t=current[k]
  assert t['townOfficial']==r['town'] and t['statistics']==s['statistics'],(k,t['statistics'],s['statistics'])
  assert {v[0]:v[2] for v in t['votes']}==s['candidateVotes'],(k,t['votes'],s['candidateVotes'])
  scopes={z['liName'] for z in s['officialPublishedVillageScopes']}
  assert scopes and scopes.issubset(set(r['members'])),(k,scopes,r['members'])
  mapped.update(scopes)
  for x in total:total[x]+=t['statistics'][x]
  for v in t['votes']:votes[v[0]]+=v[2]
 assert mapped==set(r['members']) and total==r['statistics'] and votes==r['candidateVotes']
 assert sum(votes.values())==total['valid_votes'] and total['valid_votes']+total['invalid_votes']==total['ballots_cast']
 k=(cid,ids); origin=archive.get(k); f=formal.get(k)
 assert bool(origin)!=bool(f),k
 label=r['originalLabel']
 if origin:
  path,o=origin
  assert sorted(o['originalMembers'])==sorted(r['members']) and o['statisticsAfter']==total and o['candidateVotesControlOnly']==votes,(k, o['originalMembers'],r['members'])
  state='preserve_archive_combined' if len(r['members'])>1 else 'candidate_formal_village'
 else:
  path='formal-mountain.json'
  assert [f['nameOfficial']]==r['members'] and f['statistics']==total and dict(f['votes'])==votes
  state='already_formal'
 assert all(c in geo and geo[c]['townId']==c[:8] and geo[c]['d'] for c in r['referenceMapIds'])
 if state=='candidate_formal_village': assert len(r['referenceMapIds'])==1
 out.append({**r,'state':state,'existing':path,'officialAmendmentAltersScope':False,'mapReferenceOnly':r['referenceMapIds'] if len(r['members'])==1 else []})
cols={p:{'rows':len([z for z in out if z['state']==p]),'validVotes':sum(z['statistics']['valid_votes'] for z in out if z['state']==p),'voteCells':sum(len(z['candidateVotes']) for z in out if z['state']==p)} for p in sorted(set(z['state'] for z in out))}
assert [len(out),len(used),cols['candidate_formal_village']['rows'],cols['already_formal']['rows'],cols['preserve_archive_combined']['rows']]==[23,37,11,10,2]
for c in sorted({r['contestId'] for r in out}):
 for t in sorted({r['town'] for r in out if r['contestId']==c}):
  selected={z['station'] for r in out if r['contestId']==c and r['town']==t for z in r['stations']}
  valid=set(s['station'] for (cid,_),s in current.items() if cid==c and s['townOfficial']==t and s['statistics']['registered_voters']>0)
  assert valid<=selected,(c,t,valid-selected)
record={'schemaVersion':1,'date':'2026-11-28','countyCode':'10004','scope':'hccec-811-reviewed-amendment-do-not-split','researchPRs':[776,777,811],
'amendment':{'officialIndex':'https://web.cec.gov.tw/hccec/article/66076','officialPdf':'https://web.cec.gov.tw/api/file/907f1421-0d02-4d66-95e4-21ca17903c4b.pdf','page':1,'sha256':sha('indexed.pdf'),'scopeCountyTown':'新竹縣新埔鎮','amendedStations':sorted(amended),
 'transfers':[{'ballot':'plains','village':'文山里','from':'0250','to':'0252'},{'ballot':'mountain','village':'下寮里','from':'0257','to':'0258'}],
 'reconciliationLimit':'Applicable to listed amendment; no election-day legal boundary certification'},
'replayInputs':{p:sha(p) for p in ['hc811.json.gz','official-plains.json','official-mountain.json','archive-plains.json','archive-mountain.json','archive-mountain777.json','formal-mountain.json','reference.json']},'summary':cols,'rows':out}
Path('hc811-replayed.json').write_text(json.dumps(record,ensure_ascii=False,indent=2)+'\n')
print(cols)
