"""Prepare a non-additive review index after replaying the original #873 inputs."""
from collections import Counter
import gzip
from hashlib import sha256
import json
from pathlib import Path
import re
import subprocess
import sys

research, raw, baseline, out = map(Path,sys.argv[1:5])
fixed_main=sys.argv[5]
out.mkdir(exist_ok=True,parents=True)

def load(path): return json.loads(path.read_bytes())
def hash_file(path): return sha256(path.read_bytes()).hexdigest()
def ndjson(name):
    return [json.loads(line) for line in (research/name).read_text().splitlines()]
def unique(seq,key):
    result={}
    for r in seq:
        k=key(r)
        assert k not in result,k
        result[k]=r
    return result

replays={}
for script in ('verify.py','verify-additional-counties.py','verify-final-counties.py','verify-scoped-variants.py'):
    path=research/script
    p=subprocess.run([sys.executable,str(path.resolve()),str(raw.resolve())],cwd=research,
                     check=True,capture_output=True)
    replays[script]={'scriptSha256':hash_file(path),'exitCode':p.returncode}
history=load(baseline/'history-2026.json')
queue=load(baseline/'village-backfill-queue.json')
contests={r['contest_id']:r for r in history['contests']}
candidates=unique(history['candidacies'],lambda r:(r['contest_id'],r['ballot_number']))
town_codes={}
for ballot in ('plains','mountain'):
    path=baseline/f'10005-{ballot}.json'
    dataset=load(path)
    assert (dataset['electionDate'],dataset['office'],dataset['ballot'],dataset['countyCode'])==(
        '2026-11-28','council',ballot,'10005')
    for r in dataset['units']:
        k=(ballot,r['townOfficial'])
        assert k not in town_codes or town_codes[k]==r['townCode'],k
        town_codes[k]=r['townCode']
tasks=unique(queue['tasks'],lambda r:r['id'])
day='2026-11-28'
variants={'02':'mountain','03':'plains'}
schemas=[
 ('reconciliation.ndjson','sources.json'),('additional-counties.ndjson','additional-sources.json'),
 ('final-counties.ndjson','final-counties-sources.json'),('scoped-variants.ndjson','scoped-variant-sources.json')]
archive_url='https://vote.cec.gov.tw/home/assets/all.zip'
archive_hash=hash_file(raw/'returns.zip')
records=[]
used_stations=set()
used_comparisons=set()
held_source='final-counties-held.ndjson'
held=unique(enumerate(ndjson(held_source),1),lambda z:(z[1]['countyCode'],z[1]['town']))
handled_held=set()
keys=Counter()
for fname,src in schemas:
    s=load(research/src)
    assert s['returns.zip']=={'url':archive_url,'sha256':archive_hash}
    for line,r in enumerate(ndjson(fname),1):
        county=r.get('countyCode')
        sheet=r.get('officialWorksheet',r.get('worksheet'))
        if sheet is None: sheet=f"第{r['district']}選舉區"
        d=int(re.fullmatch(r'第(\d+)選舉區',sheet)[1])
        member=r.get('workbookMember',r.get('originalTownSheetMember'))
        old=r.get('relatedPR',r.get('priorPR'))
        tv=r.get('taiwanVotesSource')
        if fname=='reconciliation.ndjson':
            county,ballot,tv={
                (827,15):('66000','plains','827-plain.csv'),
                (832,9):('10007','plains','832-plain.csv'),
                (832,10):('10007','mountain','832-mountain.csv')}[old,d]
            stations=r['officialNonoverlappingRows']; raw_votes=r['candidateVotesByBallot']
            tv_rows=r['taiwanVotesCSVRows']
        elif fname=='scoped-variants.ndjson':
            ballot=variants[r['ballot']]
            tv=f'{"plain" if ballot=="plains" else "mountain"}-{county}.csv'
            stations=r['originalStations']; raw_votes=r['matchedVotes']
            tv_rows=r['taiwanVotesRows']
            ln,held_row=held[county,r['town']]
            assert (county,sheet,tv,tv_rows,stations)==(
                held_row['countyCode'],held_row['worksheet'],held_row['taiwanVotesSource'],
                held_row['taiwanVotesRows'],held_row['originalStations'])
            handled_held.add(ln)
        else:
            ballot='plains' if tv.startswith('plain-') else 'mountain'
            stations=r['originalStations']; raw_votes=r['matchedVotes']
            tv_rows=r['taiwanVotesRows']
        cid=f'council:{county}:{d:02d}'
        assert contests[cid]['electorate']==ballot,(cid,ballot)
        assert r['additionalVotes']==0 and not r.get('legalBoundaryVerified',r.get('legalScopeVerified'))
        if member is None: member=s['workbooks'][county]['member']
        assert f'縣表3-2-{county}' in member,member
        official_rows=[]
        sums,statistics=Counter(),Counter()
        for st in stations:
            station=st['station']
            st_key=(county,ballot,d,station)
            assert re.fullmatch('[0-9]{4}',station) and st_key not in used_stations,st_key
            used_stations.add(st_key)
            cells=st.get('excelRows',st.get('rows'))
            labels=st.get('originalLines',st.get('originalLabels'))
            assert len(cells)==len(labels) and cells==sorted(set(cells))
            q=st['statistics']
            assert q['registered_voters']>=q['ballots_cast']==q['valid_votes']+q['invalid_votes']
            assert sum(st['votes'].values())==q['valid_votes']
            assert st['votes'].keys()==raw_votes.keys()
            sums.update(st['votes']); statistics.update(q)
            official_rows.append({'station':station,'excelRows':cells,'originalLabels':labels})
        assert dict(sums)==raw_votes
        assert all((s[tv]['sha256'],i) not in used_comparisons for i in tv_rows)
        used_comparisons.update((s[tv]['sha256'],i) for i in tv_rows)
        if fname=='scoped-variants.ndjson':
            status={'scoped_variant_and_report_reconciled':'name_and_grain_reconciled_no_boundary',
                    'vote_reconciled_scope_conflict_retained':'arithmetic_only_scope_conflict_hold',
                    'vote_arithmetic_reconciled_scope_conflict_retained':'arithmetic_only_scope_conflict_hold'}.get(r['status'])
            if status is None and county=='10013' and d==13 and r['town']=='林邊鄉':
                assert 'conflict' in r['status'];status='arithmetic_only_scope_conflict_hold'
            assert status,r['status']
        elif county=='10010' and r['town']=='東石鄉':
            status='same_grain_name_variant_no_boundary'
        else: status='reporting_grain_reconciled_no_boundary'
        keys[status]+=1
        tid=f'village:2026-council-{ballot}:{county}:source:2026-mayor:{county}:{r["town"]}'
        if county=='10005':
            town_code=town_codes.get((ballot,r['town']))
            if town_code: tid=f'village:2026-council-{ballot}:{county}:{town_code}'
        cids={n:candidates[cid,n]['candidate_id'] for n in raw_votes}
        records.append({'day':day,'office':'council','countyCode':county,'ballot':ballot,
            'contestId':cid,'townOriginal':r['town'],'worksheet':sheet,'workbookMember':member,
            'sourceRecord':{'path':fname,'line':line},'sourceRegister':src,'originalStations':official_rows,
            'candidateIdsByOfficialBallotNumber':cids, 'comparisonCsv':{
            'file':tv,'url':s[tv]['url'],'sha256':s[tv]['sha256'],'physicalRows':tv_rows},
            'originalMembersAsRecorded':r.get('members',r.get('taiwanVotesOriginalLabels')),
            'state':status,'taskContextOnly':tid if tid in tasks else None,
            'priorHeldLine':ln if fname=='scoped-variants.ndjson' else None,
            'reviewedExistingVoteCells':len(raw_votes),'reviewedExistingValidVotes':statistics['valid_votes'],
            'productionWrite':False,'mayAllocateOrDuplicateVotes':False})
assert len(records)==102 and len(handled_held)==5 and keys['arithmetic_only_scope_conflict_hold']==1
assert sum(x['reviewedExistingValidVotes'] for x in records)==1561
assert len(used_stations)==sum(len(x['originalStations']) for x in records)
official_total={'uniqueStationBallots':len(used_stations),'existingCandidateTotalsCompared':sum(x['reviewedExistingVoteCells'] for x in records),
       'existingValidVotesAudited':1561,'additionalVotes':0,'scopeConflictHolds':1,
       'contextTasks':len({x['taskContextOnly'] for x in records if x['taskContextOnly']}),
       'unlinkedRows':sum(x['taskContextOnly'] is None for x in records)}
payload={'status':'review_index_only','main':fixed_main,'historySha256':hash_file(baseline/'history-2026.json'),
     'queueSha256':hash_file(baseline/'village-backfill-queue.json'),'researchPR':873,
     'miaoliTownLookupHashes':{b:hash_file(baseline/f'10005-{b}.json') for b in ('plains','mountain')},
     'archive':{'url':archive_url,'sha256':archive_hash},'replay':replays,
     'heldSnapshotNotAdditive':{'path':held_source,'count':5,'nowRepresentedBy':'scoped-variants.ndjson'},
     'reviewSummary':dict(keys), 'totals':official_total,
     'researchNotFormalAudit':True,
     'remaining':['屏东林边公告与逐所查询的崎峯村范围冲突，不据票数反推归属。',
                  '不将跨村合计拆开或再次计入逐所票；不把同源算术当独立来源或边界证据。',
                  '只供主 Chat 验收交叉证据，不修改正式表、队列、地图或网站。'],
     'records':records}
raw_out=(json.dumps(payload,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n').encode()
(out/'rollup-review-index.json.gz').write_bytes(gzip.compress(raw_out,mtime=0))
print(dict(keys),official_total)
