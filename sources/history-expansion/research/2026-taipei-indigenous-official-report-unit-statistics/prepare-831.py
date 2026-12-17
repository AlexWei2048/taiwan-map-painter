"""Reproduce #831's two audited original-reporting shards from the pinned official workbook."""
import collections
import gzip
import hashlib
import json
import sys
import zipfile
from pathlib import Path
import xlrd

ZIP='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
XLS='d65ca9113e6ad4af2e9ac13091ab77d6ace36f7de522c280db08483bd1345612'
HEAD='7efb576bfa8c17ad817a6d0dd580f172ea1a1faf'
GRAIN='original_printed_reporting_unit_not_legal_village_mapping'
FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes']
ARCHIVE={'url':'https://vote.cec.gov.tw/home/assets/all.zip','sha256':ZIP}
def sha(x): return hashlib.sha256(x).hexdigest()
def dump(root,path,data):
    f=root/path
    f.parent.mkdir(parents=True,exist_ok=True)
    f.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return sha(f.read_bytes())

src,out,baseline=Path(sys.argv[1]),Path(sys.argv[2]),sys.argv[3]
assert sha((src/'all.zip').read_bytes())==ZIP
with zipfile.ZipFile(src/'all.zip') as z:
    workbook,= [n for n in z.namelist() if '縣表3-2-63000' in n and n.endswith('.xls')]
    data=z.read(workbook)
assert sha(data)==XLS
book=xlrd.open_workbook(file_contents=data)
cpath=src/'new-original-report-unit-statistics.json.gz'
hpath=src/'scope-and-reporting-differences.json.gz'
assert sha(cpath.read_bytes())=='c943a9e0c756aaca92c98efe0be09617a6b4c3903f29f5a41d46ab1c07b1c5eb'
assert sha(hpath.read_bytes())=='ff303264968c912aa98daa9295f64f92d43179439c65bd548fbe84873e3b2576'
with gzip.open(cpath,'rt',encoding='utf-8') as f: rows=json.load(f)
with gzip.open(hpath,'rt',encoding='utf-8') as f: held=json.load(f)
assert [len(held[k]) for k in ('held','prevConflict')]==[39,2]
assert len(rows)==8
paths=[]
for ballot in ('plains','mountain'):
    official_path=src/(ballot+'.precinct.json')
    official_sha=sha(official_path.read_bytes())
    assert official_sha=={'plains':'6c06de84723b2dfdbe0f5cf96d6bb34008d7877783da71102759ce5091961617','mountain':'5ab47a149f6decce821b3f51e5b78c321ade79006cb49add9f72550bb80143a7'}[ballot]
    official=[r for r in json.loads(official_path.read_bytes())['stations'] if r['countyCode']=='63000']
    assert len(official)==1790
    stations={r['station']:r for r in official}
    units=[]
    used=set()
    for g in (x for x in rows if x['electorate']==ballot):
        assert len(g['originalMembers'])==1 and not g['previousFullyMappedStatistics'] and not g['previousPartiallyMappedStatistics']
        s=[stations[str(e['station']).zfill(4)] for e in g['originalWorksheetSources']]
        ids={r['station'] for r in s}
        assert not used.intersection(ids)
        used.update(ids)
        vicinity=[r for r in official if (r['contestId'],r['townOfficial'])==(g['contestId'],g['town'])]
        members=g['originalMembers']
        assert {r['station'] for r in vicinity if sorted(r['originalVillageLabel'].splitlines())==members}==ids
        assert not any(r['statistics']['registered_voters']>0 and set(r['originalVillageLabel'].splitlines())&set(members) for r in vicinity)
        ev=[]
        for raw,r in zip(g['originalWorksheetSources'],s):
            sh=book.sheet_by_name(raw['worksheet'])
            row,=raw['excelRows']
            x=sh.row_values(row-1)
            assert str(x[2]).zfill(4)==r['station'] and x[1:2]==members
            assert r['sourceRow']==row and r['sourceSheet']==raw['worksheet'] and raw['originalLabelLines']==members
            statcols=(sh.ncols-2,sh.ncols-6,sh.ncols-8,sh.ncols-7)
            assert all(x[c]=='0' for c in statcols) and all(x[c]=='0' for c in range(3,3+len(g['candidateVotes'])))
            assert all(v==0 for v in r['statistics'].values()) and all(v[2]==0 for v in r['votes'])
            assert set(x[0] for x in r['votes'])==set(g['candidateVotes'])
            ev.append(dict(station=r['station'],sheet=raw['worksheet'],rows=[row],originalLabelLines=members))
        assert all(v==0 for v in g['statistics'].values()) and all(v==0 for v in g['candidateVotes'].values())
        key=sha(json.dumps([g['electionDate'],g['contestId'],g['town'],members],ensure_ascii=False,separators=(',',':')).encode())[:24]
        units.append(dict(reportingKey=key,researchPR=831,researchHead=HEAD,electionDate=g['electionDate'],office='council',nature='regular',countyCode='63000',ballot=ballot,contestId=g['contestId'],unitId=None,scopeStatus=GRAIN,scopeType='single_original_village_label',mappingNotProposed=True,boundaryNotProposed=True,taskId='village:2026-council-'+ballot+':63000',townOfficial=g['town'],originalMembers=members,stationEvidence=ev,statisticsAfter=g['statistics'],candidateVotesControlOnly=g['candidateVotes'],fullyMappedStatisticsBefore=None,priorPartialStatistics=None,oldPartialDifferences={},sourceArchiveSha256=ZIP,originalWorkbook=workbook,workbookSha256=XLS))
    assert len(units)==4
    shard='assets/village-precincts/2026-council-reporting-63000-'+ballot+'.json'
    digest=dump(out,shard,dict(schemaVersion=1,date='2026-11-28',office='council',countyCode='63000',ballot=ballot,grain=GRAIN,scopeStatus=GRAIN,sourceArchive=ARCHIVE,statisticsFields=FIELDS,units=units))
    paths.append(dict(countyCode='63000',ballot=ballot,file=shard,sha256=digest,controlFile='assets/village-precincts/2026-council-'+ballot+'.json',controlSha256=official_sha,counts=dict(rows=4,statisticsFields=16,stationRows=len(used),controls=sum(len(u['candidateVotesControlOnly']) for u in units),zero=4,combined=0,noPriorPartial=4)))
assert sum(x['counts']['stationRows'] for x in paths)==18
receipt='sources/villages/2026-taipei-council-reporting-831-replay.json'
receipt_sha=dump(out,receipt,dict(schemaVersion=1,researchPR=831,researchHead=HEAD,baselineMain=baseline,sourceArchive=ARCHIVE,workbook=workbook,workbookSha256=XLS,verifiedOriginalGroups=8,verifiedOriginalStatistics=32,verifiedPhysicalStationRows=18,heldSourceScopes=39,priorConflictsHeld=2,legalMappingAdded=0,voteValuesAdded=0,proof='Original Excel row, candidate controls, four explicit zeroes and matching published same-source station scope verified; no independent-source claim.'))
dump(out,'assets/village-precincts/2026-council-reporting-extension-831.json',dict(schemaVersion=1,date='2026-11-28',office='council',grain=GRAIN,researchPR=831,researchHead=HEAD,baselineMain=baseline,sourceArchive=ARCHIVE,receipt={'file':receipt,'sha256':receipt_sha},files=paths,totals={k:sum(p['counts'][k] for p in paths) for k in paths[0]['counts']},newVotes=0,newVillageMappings=0,newBoundaries=0))
