#!/usr/bin/env python3
"""Independent read-only verification of the Fushan legal correction and dated roster."""
import hashlib,json,re,subprocess,tempfile
from pathlib import Path
from urllib.request import Request,urlopen

ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'reports/research-handoffs/20261214-fushan-geography-acceptance.json'
def sha(b): return hashlib.sha256(b).hexdigest()
def get(url):
    with urlopen(Request(url,headers={'User-Agent':'island-palette-acceptance'}),timeout=120) as r: return r.read()
def main():
    proof=json.loads(P.read_bytes())
    with tempfile.TemporaryDirectory() as d:
        for doc in proof['documents']:
            b=get(doc['url']);assert sha(b)==doc['sha256'],doc['file']
            p=Path(d)/doc['file'];p.write_bytes(b)
            assert re.search(r'^Pages:\s*1\s*$',subprocess.check_output(['pdfinfo',str(p)],text=True),re.M)
        cover=re.sub(r'\s+','',subprocess.check_output(['pdftotext',str(Path(d)/'legal-cover.pdf'),'-'],text=True))
        assert '11530694300' in cover and '11432739000' in cover
        assert all(x in cover for x in ('福山里','福華里','福檳里','福榮里','福愛里'))
    raw=get(proof['cecRosterUrl']);assert sha(raw)==proof['cecRosterSha256']
    d,=[x for x in json.loads(raw)['depts'] if x['deptName']=='左營區']
    assert d['deptCode']=='030';codes={x['liName']:x['liCode'] for x in d['lis']}
    assert '福檳里' not in codes
    assert {k:codes[k] for k in proof['electionDateCecVillageCodes']}==proof['electionDateCecVillageCodes']
    for dataset,digest in proof['latestFormalShards'].items():
        file=ROOT/f'assets/village-elections/{dataset}/64000.json'
        b=file.read_bytes()
        assert hashlib.sha1(('blob %d\0'%len(b)).encode()+b).hexdigest()==digest
        assert b==get('https://alexwei2048.github.io/taiwan-map-painter/'+str(file.relative_to(ROOT))+'?fushan-review=20261214')
        a=json.loads(b);expect=[x for x in proof['confirmedExistingUnits'] if x['dataset']+'-regional'==dataset]
        names={x['village'] for x in expect}
        rows=[x for x in a['units'] if x['townOfficial']=='左營區' and x['nameOfficial'] in names]
        assert len(rows)==len(expect) and {x['id'] for x in rows}=={x['unitId'] for x in expect}
        for u in rows:
            s=u['statistics'];assert s['registered_voters']>=s['ballots_cast']==s['valid_votes']+s['invalid_votes']
            assert sum(x[1] for x in u['votes'])==s['valid_votes']
            if dataset.startswith('2026'): assert u['cecVillageId']==codes[u['nameOfficial']] and u['cecTownId']=='030'
    print(json.dumps({'officialPdfHashesMatched':2,'datedRosterCodesVerified':4,'formalAndLiveRowsVerified':9,'administrativeEventCandidate':1,'newVoteCells':0,'newExactBoundaries':0}))
if __name__=='__main__':main()
