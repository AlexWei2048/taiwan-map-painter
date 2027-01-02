"""Replay the frozen press/village name comparison only; no production or queue mutations."""
import csv, gzip, hashlib, json, collections, argparse
from pathlib import Path
R='sources/history-expansion/research/'
FIRST=R+'1992-penghu-legislative-stations-first/evidence.json'
SECOND=R+'1992-penghu-legislative-stations-second/evidence.json'
MAG=R+'1992-penghu-legislative-roads-bridges/'
ASSET='assets/village-elections/1992-legislative-regional/10016.json'
CORE='reports/backfill-task-library.json'
VQUEUE='reports/village-backfill-queue.json'
TASKS={'88a359c4d2ec3854881108bd','91ee6145be534902cdd9df9e','b957bf9e8ab5a78bda843dcc'}
def canonical(x): return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':')).encode()
def sha(x):return hashlib.sha256(x).hexdigest()
def replay(root):
 def raw(p): return (root/p).read_bytes()
 def read(p):return json.loads(raw(p))
 first,second,formal=read(FIRST),read(SECOND),read(ASSET)
 press=json.loads(gzip.decompress(raw(MAG+'press-scope-review.json.gz')))
 magmeta=read(MAG+'evidence.json')
 assert first['source']['sha256']==second['source']['sha256']==press['source']['newspaper']['sha256']
 assert magmeta['source']['sha256']==press['source']['magazine']['sha256']
 prior={r['station']:r for r in first['stations']+second['stations']}
 assert sorted(prior)==list(range(1,108))
 fix=second['staged_prior']['revision']; assert (fix['station'],fix['candidate_number'],fix['old_transcription'],fix['new_transcription'])==(66,3,22,21)
 assert prior[66]['votes'][2]==22; prior[66]['votes'][2]=21
 rows={int(r[0]):(r[1],r[2],list(map(int,r[3:]))) for r in list(csv.reader((root/(MAG+'station-comparison.csv')).open()))[1:]}
 assert sorted(rows)==list(range(1,108))
 cand=[c['id'] for c in formal['candidates']]
 assert [int(c['number']) for c in formal['candidates']]==[1,2,3]
 assert len(press['cells'])==321
 seen=set(); groups=collections.defaultdict(lambda:{'stationIds':set(),'newspaper':[0,0,0],'magazine':[0,0,0]})
 for cell in press['cells']:
  n=cell['station']; i=cell['ballotNumber']-1; key=(cell['townOriginal'],cell['printedVillageLabel'])
  assert (n,i) not in seen; seen.add((n,i)); assert cell['candidateId']==cand[i]
  assert key==(prior[n]['town'],prior[n]['village_label'])==rows[n][:2]
  assert prior[n]['votes'][i]==cell['newspaperVotes'] and rows[n][2][i]==cell['magazineVotes']
  g=groups[key]; g['stationIds'].add(n)
  for source in ['newspaper','magazine']:g[source][i]+=cell[source+'Votes']
 assert len(seen)==321 and len(groups)==97
 units={(u['townOfficial'],u['nameOfficial']):u for u in formal['units']}
 assert len(units)==97 and all(u['unitType']=='village' and u['sourceCode'] is None for u in units.values())
 statkeys=['registered_voters','ballots_cast','valid_votes','invalid_votes']
 town=collections.defaultdict(lambda:([0,0,0],[0,0,0,0]))
 for (t,n),u in units.items():
  votes=[dict(u['votes'])[c] for c in cand]; stats=[u['statistics'][k] for k in statkeys]
  assert sum(votes)==stats[2] and stats[1]==stats[2]+stats[3]
  for i,v in enumerate(votes):town[t][0][i]+=v
  for i,v in enumerate(stats):town[t][1][i]+=v
 assert {k:list(v) for k,v in town.items()}==press['officialTownControls']
 assert [sum(t[0][i] for t in town.values()) for i in range(3)]==[19108,20641,4644]
 assert [sum(t[1][i] for t in town.values()) for i in range(4)]==press['countyRegisteredCastValidInvalid']
 result=[]; diffs=[]
 for (t,n),g in sorted(groups.items()):
  g={**g,'stationIds':sorted(g['stationIds']),'townOriginal':t,'printedVillageLabel':n}
  u=units.get((t,n)); g['exactPrintedNameMatch']=u is not None
  if u:
   votes=[dict(u['votes'])[c] for c in cand]
   g.update(formalUnitId=u['id'],formalVillageVotes=votes)
   for s in ['newspaper','magazine']:
    g[s+'MinusFormal']=[a-b for a,b in zip(g[s],votes)]
    diffs.extend([t,n,i+1,s,a-b] for i,(a,b) in enumerate(zip(g[s],votes)) if a!=b)
  result.append(g)
 assert set(groups)-set(units)=={('馬公市','嵵裡里'),('湖西鄉','菓葉村')}
 assert set(units)-set(groups)=={('馬公市','時裡里'),('湖西鄉','果葉村')}
 assert sorted(diffs)==sorted([['馬公市','西文里',1,'magazine',27],['湖西鄉','南寮村',2,'newspaper',1],['湖西鄉','南寮村',2,'magazine',1]])
 core=sorted([t for t in read(CORE)['records'] if t['taskId'] in TASKS],key=lambda t:t['taskId'])
 assert len(core)==3
 village=sorted([t for t in read(VQUEUE)['tasks'] if t['id'].startswith('village:1992-legislative-') and ':10016' in t['id']],key=lambda t:t['id'])
 assert len(village)==8
 regional=[t for t in village if t['id'].startswith('village:1992-legislative-regional:10016:')]
 counts=collections.Counter(f for t in regional for x in t.get('unitGaps',[]) for f in x[2])
 assert counts=={'official_village_code':97,'reference_geometry_match':3}
 return {'groups':result,'differences':diffs,'candidateIds':cand,'counts':{'stations':107,'originalCandidateCellsEach':321,'formalUnits':97,'formalVoteCells':291,'formalStatisticCells':388,'exactPrintedNameGroups':95,'heldNames':2,'comparisonCellsPerPressSource':285,'newspaperExactCells':284,'magazineExactCells':283},'countyFormalVotes':[19108,20641,4644],'countyFormalStats':press['countyRegisteredCastValidInvalid'],'coreTaskIds':[t['taskId'] for t in core],'villageTaskIds':[t['id'] for t in village],'regionalUnitGaps':dict(counts),'geometryGapUnits':[x for t in regional for x in t['unitGaps'] if 'reference_geometry_match' in x[2]],'scopeTaskObjectSha256':sha(canonical({'core':core,'village':village})),'sourceSha256':{p:sha(raw(p)) for p in [FIRST,SECOND,MAG+'evidence.json',MAG+'station-comparison.csv',MAG+'press-scope-review.json.gz',ASSET]}}
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('--write',type=Path);a=p.parse_args()
 result=replay(a.root)
 if a.write:a.write.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
 else:
  saved=json.loads(Path(__file__).with_name('evidence.json').read_text())
  assert result==saved['replay']
 print('107×3 press fields each; 97 formal villages; 95 exact-label groups; 2 held names; 284/285 newspaper, 283/285 magazine. All 3 core and 8 village tasks retained.')
