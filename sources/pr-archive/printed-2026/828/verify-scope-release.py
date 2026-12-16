"""Verify frozen #923 originals against pre-release, Pages, and #828 evidence. See record."""
import hashlib
import json
import sys
from collections import Counter
from pathlib import Path

R=Path(sys.argv[1])
O=Path(sys.argv[2])
A='78c81da'
B='87abf89'
MAN='2026-council-reporting-intake.json'
CAND='2026-council-reporting-scope-resolution-candidate.json'
def j(p):
    return json.loads(Path(p).read_text())
def digest(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def key(r):
    return (r['contestId'],r['townOfficial'],tuple(r['originalMembers']))
def indexed(rows):
    ans={key(r): r for r in rows}
    assert len(ans)==len(rows)
    return ans

rec = j(R/CAND)
src = j(O/'eight-differences.json')
orig = {(r['contestId'],r['town'],tuple(r['originalMembers'])):r for r in src['rows']}
cnt = Counter()
receipt=[]
m = j(R/MAN)
assert m['held']['counts']['rows']==8
same=[]
for n in ('2026-council-reporting-held.json','2026-council-plains.json','2026-council-mountain.json'):
    fingerprint=digest(R/B/n)
    assert digest(R/A/n)==fingerprint
    same.append({'filename':n,'sha256BothVersions':fingerprint})
assert same[0]['sha256BothVersions']==m['held']['sha256']
files=[]
for code in ('10007','68000'):
    for ballot in ('plains','mountain'):
        f=f'{code}-{ballot}.json'
        target=f'assets/village-precincts/2026-council-reporting-{f}'
        old,new=(indexed(j(R/s/f)['units']) for s in (A,B))
        assert old.keys() <= new.keys() and all(new[k]==r for k,r in old.items())
        h=digest(R/B/f)
        assert digest(R/'live'/f)==h
        manifest=next(x for x in m['files'] if x['file']==target)
        assert manifest['sha256']==h and manifest['counts']['rows']==len(new)
        expected={key(r['unit']):r for r in rec['records'] if r['targetFile']==target}
        assert new.keys()-old.keys()==set(expected)
        for k,r in expected.items():
            x=new[k]; s=orig[k]; fields=x['statisticsAfter']
            assert x==r['unit'], k
            assert fields==s['newReporting'] and x['priorPartialStatistics']==s['oldPartial']
            assert x['candidateVotesControlOnly']==s['existingCandidateVotesUnchanged']
            assert x['workbookSha256']==s['workbookSha256']
            assert x.get('mappingNotProposed',x.get('legalMappingNotProposed')) is True and x['unitId'] is None
            assert x['scopeStatus']=='original_printed_reporting_unit_not_legal_village_mapping' and not any(x.get(k) for k in ('boundary','geometry','geojson','villageCode'))
            assert fields['registered_voters']>=fields['ballots_cast']==fields['valid_votes']+fields['invalid_votes']
            assert sum(x['candidateVotesControlOnly'].values())==fields['valid_votes']
            for k2 in fields:
                assert sum(a['statistics'][k2] for a in s['stationEvidence'] if a['inPrinted'])==fields[k2]
                assert sum(a['statistics'][k2] for a in s['stationEvidence'] if a['inOldPartial'])==s['oldPartial'][k2]
            listed={e['station'] for e in x['stationEvidence']}
            assert listed=={a['station'] for a in s['stationEvidence'] if a['inPrinted']}
            cnt[code]+=1
            if k[1]=='芬園鄉':
                assert listed=={'0237'} and s['omittedStations']==['0236']
                assert fields['registered_voters']+4==s['oldPartial']['registered_voters']
            receipt.append(dict(key=k,taskId=x['taskId'],file=target,current=fields,preReleaseScope=s['oldPartial'],printedStations=sorted(listed),archiveMember=x['originalWorkbook'],archiveMemberSha256=x['workbookSha256']))
        files.append(dict(file=target,preReleaseRows=len(old),publishedRows=len(new),newRows=len(expected),publishedSha256=h,onlineSha256=h))
assert cnt=={'10007':6,'68000':2}
assert [sum(f['preReleaseRows'] for f in files if '68000' in f['file']),sum(f['publishedRows'] for f in files if '68000' in f['file'])]==[267,269]
assert [sum(f['preReleaseRows'] for f in files if '10007' in f['file']),sum(f['publishedRows'] for f in files if '10007' in f['file'])]==[402,408]
print(json.dumps({
    'research':{'hub':828,'crossReferences':[830,832],'sourceHead':'e44e85efc175e2d24ef65aa3233f040aa29ba6c2','sourceJsonSha256':digest(O/'eight-differences.json')},
    'release':{'pr':923,'merge':'87abf89d08ac0bba36cbe8f391cce70b84b8e581','preRelease':'78c81dac032e9ca11d89b8e4930c516eb1d23344','candidate':922,'verifyLiveRun':49239346556,'verifyLiveJob':151481805585,'verifiedFilesInRun':17,'independentFilesReplayed':4},
    'queue':'village-regular','counts':{'acceptedPreviouslyHeldPrintedUnits':sum(cnt.values()),'fieldsPublishedByMainChat':32,'newVotes':0,'newMappings':0,'newBoundaries':0,'researchWritesToProduction':0},
    'files':files,'unchangedFormalInputs':same,'adoptedUnits':receipt,
    'remaining':['法定逐所对应、准确边界及独立资料仍非已验收范围。','旧部分统计和历史隔离回执不可删除；是否归档研究材料或结束旧PR由主Chat审核。','苗栗西湖重叠是另一事项，不在本包。']
},ensure_ascii=False,indent=2,sort_keys=True))
