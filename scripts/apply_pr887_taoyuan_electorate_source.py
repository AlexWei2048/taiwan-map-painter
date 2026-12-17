"""Update only the cited source of the already-verified 2026 Taoyuan District electorate."""
import argparse
import copy
import hashlib
import json
from pathlib import Path

CONTEST='township:64000:64000370'
EXPECTED_OLD_SHA='e674ec410d4998676ae6c9d205e22f7574f49e3a5b8f0dfca38377bff5e5be92'
EXPECTED_NEW_SHA='5b0b2f3990133997c73310325722e64e0a32b410b8fba90f5f6949b09c235f60'
def sha(b): return hashlib.sha256(b).hexdigest()
def block(x):
    return ('      "registered_voters_source": '+json.dumps(x,ensure_ascii=False,indent=2).replace('\n','\n      ')).encode()
def build(raw,avail,proof):
    assert proof['contestId']==CONTEST and proof['target']=='assets/history-2026.json'
    old,new=proof['old'],proof['replacement']
    assert old['kind']=='unique_residual' and old['pendingDirectTable'] is True
    assert new['sourceSha256']=='20756234220a7c04848b9054159cd8757dbf037aa566bfb1fe534915495589c3'
    assert new['corroboration']['workbookSha256']=='520c83c2b1ba90aab8fa17f4ba009298725d215f7e259d00cf75682946d3e11c'
    assert new['corroboration']['sheet']=='桃源區' and new['corroboration']['cell']=='N6'
    current=sha(raw); assert current in (EXPECTED_OLD_SHA,EXPECTED_NEW_SHA)
    manifest=json.loads(avail); assert manifest['sha256']==current
    snapshot=json.loads(raw)
    row,=[r for r in snapshot['contests'] if r['contest_id']==CONTEST]
    fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
    assert [row[k] for k in fields]==[3377,2726,2691,35] and row['registered_voters_male']+row['registered_voters_female']==3377
    if current==EXPECTED_NEW_SHA:
        assert row['registered_voters_source']==new
        return raw,avail
    assert row['registered_voters_source']==old and raw.count(block(old))==1
    row['registered_voters_source']=new
    proposed=raw.replace(block(old),block(new),1)
    assert json.loads(proposed)==snapshot and sha(proposed)==EXPECTED_NEW_SHA
    assert avail.count(current.encode())==1
    available=avail.replace(current.encode(),EXPECTED_NEW_SHA.encode(),1)
    assert json.loads(available)==dict(manifest,sha256=EXPECTED_NEW_SHA)
    return proposed,available

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('root',type=Path)
    p.add_argument('proof',type=Path)
    p.add_argument('--write',action='store_true')
    args=p.parse_args()
    a=args.root/'assets/history-2026.json'
    b=args.root/'assets/history-2026-availability.json'
    originalA,originalB=a.read_bytes(),b.read_bytes()
    nextA,nextB=build(originalA,originalB,json.loads(args.proof.read_bytes()))
    if args.write:
        if nextA!=originalA:a.write_bytes(nextA)
        if nextB!=originalB:b.write_bytes(nextB)
    print('Reviewed provenance only; numeric data unchanged. Snapshot SHA-256',sha(nextA))
