#!/usr/bin/env python3
"""Stage fixed #931 accepted artifact in a disposable checkout; no remote writes."""
import argparse,hashlib,io,json,zipfile
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
BASE='a6a8f572886e1294e40d779b4f78cccc66f4b680'
HEAD='e5864522caab0e0d0dd84e7743e44cb34108ce7a'
ARTIFACT=16738630260
DIGEST='2289347b4bcbe2c7947f9487007ccc49bd38ba3e2688905a58b8ddd54db13a14'
BALLOTS=('regional','plains','mountain')
EXPECTED={'regional':'f088c84b66f65be2ef74560301216e61dd767e8bc8376613f1da751c3c62763d',
          'plains':'a84c19c0a9cdd4d655f8849f909db8e21daf46e414b68a1b143097b8f15db87b',
          'mountain':'05ffd9723bd9aeae4646b6425b51e24302c6bcf18651d3f670b8ec7f4c7f91ca'}
VOTES={'regional':8988,'plains':740,'mountain':1734}
DIR=ROOT/'assets/village-precincts'
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(('blob '+str(len(b))+'\0').encode()+b).hexdigest()
def read(p):return json.loads(p.read_bytes())
def write(p,x):
    raw=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    p.write_bytes(raw);return sha(raw)
def main():
    p=argparse.ArgumentParser();p.add_argument('artifact',type=Path);a=p.parse_args()
    raw=a.artifact.read_bytes();assert sha(raw)==DIGEST
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        assert set(z.namelist())=={'verification.json',*(b+'.json' for b in BALLOTS)}
        data={n:z.read(n) for n in z.namelist()}
    v=json.loads(data['verification.json'])
    assert (v['status'],v['baseline'],v['sourcePR'],v['sourceHead'],v['productionWrites'])==('official_replay_passed_candidate_only',BASE,681,'bcb19fe664cbdad8468af4c14a695e6aae1710f0',0)
    assert (v['totalStationRows'],v['totalVoteCells'],v['statisticFields'],v['districts'],v['candidates'],v['regionalVillagesChecked'])==(2220,11462,8880,16,87,443)
    assert (v['existingStationBallotKeys'],v['overlapStationBallotKeys'])==(29804,0)
    assert all(x['representationOnly'] for x in v['workbookPdfScopeDifferences']) and len(v['workbookPdfScopeDifferences'])==19
    assert v['outputSha256']==EXPECTED
    oldpath=DIR/'2026-council-intake.json';oldraw=oldpath.read_bytes()
    assert blob(oldraw)=='08c8c418120c9eb7222749a8701c3498d39c1551'
    old=json.loads(oldraw)
    history=(ROOT/'assets/history-2026.json').read_bytes()
    assert blob(history)=='c344b7d6bafaf01405bccb5013e8aaacf993b6f4'
    shard=(ROOT/'assets/village-elections/2026-council-regional/10013.json').read_bytes()
    assert blob(shard)=='a1aa3dba6b4cc781a7b145ef6961a2c6e4125553'
    assert old['sourceArchive']==v['sourceArchive']
    assert old['historySha256']==sha(history)
    assert (old['totals']['stationRows'],old['totals']['voteCells'])==(29804,168289)
    assert {c['code'] for c in old['counties']}=={'63000','68000','67000','66000','64000','10007'}
    prior=old['held'].copy()
    county=dict(code='10013',county='屏东县',researchPR=681,sourceHead=v['sourceHead'],
        member=v['workbook']['member'],workbookSha256=v['workbook']['sha256'],packageSha256=EXPECTED,
        manifestSha256=sha(data['verification.json']),villageShardSha256=sha(shard),districts=16,
        regionalVillagesChecked=443,counts=dict(continuationRows=74,stationRows=2220,voteCells=11462),
        ballots={b:dict(stationRows=740,voteCells=VOTES[b]) for b in BALLOTS},
        primary=dict(cec='record',nccu='unchecked',taiwanvotes='unchecked'),
        sourceReview='independent_official_xls_replay_against_fixed_pdf_transcription',
        candidateArtifact=ARTIFACT,originalPdfTranscription=v['priorPDFTranscription'],
        glyphDifferences=v['workbookPdfScopeDifferences'],townSubtotals=99)
    for b in BALLOTS:
        f,=[x for x in old['files'] if x['ballot']==b];path=ROOT/f['file']
        assert sha(path.read_bytes())==f['sha256']
        layer=read(path);rows=layer['stations']
        assert len(rows)==f['stationRows'] and sum(len(x['votes']) for x in rows)==f['voteCells']
        assert all(x['countyCode']!='10013' for x in rows)
        assert sha(data[b+'.json'])==EXPECTED[b]
        cand=json.loads(data[b+'.json'])
        assert (cand['status'],cand['date'],cand['countyCode'],cand['ballot'],cand['sourcePR'],cand['sourceHead'])==('candidate_not_production','2026-11-28','10013',b,681,v['sourceHead'])
        assert cand['sourceWorkbook']==county['member'] and cand['workbookSha256']==county['workbookSha256']
        new=cand['stations']
        assert len(new)==740 and sum(len(x['votes']) for x in new)==VOTES[b]
        assert all(x['countyCode']=='10013' and ((x['unitId'] is not None)==(b=='regional')) for x in new)
        assert len({(x['countyCode'],x['contestId'],x['station']) for x in rows+new})==len(rows)+len(new)
        assert len({x['station'] for x in new})==740
        layer['stations']=rows+new
        layer['source']['counties'].append({k:county[k] for k in ('code','researchPR','sourceHead','member','workbookSha256','packageSha256')})
        layer['coverage']='seven_counties_only; regional_taichung_d4_excluded; special_ballots_no_village_allocation'
        f['sha256']=write(path,layer);f['stationRows']+=740;f['voteCells']+=VOTES[b]
        assert read(path)['stations'][:len(rows)]==rows
    old['priorRelease']={'pr':907,'merge':BASE,'voteCells':168289,'stationRows':29804,'note':'data baseline at latest verified main; #907 origin'}
    old['priorReleaseManifestSha256']=sha(oldraw)
    old['baselineMain']=BASE;old['counties'].append(county)
    for k,n in county['counts'].items():old['totals'][k]+=n
    old['regionalMappedUnitsChecked']+=443
    old['newPrecinctVoteCells']=11462;old['newPrecinctStationRows']=2220
    old['candidateAcceptance']={'pr':931,'head':HEAD,'run':49261131030,'artifact':ARTIFACT,'artifactSha256':DIGEST}
    assert old['held']==prior
    assert (old['totals']['stationRows'],old['totals']['voteCells'],old['totals']['continuationRows'])==(32024,179751,614)
    write(oldpath,old)
    print(json.dumps({'stagedVoteCells':11462,'stagedStationBallotRows':2220,'oldVoteCellsUnchanged':168289,'totalVoteCells':179751,'productionWrites':0}))
if __name__=='__main__':main()
