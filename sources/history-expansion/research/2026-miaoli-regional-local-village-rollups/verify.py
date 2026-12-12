"""verify.py SCOPE STATS TOWNSHIP COUNCIL MAIN [--write]"""
import collections as C,csv,gzip,hashlib,io,json,pathlib,sys
HERE=pathlib.Path(__file__).resolve().parent
files=[pathlib.Path(p) for p in sys.argv[1:6]]
scope={r['station']:r for r in json.loads(files[0].read_bytes())}
assert set(scope)=={f'{n:04}' for n in range(1,509)}
def read(p): return csv.DictReader(io.StringIO(gzip.decompress(p.read_bytes()).decode()))
main=json.loads(files[4].read_bytes())
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
out={}; proof={}
for office,path in zip(('township','council'),files[2:4]):
 stat={}; grouped=C.defaultdict(C.Counter); cont=C.defaultdict(C.Counter); groups=C.Counter(); town_name={}; votes=C.defaultdict(C.Counter); info={}
 for r in read(files[1]):
  if (r['office'],r['ballot'],r['county_code'])!=(office,'regional','10005'): continue
  s=r['station']; assert s not in stat and scope[s]['town']==r['town_name']
  k=(r['district_id'],r['town_code'],scope[s]['village']); info[s]=k; town_name[r['town_code']]=r['town_name']
  data={f:int(r[f]) for f in fields}
  assert data['registered_voters']>=data['ballots_cast']==data['valid_votes']+data['invalid_votes']
  stat[s]=data['valid_votes']; grouped[k].update(data);cont[k[0]].update(data);groups[k]+=1
 assert set(stat)==set(scope)
 for r in read(path):
  s=r['station']; k=info[s]; assert (r['office'],r['ballot'],r['county_code'],r['district_id'],r['town_code'],r['town_name'])==(office,'regional','10005',k[0],k[1],town_name[k[1]])
  cid=r['candidate_id']; assert cid not in votes[s]; votes[s][cid]=int(r['votes'])
 assert set(votes)==set(scope)
 for s,k in info.items():
  assert sum(votes[s].values())==stat[s]
  grouped[k].update(votes[s]); cont[k[0]].update(votes[s])
 refs={r['contest_id']:r for r in main['contests'] if r['contest_id'] in cont}
 assert len(refs)==len(cont)==(18 if office=='township' else 6)
 for d,r in refs.items(): assert all(cont[d][f]==r[f] for f in fields),(d,cont[d],r)
 candidate_refs={r['candidateId']:r['votes'] for r in main['rows'] if r.get('type')==office and r.get('level')==('district' if office=='council' else 'town') and r['candidateId'].rsplit(':',1)[0] in cont}
 candidate_sums={c:v for g in cont.values() for c,v in g.items() if c not in fields}
 assert candidate_sums==candidate_refs,(len(candidate_sums),len(candidate_refs))
 rows=[dict(election_date='2026-11-28',office=office,ballot='regional',county_code='10005',contest_id=d,town_code=t,town_name=town_name[t],village=v,stations=groups[d,t,v],statistics={f:r[f] for f in fields},candidate_votes={c:n for c,n in sorted(r.items()) if c not in fields}) for (d,t,v),r in sorted(grouped.items())]
 assert len(rows)==277 and all(sum(r['candidate_votes'].values())==r['statistics']['valid_votes'] for r in rows)
 out[f'{office}-village-rollup.json']=rows
 proof[office]=dict(villages=len(rows),stations=len(stat),contests=len(cont),candidate_vote_cells=sum(len(r['candidate_votes']) for r in rows),candidate_matches=len(candidate_refs),valid_votes=sum(stat.values()))
out['crosscheck.json']=dict(result=proof,inputs=[hashlib.sha256(p.read_bytes()).hexdigest() for p in files])
for f,obj in out.items():
 b=(json.dumps(obj,ensure_ascii=False,indent=2)+'\n').encode()
 if '--write' in sys.argv: (HERE/f).write_bytes(b)
 else: assert (HERE/f).read_bytes()==b
print('PASS',proof)
