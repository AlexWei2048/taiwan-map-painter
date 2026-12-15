#!/usr/bin/env python3
"""Convert verified candidate artifacts into separately scoped station archive files."""
import json, hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
out=ROOT/'artifacts/miaoli-station-preflight'
target=ROOT/'assets/village-precincts'
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
def write(p,x):
    p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
receipt=json.loads((out/'receipt.json').read_bytes())
assert receipt['state']=='values_verified_loader_or_target_not_yet_approved'
manifest=dict(schemaVersion=1,countyCode='10005',date='2026-11-28',baselineMain=receipt['baselineMain'],historySha256=receipt['baselineInputs']['history']['sha256'],candidateAcceptance={'run':49490547255,'artifact':16854878196,'receiptSha256':sha(out/'receipt.json')},primary={'cec':'record','nccu':'unchecked','taiwanvotes':'unchecked'},groups={},newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0)
for r in receipt['results']:
    office=r['office'];source=out/r['file'];assert sha(source)==r['sha256']
    data=json.loads(source.read_bytes());assert data['status']=='verified_candidate_not_published';data['status']='station_archive'
    p=target/f'2026-{office}-regional-miaoli.json';assert not p.exists(),p;write(p,data)
    manifest['groups'][office]={'file':str(p.relative_to(ROOT)),'sha256':sha(p),'candidateSha256':r['sha256'],'stationRows':r['stations'],'voteCells':r['candidateVoteCells'],'statisticsFields':r['statisticFields'],'registeredVoterControlsAlreadyArchived':r['registeredVoterControlsAlreadyArchivedInPr692'],'sourcePRs':[731,732 if office=='mayor' else 734]}
p=target/'2026-miaoli-executive-intake.json';assert not p.exists();write(p,manifest)
