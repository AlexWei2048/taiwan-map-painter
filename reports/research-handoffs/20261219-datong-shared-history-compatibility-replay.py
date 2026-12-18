import hashlib,json,copy
from pathlib import Path
sha=lambda b:hashlib.sha256(b).hexdigest()
b=Path('yilan-history.json').read_bytes()
a=Path('/tmp/island-392-dryrun/assets/history-2026.json').read_bytes()
B,A=json.loads(b),json.loads(a)
H0,H1=sha(b),sha(a)
key='township:10002:10002110'
assert B.keys()==A.keys()
for k in B:
    if k not in ('contests','candidacies','rows','provenance'): assert B[k]==A[k],k
def dset(x,scope):
    ids={c['contest_id'] for c in x['contests'] if scope(c)}
    cs=[c for c in x['candidacies'] if c['contest_id'] in ids]
    cid={c['candidate_id'] for c in cs}
    return ([c for c in x['contests'] if c['contest_id'] in ids],cs,[r for r in x['rows'] if r.get('candidateId') in cid])
scopes={
 '2026-mayor-five-city-intake.json':lambda c:c['contest_id'] in {f'mayor:{a}' for a in ('63000','64000','66000','67000','68000')},
 '2026-miaoli-executive-intake.json':lambda c:c['contest_id']=='mayor:10005' or c['contest_id'].startswith('township:10005:'),
 '2026-council-intake.json':lambda c:c['contest_id'].startswith('council:')
}
res={}
for name,scope in scopes.items():
    path=Path('datong-shared')/name
    m=json.loads(path.read_bytes())
    assert m['historySha256']==H0
    xyz=dset(B,scope)
    assert xyz==dset(A,scope)
    assert not any(c['contest_id']==key for c in xyz[0])
    res[name]={"same_contest_records":len(xyz[0]),"same_candidate_records":len(xyz[1]),"same_presentation_rows":len(xyz[2]),"previous_snapshot":H0,"next_snapshot_candidate":H1,"candidate_metadata_only":True}
only={c['contest_id'] for c,d in zip(B['contests'],A['contests']) if c!=d}
assert only=={key}
assert len([1 for c,d in zip(B['candidacies'],A['candidacies']) if c!=d])==2
assert len([1 for c,d in zip(B['rows'],A['rows']) if c!=d])==2
print(json.dumps(res,ensure_ascii=False,indent=2))
