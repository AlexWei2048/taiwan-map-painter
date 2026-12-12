#!/usr/bin/env python3
"""Accept PRs #752/#729 without deriving votes from nominal or current boundaries.

Run after the general 2026 and NTP/KM builders. Replays archived evidence;
regenerates only the two Miaoli council shards and the 2014 Hualien mayor shard.
"""
import csv
import gzip
import hashlib
import json
import re
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

from build_village_local_2026 import ROOT, OUT, FIELDS, simple, read, save

RESEARCH = ROOT / 'sources/history-expansion/research'
MIAOLI = '2026-miaoli-'
HUALIEN = RESEARCH / '2014-hualien-mayor-precinct-villages'
SCOPE = RESEARCH / (MIAOLI + 'indigenous-council-precinct-scope')
TURNOUT = RESEARCH / (MIAOLI + 'precinct-turnout') / 'station-voting-statistics.csv.gz'
VOTES = RESEARCH / (MIAOLI + 'indigenous-council-precinct-votes') / 'station-candidate-votes.csv.gz'
DOC = RESEARCH / (MIAOLI + 'general-precinct-village-scope') / 'amended.docx'
DATE = '2026-11-28'

def require(ok, *context):
    if not ok:
        raise ValueError(context)

def rows(path):
    opener = gzip.open if path.suffix == '.gz' else open
    with opener(path, 'rt', encoding='utf-8-sig', newline='') as f:
        return list(csv.DictReader(f))

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def relative(path):
    return str(path.relative_to(ROOT))

def sums(records, keys):
    return {k: sum(int(r[k]) for r in records) for k in keys}

def profile(r):
    p = {f: int(r[f]) for f in FIELDS}
    require(min(p.values()) >= 0 and p['valid_votes'] + p['invalid_votes'] == p['ballots_cast'] <= p['registered_voters'], r)
    return p

def roster_for(main, contest):
    cs = [c for c in main['candidacies'] if c['contest_id'] == contest]
    return {c['candidacy_id']: dict(id=c['candidacy_id'], candidacyRef=c['candidacy_id'],
        contestId=contest, number=str(c['ballot_number']), name=c['candidate_name'],
        party=c['party_name'], gender=c.get('gender'), incumbent=c.get('incumbent_at_election'),
        officialElected=c['elected_official']) for c in cs}

def provenance(path, url, **extra):
    return dict(file=relative(path), url=url, sha256=sha(path), access='record', delivery='official_original', **extra)

def unit_base(date, cid, code, official, town, tid, raw, kind, source, **extra):
    return dict(id=f'{date}:{cid}:{town}:{raw}', county=simple(official), countyOfficial=official,
        countyCode=code, town=simple(town), townOfficial=town, townCode=tid,
        name=simple(raw), nameOfficial=raw, sourceCode=None, sourceCodeStatus='not_in_source_pending',
        districtCode=cid.split(':')[-1] if code == '10005' else '00', contestId=cid,
        unitType=kind, sourceGrain=source, verification='source_and_parent_reconciled',
        boundaryStatus='missing', comparability='unverified', **extra)

def validate_units(units, roster):
    require(len({u['id'] for u in units}) == len(units), 'duplicate unit')
    station_ids = [s for u in units for s in u['stationIds']]
    require(len(set(station_ids)) == len(station_ids), 'duplicate station')
    for u in units:
        p = profile(u['statistics'])
        require(set(dict(u['votes'])) == set(roster) and len(u['votes']) == len(roster), u['id'], 'roster')
        require(sum(n for _, n in u['votes']) == p['valid_votes'] and all(n >= 0 for _, n in u['votes']), u['id'], 'votes')

def sum_units(units, field):
    return sum(u['statistics'][field] for u in units)

def vote_total(units, candidate):
    return sum(dict(u['votes'])[candidate] for u in units)

def miaoli():
    proof = read(SCOPE / 'crosscheck.json')
    require(sha(DOC) == proof['source_sha256'] and sha(TURNOUT) == proof['stats_sha256'], 'input fingerprint')
    subprocess.run([sys.executable, str(SCOPE / 'verify.py'), str(DOC), str(TURNOUT)], check=True)
    scope = {r['station']: r for r in json.loads(gzip.decompress((SCOPE / 'scope-observations.json.gz').read_bytes()))}
    require(len(scope) == 508 and set(scope) == {f'{n:04d}' for n in range(1, 509)}, 'scope')
    main = read(ROOT / 'assets/history-2026.json')
    stats_all, votes_all = rows(TURNOUT), rows(VOTES)
    turnout_proof = read(TURNOUT.parent / 'crosscheck.json')
    votes_proof = read(VOTES.parent / 'crosscheck.json')
    shards = []
    for ballot in ('plains', 'mountain'):
        contest, = [c for c in main['contests'] if c['election_id'] == '2026-council' and c['county_name'] == '苗栗县' and c['electorate'] == ballot]
        cid = contest['contest_id']
        roster = roster_for(main, cid)
        require(len(roster) == 2, cid)
        stats = [r for r in stats_all if r['office'] == 'council' and r['ballot'] == ballot]
        require(len(stats) == 508 and {r['station'] for r in stats} == set(scope), ballot)
        votes_by_station = defaultdict(dict)
        for r in votes_all:
            if r['ballot'] != ballot:
                continue
            require(r['county_code'] == '10005' and r['district_id'] == cid and r['election_date'] == DATE, r)
            k = r['candidate_id']
            require(k in roster and roster[k]['number'] == r['candidate_number'] and k not in votes_by_station[r['station']], r)
            votes_by_station[r['station']][k] = int(r['votes'])
        require(set(votes_by_station) == set(scope), ballot, 'station votes')
        groups, missing_towns, no_scope_zero = defaultdict(list), set(), []
        cls = Counter()
        for r in stats:
            sid, town, tid = r['station'], r['town_name'], r['town_code']
            require(r['election_date'] == DATE and r['county_code'] == '10005' and r['district_id'] == cid and scope[sid]['town'] == town, r)
            p, v = profile(r), votes_by_station[sid]
            require(set(v) == set(roster) and min(v.values()) >= 0 and sum(v.values()) == p['valid_votes'], sid, ballot)
            observed = scope[sid]['ballot_crosscheck'][ballot]
            state, labels = observed['state'], tuple(observed['printed_labels'])
            cls[state] += 1
            if state == 'zero_electorate_no_listed_scope':
                require(not labels and not any(p.values()) and not any(v.values()), sid)
                no_scope_zero.append(dict(station=sid,town=town,townCode=tid,statistics=p,votes=v))
                continue
            if state == 'review_required':
                missing_towns.add(town)
                # Never guess the two missing mountain scopes.
                labels = ()
            groups[(town, tid, labels, sid if not labels else '')].append((sid, p, v))
        require(dict(cls) == proof['classification'][ballot], ballot, cls)
        # Preserve the exact printed label sets. Shared labels mean a singleton
        # is a partial return, not an independently complete village.
        claims = Counter((town, label) for town, tid, labels, sid in groups for label in labels)
        units = []
        for (town, tid, labels, unknown_sid), records in sorted(groups.items()):
            raw = '、'.join(labels) if labels else f'第{unknown_sid}投開票所（轄區待核）'
            reason = None
            if not labels:
                kind, grain, reason = 'unresolved', 'original_precinct_unresolved', 'ballot_scope_not_printed'
            else:
                grain = 'explicit_station_village_mapping'
                if town in missing_towns:
                    kind, reason = 'unresolved', 'unlocated_positive_electorate_station_in_town'
                elif any(not re.fullmatch(r'[\u3400-\u9fff]+[村里]', label) for label in labels):
                    kind, reason = 'unresolved', 'non_single_village_label'
                elif len(labels) > 1:
                    kind = 'combined'
                    if any(claims[town, label] > 1 for label in labels):
                        reason = 'combined_scope_overlaps_other_original_group'
                elif claims[town, labels[0]] > 1:
                    kind, reason = 'unresolved', 'single_line_also_in_merged_scope'
                else:
                    kind = 'village'
            ids = [r[0] for r in records]
            station_evidence = []
            for sid in ids:
                s = scope[sid]
                relevant = [row for row in s['rows'] if ballot in row['ballots']]
                station_evidence.append(dict(id=sid, sourcePR=752, table=s['table'],
                    mappingSheetRow=min((row['row'] for row in relevant), default=0),
                    rawRows=relevant if labels else s['rows']))
            u = unit_base(DATE, cid, '10005', '苗栗縣', town, tid, raw, kind, grain,
                townCodeStatus='same_election_station_statistics_key',
                statistics={f:sum(p[f] for _,p,_ in records) for f in FIELDS},
                votes=[[k,sum(v[k] for _,_,v in records)] for k in roster],
                stationIds=ids, stationEvidence=station_evidence, sourceId='752')
            if labels:
                u['sourceRows'] = [e['mappingSheetRow'] for e in station_evidence]
                u['printedVillageLabels'] = list(labels)
            if reason:
                u['scopeReason'] = reason
            units.append(u)
        validate_units(units, roster)
        mapped = {sid for u in units for sid in u['stationIds']}
        require(mapped.isdisjoint({z['station'] for z in no_scope_zero}) and mapped | {z['station'] for z in no_scope_zero} == set(scope), ballot)
        # County/district and township totals, including explicit zero rows.
        checks = 0
        for f in FIELDS:
            require(sum_units(units, f) == contest[f], ballot, f)
            checks += 1
        for c in main['candidacies']:
            if c['contest_id'] == cid:
                require(vote_total(units, c['candidacy_id']) == c['votes'], c['candidacy_id'])
                checks += 1
        for t in turnout_proof['town_subtotals']:
            if t['district_id'] != cid:
                continue
            local = [u for u in units if u['townOfficial'] == t['town']]
            for f in FIELDS:
                require(sum_units(local, f) == t[f], cid, t['town'], f)
                checks += 1
        for t in votes_proof['town_subtotals']:
            if t['district_id'] != cid:
                continue
            local = [u for u in units if u['townOfficial'] == t['town']]
            for k,c in roster.items():
                require(vote_total(local,k) == t['candidate_votes'][c['number']], cid, t['town'], k)
                checks += 1
        for r in main['rows']:
            if r.get('level') == 'town' and r.get('candidateId') in roster:
                require(vote_total([u for u in units if u['town'] == simple(r['town'])], r['candidateId']) == r['votes'], cid, r['town'], r['candidateId'])
                checks += 1
        source = [
            provenance(DOC, 'https://web.cec.gov.tw/api/file/4750c132-0344-41f6-828a-2559c64af22b.docx', id='752', locator='11月13日修正附表；原表行与纵向合并锚点'),
            provenance(TURNOUT, 'https://vote.cec.gov.tw/2026-local/zh-TW/indexP.html', id='731', locator='逐所四项'),
            provenance(VOTES, 'https://vote.cec.gov.tw/2026-local/zh-TW/indexP.html', id='738', locator='分票种逐所候选票')]
        # No independent village tabulation is claimed; zero-electorate
        # stations lacking printed geography remain in the original station data.
        shard = dict(schemaVersion=1,year=2026,nature='regular',electionDate=DATE,office='council',
            ballot=ballot,countyCode='10005',county='苗栗县',candidates=list(roster.values()),units=units,
            provenance=source,verification=dict(nccu=dict(status='unchecked'),taiwanvotes=dict(status='unchecked'),
                cec=dict(status='record',researchPRs=[731,738,740,752]),
                decision='分票种当届公告与逐所票表。跨村原组不拆，重叠单列及辖区待核不整里着色；无选举人且无辖区的真实零所保留于原始资料。'),
            acceptance=dict(parentChecks=checks,reviewer='Chat',date='2026-12-13'))
        result = dict(dataset=f'2026-council-{ballot}',county='苗栗县',code='10005',stationRows=508,
            archivedZeroNoScope=len(no_scope_zero),zeroNoScopeStations=no_scope_zero,
            classification=dict(cls),units=len(units),kinds=dict(Counter(u['unitType'] for u in units)),
            retainedStationRows=len(mapped),voteCells=sum(len(u['votes']) for u in units),statistics=4*len(units),
            checks=checks,missingScopeTowns=sorted(missing_towns),boundaryIncrement=0)
        shards.append((shard,result))
    return shards

def hualien():
    history_path = ROOT / 'assets/history-local-2014.json'
    subprocess.run([sys.executable, str(HUALIEN / 'verify.py'), str(history_path)], check=True)
    main = read(history_path)
    contest, = [c for c in main['contests'] if c['election_id']=='2014-mayor' and c['county_name']=='花莲县']
    cid = contest['contest_id']
    roster = roster_for(main,cid)
    require(len(roster)==6,cid)
    station_rows = rows(HUALIEN / 'station-returns.csv')
    by_village = defaultdict(list)
    for r in station_rows:
        by_village[r['town_original'],r['village_original']].append(r)
    units = []
    for v in rows(HUALIEN / 'village-aggregates.csv'):
        town,name = v['town_original'],v['village_original']
        rr = by_village.pop((town,name))
        ids = [r['station_original'] for r in rr]
        require(ids == v['station_ids'].split(';'),town,name)
        fields = FIELDS + [f'vote_{n}' for n in range(1,7)]
        require(sums(rr,fields)=={f:int(v[f]) for f in fields},town,name)
        u = unit_base('2014-11-29',cid,'10015','花蓮縣',town,'source:2014:10015:'+town,name,
            'village','explicit_station_village_mapping',townCodeStatus='internal_source_key_not_official_code',
            statistics=profile(v), votes=[[k,int(v['vote_'+c['number']])] for k,c in roster.items()],
            stationIds=ids,sourceRows=[int(r['table_data_row']) for r in rr],sourceId='729',
            stationEvidence=[dict(id=r['station_original'],sourcePR=729,mappingSheetRow=int(r['table_data_row']),
                pages=[int(r[f]) for f in ('page_geography','page_votes_and_turnout','page_electorate')]) for r in rr])
        units.append(u)
    require(not by_village and len(units)==177 and len(station_rows)==300,'2014 Hualien')
    validate_units(units,roster)
    checks=0
    for t in main['townProfiles']:
        if t['office']!='mayor' or t['county']!='花莲县':
            continue
        local=[u for u in units if u['town']==t['town']]
        require(local,t['town'])
        for f in FIELDS:
            require(sum_units(local,f)==t[f],t['town'],f)
            checks+=1
    for r in main['rows']:
        if r['type']!='mayor' or r['county']!='花莲县':
            continue
        local=[u for u in units if not r['town'] or u['town']==r['town']]
        k,= [k for k,c in roster.items() if c['number']==r['number']]
        require(vote_total(local,k)==r['votes'],r['town'],r['number'])
        checks+=1
    for f in FIELDS:
        require(sum_units(units,f)==contest[f],f)
        checks+=1
    source=[provenance(HUALIEN/'cec-precinct-votes.pdf',
        'https://web.cec.gov.tw/api/file/75b10f79-c5f4-4105-96fa-540dcce792d8.pdf',id='729',locator='18页原表，分栏逐所对齐')]
    shard=dict(schemaVersion=1,year=2014,nature='regular',electionDate='2014-11-29',office='mayor',ballot='regional',
        countyCode='10015',county='花莲县',candidates=list(roster.values()),units=units,provenance=source,
        verification=dict(cec=dict(status='record',researchPRs=[729]),nccu=dict(status='unchecked'),taiwanvotes=dict(status='unchecked'),
            decision='县选委会原表逐所明确列村里，300所归入177个原印村里；不推定官方代码或当届准确边界。'),
        acceptance=dict(parentChecks=checks,reviewer='Chat',date='2026-12-13'))
    return shard,dict(dataset='2014-mayor-regional',county='花莲县',code='10015',stationRows=300,units=177,
        kinds={'village':177},voteCells=1062,statistics=708,checks=checks,boundaryIncrement=0)

def main():
    batches=miaoli()+[hualien()]
    manifest=read(OUT/'manifest.json')
    for s,report in batches:
        key=report['dataset']
        path=OUT/key/(s['countyCode']+'.json')
        save(path,s)
        ds=next((d for d in manifest['datasets'] if d['id']==key),None)
        if ds is None:
            ds=dict(id=key,year=s['year'],office=s['office'],ballot=s['ballot'],counties=[],boundaryVersion=None,
                verification='source_and_parent_reconciled',independentVerification='pending',expectedVillageCount=None,comparability='unverified')
            manifest['datasets'].append(ds)
        kinds=Counter(u['unitType'] for u in s['units'])
        entry=dict(code=s['countyCode'],name=s['county'],file=relative(path),units=len(s['units']),
            villages=kinds['village'],combined=kinds['combined'],unresolved=kinds['unresolved'],
            towns=len({u['townCode'] for u in s['units']}),sourceDeclaredVillageCount=None,expectedVillageCount=None)
        ds['counties']=[e for e in ds['counties'] if e['code']!=entry['code']]+[entry]
        shards=[read(ROOT/e['file']) for e in ds['counties']]
        expected=22 if s['year']==2014 else len({c['county_name'] for c in read(ROOT/'assets/history-2026.json')['contests']
            if c['election_id']=='2026-council' and c['electorate']==s['ballot']})
        ds.update(unitCount=sum(e['units'] for e in ds['counties']),candidateVoteCells=sum(len(u['votes']) for sh in shards for u in sh['units']),
            parentChecks=sum(sh.get('acceptance',{}).get('parentChecks',0) for sh in shards),sourceFiles=[p for sh in shards for p in sh['provenance']],
            coverage=dict(status='partial' if len(shards)<expected else 'complete',expectedCounties=expected,includedCounties=len(shards)))
    manifest['datasets'].sort(key=lambda d:(-d['year'],d['office'],d['ballot']))
    save(OUT/'manifest.json',manifest)
    report=[r for _,r in batches]
    save(ROOT/'reports/village-miaoli-hualien-intake.json',dict(date='2026-12-13',batches=report,
        policy='只统计正式分片中的原始范围；不重复计入研究逐所票格或真实零所；历史边界未提升。'))
    print(json.dumps([{k:v for k,v in r.items() if k!='zeroNoScopeStations'} for r in report],ensure_ascii=False))

if __name__=='__main__':
    main()
