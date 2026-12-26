"""Verify the sealed notice provenance and compare actual election scope."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

NAMES=('福山里','福榮里','福華里','福愛里')
INITIAL=('福山里','福華里','福檳里','福榮里')
NOTICE=Path(__file__).with_name('fushan-legal-name-correction.json')
def read(f):
    return json.loads(f.read_text())
def sha(f):
    return hashlib.sha256(f.read_bytes()).hexdigest()
def pdf_pages(f):
    return int(re.search(r'^Pages:\s*(\d+)',subprocess.check_output(['pdfinfo',str(f)],text=True),re.M)[1])
def build(d,spec):
    for doc in spec['documents']:
        f=d/doc['file']
        assert pdf_pages(f)==doc['pages']==1
        if 'sha256' in doc: assert doc['sha256']==sha(f)
        doc['sha256']=sha(f)
    cover=re.sub(r'\s+','',subprocess.check_output(['pdftotext',str(d/'legal-cover.pdf'),'-'],text=True))
    assert '11530694300' in cover and '11432739000' in cover
    assert all(n in cover for n in set(NAMES+INITIAL))
    cec=next(t for t in read(d/'cec.json')['depts'] if t['deptName']=='左營區')
    assert cec['deptCode']=='030'
    codes={x['liName']:x['liCode'] for x in cec['lis']}
    assert '福檳里' not in codes and all(n in codes for n in NAMES)
    verified=[]
    for v in ('2024-president','2026-mayor','2026-council'):
        a,b=(read(d/f'{k}-{v}.json') for k in ('base','live'))
        names= ['福山里'] if v.startswith('2024') else list(NAMES)
        ab={}
        for src in (a,b):
            vals={}
            for row in src['units']:
                if row['townOfficial']!='左營區' or row['nameOfficial'] not in names: continue
                n=row['nameOfficial']; assert n not in vals
                assert row['statistics']['registered_voters']>=row['statistics']['ballots_cast']==row['statistics']['valid_votes']+row['statistics']['invalid_votes']
                assert row['statistics']['valid_votes']==sum(x[1] for x in row['votes'])
                if not v.startswith('2024'): assert row['cecVillageId']==codes[n] and row['cecTownId']=='030'
                vals[n]=(row['id'],row['statistics'],row['votes'])
            assert set(vals)==set(names)
            if ab: assert ab==vals
            ab=vals
        verified.extend({'dataset':v,'electionDate':a['electionDate'],'village':n,'unitId':x[0]} for n,x in sorted(ab.items()))
    return {**spec,'cecRosterSha256':sha(d/'cec.json'),'electionDateCecVillageCodes':{n:codes[n] for n in NAMES},
        'confirmedExistingUnits':verified}

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('evidence_dir',type=Path)
    p.add_argument('--from-spec',type=Path)
    a=p.parse_args();spec=read(a.from_spec or NOTICE)
    out=build(a.evidence_dir,{k:v for k,v in spec.items() if k not in ('cecRosterSha256','electionDateCecVillageCodes','confirmedExistingUnits')})
    if a.from_spec: NOTICE.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    else: assert out==spec
    print(len(out['documents']),len(out['electionDateCecVillageCodes']),len(out['confirmedExistingUnits']))
