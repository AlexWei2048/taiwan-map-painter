#!/usr/bin/env python3
"""Stage accepted #934 New Taipei artifact against the newly merged seven-county baseline.
Runs in disposable checkout only. No remote writes or village allocation.
"""
import argparse,hashlib,io,json,zipfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
BASE='081665fe7e27d58bc40e08ab5429a72a57e1de1e'
REPLAY_BASE='24d692016fd23dcbdc8fb61d6ed9e1ff080b778d'
HEAD='22fcdcc8d3d7ae3bbe398d3884c5ef05f91ba7e5'
ARTIFACT=16739736505
DIGEST='41a398e9748099b7c593f2caf8002ef0454fb1a2e9be89f2b924d916ef53e4bd'
BALLOTS=('regional','plains','mountain')
EXPECTED={'regional':'eca66847035467f8b8a2e91b985a23acd8aaa71de957f5d93274cf43e4220cdc',
          'plains':'5d125138d96fa4b555a8a0c3a4c3e3b3b8956b9324ff5f38579976fb1ae82adf',
          'mountain':'3c243b1eb86a2f08a96a26c5099b4822b6ca7fef155bcdba342fff22160196cc'}
VOTES={'regional':28217,'plains':19096,'mountain':16368}
DIR=ROOT/'assets/village-precincts'
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(('blob '+str(len(b))+'\0').encode()+b).hexdigest()
def read(p):return json.loads(p.read_bytes())
def write(p,x):
    b=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    p.write_bytes(b);return sha(b)
def main():
    p=argparse.ArgumentParser();p.add_argument('artifact',type=Path);a=p.parse_args()
    raw=a.artifact.read_bytes();assert sha(raw)==DIGEST
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        assert set(z.namelist())=={'verification.json',*(b+'.json' for b in BALLOTS)}
        data={n:z.read(n) for n in z.namelist()}
    v=json.loads(data['verification.json'])
    assert (v['status'],v['baseline'],v['sourcePRs'],v['productionWrites'])==('official_replay_passed_candidate_only',REPLAY_BASE,[675,677,678],0)
    assert (v['totalStationRows'],v['totalVoteCells'],v['statisticsFields'],v['districts'],v['candidates'],v['regionalVillagesChecked'])==(8184,63681,32736,13,111,1039)
    assert (v['existingStationBallotKeys'],v['overlapStationBallotKeys'])==(29804,0)
    assert len(v['workbookPdfScopeDifferences'])==22 and all(x['representationOnly'] for x in v['workbookPdfScopeDifferences'])
    assert v['outputSha256']==EXPECTED
    oldpath=DIR/'2026-council-intake.json';oldraw=oldpath.read_bytes()
    assert blob(oldraw)=='88cf7d00debd6e0e9cba61fb0d025f7de1e9e660'
    old=json.loads(oldraw)
    history=(ROOT/'assets/history-2026.json').read_bytes()
    assert blob(history)=='c344b7d6bafaf01405bccb5013e8aaacf993b6f4'
    shard=(ROOT/'assets/village-elections/2026-council-regional/65000.json').read_bytes()
    assert blob(shard)=='01b5afb63b289fc7c61764a3d4dcd8b5850c76f6'
    assert old['sourceArchive']==v['sourceArchive'] and old['historySha256']==sha(history)
    assert (old['totals']['stationRows'],old['totals']['voteCells'])==(32024,179751)
    assert {c['code'] for c in old['counties']}=={'63000','68000','67000','66000','64000','10007','10013'}
    prior=old['held'].copy()
    county=dict(code='65000',county='新北市',researchPR=677,researchPRs=[675,677,678],sourceHead='72a323d3f1634348faf6a5d79ccfaa1a9ef5bd01',
        sourceHeads={'677':'72a323d3f1634348faf6a5d79ccfaa1a9ef5bd01','678':'b2b4e4339fa23909cfcd9ca32a2e5f7bc15f85c3','675':'archived_wulai_blob_c14d09b8a8c44508d026e702a328b1318edf1a63'},
        member=v['workbook']['member'],workbookSha256=v['workbook']['sha256'],packageSha256=EXPECTED,
        manifestSha256=sha(data['verification.json']),villageShardSha256=sha(shard),districts=13,
        regionalVillagesChecked=1039,counts=dict(continuationRows=91,stationRows=8184,voteCells=63681),
        ballots={b:dict(stationRows=2728,voteCells=VOTES[b]) for b in BALLOTS},
        primary=dict(cec='record',nccu='unchecked',taiwanvotes='unchecked'),
        sourceReview='independent_official_xls_replay_against_fixed_pdf_transcriptions',
        candidateArtifact=ARTIFACT,originalPdfTranscriptions=v['originalPDFTranscriptions'],
        glyphDifferences=v['workbookPdfScopeDifferences'],townSubtotals=87)
    for b in BALLOTS:
        f,=[x for x in old['files'] if x['ballot']==b];path=ROOT/f['file']
        assert sha(path.read_bytes())==f['sha256']
        layer=read(path);rows=layer['stations']
        assert len(rows)==f['stationRows'] and sum(len(x['votes']) for x in rows)==f['voteCells']
        assert all(x['countyCode']!='65000' for x in rows)
        assert sha(data[b+'.json'])==EXPECTED[b]
        c=json.loads(data[b+'.json'])
        assert (c['status'],c['date'],c['countyCode'],c['ballot'],c['sourcePRs'])==('candidate_not_production','2026-11-28','65000',b,[675,677,678])
        assert c['sourceWorkbook']==county['member'] and c['workbookSha256']==county['workbookSha256']
        new=c['stations']
        assert len(new)==2728 and sum(len(x['votes']) for x in new)==VOTES[b]
        assert all(x['countyCode']=='65000' and ((x['unitId'] is not None)==(b=='regional')) for x in new)
        assert len({(x['countyCode'],x['contestId'],x['station']) for x in rows+new})==len(rows)+len(new)
        assert len({x['station'] for x in new})==2728
        layer['stations']=rows+new
        layer['source']['counties'].append({k:county[k] for k in ('code','researchPR','sourceHead','member','workbookSha256','packageSha256')})
        layer['coverage']='eight_counties_only; regional_taichung_d4_excluded; special_ballots_no_village_allocation'
        f['sha256']=write(path,layer);f['stationRows']+=2728;f['voteCells']+=VOTES[b]
        assert read(path)['stations'][:len(rows)]==rows
    old['priorRelease']={'pr':933,'merge':BASE,'voteCells':179751,'stationRows':32024}
    old['priorReleaseManifestSha256']=sha(oldraw)
    old['baselineMain']=BASE;old['counties'].append(county)
    for k,n in county['counts'].items():old['totals'][k]+=n
    old['regionalMappedUnitsChecked']+=1039
    old['newPrecinctVoteCells']=63681;old['newPrecinctStationRows']=8184
    old['candidateAcceptance']={'pr':934,'head':HEAD,'run':49264579082,'artifact':ARTIFACT,'artifactSha256':DIGEST}
    assert old['held']==prior
    assert (old['totals']['stationRows'],old['totals']['voteCells'],old['totals']['continuationRows'])==(40208,243432,705)
    write(oldpath,old)
    print(json.dumps({'stagedVoteCells':63681,'stagedStationBallotRows':8184,'oldVoteCellsUnchanged':179751,'totalVoteCells':243432,'productionWrites':0}))
if __name__=='__main__':main()
