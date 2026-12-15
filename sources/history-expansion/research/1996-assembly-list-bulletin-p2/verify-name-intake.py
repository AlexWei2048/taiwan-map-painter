"""Read-only: python verify-name-intake.py CURRENT_STAGING_JSON ORIGINAL_TWO_PAGE_PDF"""
import copy,csv,hashlib,json,sys
from pathlib import Path
d=Path(__file__).resolve().parent
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
src=json.loads((d/'source.json').read_text())['official_bulletin']
assert sha(Path(sys.argv[2]))==src['sha256'], "wrong official bulletin"
ctl=json.loads((d/'name-source-control.json').read_text())
for t in ctl: assert sha(d/t['excerpt'])==t['sha256'],t['excerpt']
p=Path(sys.argv[1]); a=json.loads(p.read_text())
assert a['date']=='1996-03-23' and a['office']=='national-assembly'
index={(g['ballot'],g['party'],c['rank']):(gi,ci,c) for gi,g in enumerate(a['groups']) for ci,c in enumerate(g['candidates'])}
assert len(index)==159 and sum(c['gender'] in ('男','女') for _,_,c in index.values())==159
rows=list(csv.DictReader((d/'candidate-comparison.csv').open()))
k=lambda t:(t['ballot'],t['nominating_party'],int(t['nomination_rank']))
assert len(rows)==len(set(map(k,rows)))==77
assert all(index[k(r)][2]['gender']==r['official_gender_as_printed'] for r in rows)
variants={k(r) for r in rows if index[k(r)][2]['name']!=r['official_name_as_printed']}
assert variants=={(v['ballot'],v['party'],v['rank']) for v in ctl}
changes=[]
for v in ctl:
 gi,ci,c=index[v['ballot'],v['party'],v['rank']]
 assert c['name']==v['current'] and c['elected'] is False and c['votes'] is None
 if v['suggested'] is None: continue
 assert v['suggested']==next(r['official_name_as_printed'] for r in rows if k(r)==(v['ballot'],v['party'],v['rank']))
 changes.append(dict(file='sources/history-expansion/national-assembly-1996-list-roster-staging.json',pointer=f'/groups/{gi}/candidates/{ci}/name',expected=c['name'],value=v['suggested'],evidenceIds=[v['id']],ballot=v['ballot'],party=v['party'],rank=v['rank']))
assert len(changes)==3
after=copy.deepcopy(a)
def resolve(root,pointer):
    for x in pointer.split('/')[1:-1]:
        root=root[int(x)] if isinstance(root,list) else root[x]
    return root
for c in changes:
    rec=resolve(after,c['pointer'])
    assert rec['name']==c['expected'] and rec['genderEvidence']['originalName']==c['value']
    rec['name']=c['value']
    assert rec['votes'] is None and rec['elected'] is False
for c in changes:
    resolve(after,c['pointer'])['name']=c['expected']
assert after==a
print(json.dumps(dict(taskId='65526f0f5eb71b59297a8402',office=a['office'],electionDate=a['date'],matchedNominationKeys=77,retainedExistingGender=77,retainedExistingNames=74,heldNames=0,changes=changes),ensure_ascii=False,indent=2))
