#!/usr/bin/env python3
"""Stage two already independently replayed candidate artifacts on a disposable checkout.
No remote writes; all outputs re-audited before promotion. Do not run against a different data baseline.
"""
import argparse,csv,gzip,hashlib,io,json,re,zipfile
from pathlib import Path
from collections import Counter
ROOT=Path(__file__).resolve().parents[1]
DATE='2026-11-28'
BASE='45cc1b825c298e40649c4dead1d0473e5d9d07f0'
ZIP_SHA='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
BALLOTS=('regional','plains','mountain')
FIELDS=('valid_votes','invalid_votes','ballots_cast','registered_voters')
DIR=ROOT/'assets/village-precincts'
def sha(raw):return hashlib.sha256(raw).hexdigest()
def read(p):return json.loads(p.read_bytes())
def write(p,x):
    raw=(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    p.write_bytes(raw);return sha(raw)
def archive(path,digest):
    raw=path.read_bytes();assert sha(raw)==digest,path
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        result={}
        for n in z.namelist():
            assert not n.startswith('/') and '..' not in Path(n).parts,n
            if n.endswith('/'):continue
            name=Path(n).name
            assert name not in result,name
            result[name]=z.read(n)
    return result
def csvrows(raw):return list(csv.DictReader(io.StringIO(gzip.decompress(raw).decode('utf-8-sig'))))
def unique(rows,key):
    result={}
    for x in rows:
        k=key(x);assert k not in result,k
        result[k]=x
    return result
def col(n):
    assert n>0
    s=''
    while n:
        n,m=divmod(n-1,26);s=chr(65+m)+s
    return s
def main():
    p=argparse.ArgumentParser()
    p.add_argument('changhua',type=Path);p.add_argument('mayor',type=Path)
    a=p.parse_args()
    c=archive(a.changhua,'18f9273a51104b1a7459cebd67379f6394c565054dcc4ad5641acdf452bd0f21')
    m=archive(a.mayor,'2323cfea8f98363cbf0263f5e86ae9752349eb7f50270f9baf5b1f744efc4330')
    cr=json.loads(c['verification.json']);mr=json.loads(m['five-mayor-replay.json'])
    assert cr['status']=='official_replay_passed_candidate_only' and cr['baseline']==BASE and cr['productionWrites']==0
    assert cr['existingStationBallotKeys']==26543 and cr['overlapStationBallotKeys']==0
    cp=cr['report'];assert (cp['code'],cp['researchPR'],cp['sourceHead'])==('10007',821,'4793dc3ee0e532d8a664dcc22901e718db3fa3bb')
    assert cp['counts']==dict(continuationRows=180,stationRows=3261,voteCells=22228)
    assert mr['baseline']==BASE and mr['productionWrites']==0 and mr['independentReplayHead']=='6b381dcf1897e5ab4a163411275b1beb94b99140'
    assert mr['totals']==dict(stations=8901,villagesReconciled=3153,townsReconciled=129,candidateCells=36335)
    assert cr['sourceArchive']['sha256']==mr['officialZip']['sha256']==ZIP_SHA
    history=ROOT/'assets/history-2026.json'
    assert sha(history.read_bytes())=='22122c3afa097293f7f1a5801449cdd00035d627d48695d1b0183f7d1063e7db'
    oldpath=DIR/'2026-council-intake.json';old=read(oldpath)
    assert old['totals']['voteCells']==146061 and old['totals']['stationRows']==26543
    assert old['sourceArchive']['sha256']==ZIP_SHA and old['historySha256']==sha(history.read_bytes())
    assert {x['code'] for x in old['counties']}=={'63000','64000','66000','67000','68000'}
    expected={'regional':'acc9c00b919695d808ccce8747890c2145ea90344f754929ceea3f39974ffad0','plains':'3b83f8ff79888e14524685b17b24b0dd4ce4b110041df0e25fd4455c3bf1125a','mountain':'fee445adb57e07c2e6792416675ad1ff65fe1ce6a64e0443b649bf8346162854'}
    original_manifest=sha(oldpath.read_bytes())
    for b in BALLOTS:
        f,=[x for x in old['files'] if x['ballot']==b];path=ROOT/f['file']
        assert sha(path.read_bytes())==f['sha256']==expected[b]
        layer=read(path);rows=layer['stations'];cand=json.loads(c[b+'.json'])
        assert (cand['status'],cand['date'],cand['countyCode'],cand['ballot'],cand['sourcePR'],cand['sourceHead'])==('candidate_not_production',DATE,'10007',b,821,cp['sourceHead'])
        assert cand['workbookSha256']==cp['workbookSha256'] and cand['sourceWorkbook']==cp['member']
        new=cand['stations'];assert len(new)==1087 and all(x['countyCode']=='10007' for x in new)
        assert len(unique(rows+new,lambda x:(x['countyCode'],x['contestId'],x['station'])))==len(rows)+len(new)
        assert all((x['unitId'] is not None)==(b=='regional') for x in new)
        layer['stations']=rows+new
        layer['source']['counties'].append({k:cp[k] for k in ('code','researchPR','sourceHead','member','workbookSha256','packageSha256')})
        layer['coverage']='six_counties_only; regional_taichung_d4_excluded; special_ballots_no_village_allocation'
        f['sha256']=write(path,layer);f['stationRows']+=len(new);f['voteCells']+=sum(len(x['votes']) for x in new)
        assert read(path)['stations'][:len(rows)]==rows
    old['priorRelease']={'pr':905,'merge':BASE,'voteCells':146061,'stationRows':26543,'liveRun':49197899409}
    old['priorReleaseManifestSha256']=original_manifest
    old['baselineMain']=BASE;old['counties'].append(cp)
    for k,v in cp['counts'].items():old['totals'][k]=old['totals'].get(k,0)+v
    old['regionalMappedUnitsChecked']+=591
    old['newPrecinctVoteCells']=22228;old['newPrecinctStationRows']=3261
    old['candidateAcceptance']={'pr':908,'head':'1b6aa54e35d9d39f3db94946130fe8a6abf67d2b','run':49199825032,'artifact':16712430294}
    assert old['totals']['voteCells']==168289 and old['totals']['stationRows']==29804
    assert old['held']['voteCells']==1440 and old['held']['stationRows']==160
    write(oldpath,old)
    codes={'63000','64000','66000','67000','68000'}
    prior=read(ROOT/'reports/village-precinct-intake.json')
    assert not any(x['id'].startswith('2026-mayor') for x in prior['datasets'])
    prior=read(ROOT/'reports/village-2026-precincts.json')
    assert not any(x['office']=='mayor' and x['code'] in codes for x in prior['batches'])
    assert set(mr['cities'])==codes
    output=[];groups={}
    for code,meta in sorted(mr['cities'].items()):
        shard=ROOT/f'assets/village-elections/2026-mayor-regional/{code}.json'
        assert sha(shard.read_bytes())==meta['villageBaselineSha256']
        for k in ('votes','controls'):
            item=meta[k];assert sha(m[item['path']])==item['sha256']
        controls=unique(csvrows(m[meta['controls']['path']]),lambda x:x['station'])
        rawvotes=csvrows(m[meta['votes']['path']]);votes={}
        for x in rawvotes:
            assert (x['county_code'],x['election_date'],x['office'],x['ballot'],x['district_id'])==(code,DATE,'mayor','regional','00')
            votes.setdefault(x['station'],[]).append(x)
        assert votes.keys()==controls.keys() and len(controls)==meta['stations']
        assert len(rawvotes)==meta['votes']['rows']
        for sid,ctl in controls.items():
            assert ctl['county_code']==code
            vv=sorted(votes[sid],key=lambda x:int(x['ballot_number']))
            assert len({x['candidate_id'] for x in vv})==len(vv)
            row=int(ctl['source_excel_row'])
            assert all(int(x['source_excel_row'])==row for x in vv)
            exceptions=[]
            for x in vv:
                if x['raw_xls_votes']!=x['votes']:
                    assert code=='63000' and sid=='0929'
                    exceptions.append([x['candidate_id'],int(x['ballot_number']),int(x['raw_xls_votes']),int(x['votes']),x['adjudication_url'],x['adjudication_sha256']])
            output.append(dict(countyCode=code,contestId='mayor:'+code,station=sid,townOfficial=ctl['town_original'],unitId=ctl['baseline_village_unit_id'],scopeStatus='existing_regional_mapping',originalVillageLabel=ctl['village_original'],sourceSheet=meta['originalWorkbook']['sheet'],sourceRow=row,continuationRows=[],statistics={k:int(ctl[k]) for k in FIELDS},votes=[[x['candidate_id'],int(x['ballot_number']),int(x['votes']),col(int(x['source_excel_column']))] for x in vv],**({'adjudicatedVotes':exceptions} if exceptions else {})))
        groups[code]={'stationRows':len(controls),'voteCells':len(rawvotes),'villagesReconciled':meta['villagesReconciled'],'townsReconciled':meta['townsReconciled'],'originalWorkbook':meta['originalWorkbook'],'researchPackages':meta['researchPackages']}
    assert len(output)==8901 and sum(len(x['votes']) for x in output)==36335
    assert len(unique(output,lambda x:(x['countyCode'],x['station'])))==8901
    assert [(x['countyCode'],x['station']) for x in output if 'adjudicatedVotes' in x]==[('63000','0929')]
    mayorpath=DIR/'2026-mayor-five-city-regional.json';mayorreport=DIR/'2026-mayor-five-city-intake.json'
    assert not mayorpath.exists() and not mayorreport.exists()
    digest=write(mayorpath,dict(schemaVersion=2,dataset='2026-mayor-five-city-regional',year=2026,date=DATE,office='mayor',ballot='regional',source={'url':mr['officialZip']['url'],'sha256':ZIP_SHA,'counties':groups},voteFields=['candidateId','ballotNumber','votes','sourceColumn'],statisticsFields=list(FIELDS),coverage='five_cities_only; existing_mapping; Taipei_0929_adjudication_preserved',stations=output))
    write(mayorreport,dict(schemaVersion=1,date=DATE,office='mayor',baselineMain=BASE,historySha256=sha(history.read_bytes()),file=str(mayorpath.relative_to(ROOT)),sha256=digest,sourceArchive=mr['officialZip'],counties=groups,totals=mr['totals'],exception=mr['exception'],candidateAcceptance={'pr':909,'head':'732c2973b2535315695293ea75e0f151e544e5a5','run':49200228220,'artifact':16712221851},newVillageVoteCells=0,newVillageMappings=0,newExactBoundaries=0,primary={'cec':'record','nccu':'unchecked','taiwanvotes':'unchecked'}))
    print(json.dumps({'stagedCandidateVoteCells':58563,'stagedStationBallotRows':12162,'oldCouncilVoteCellsUnchanged':146061,'newCouncilVoteCells':168289,'mayorVoteCells':36335,'productionReleaseWrites':0}))
if __name__=='__main__':main()
