"""Verify New Taipei by ballot and printed statistical unit, and Kinmen by station."""
import csv
import hashlib
from collections import defaultdict
from build_village_2026_precincts import MAIN, ROOT, OUT, simple, read, save, FIELDS, DATE, crosscheck

EVIDENCE = read(ROOT/'sources/villages/2026-ntp-km-evidence.json')
NT = '65000'
KM = '09020'
PLANS = [(NT,'mayor','regional'),(KM,'township','regional'),(KM,'council','regional'),
         (NT,'township','regional')]+[(NT,'council',b) for b in ['regional','plains','mountain']]


def folder(pr):
    return ROOT/EVIDENCE[str(pr)]['directory']


def table(pr,pattern):
    for f in sorted(folder(pr).glob(pattern)):
        with f.open() as stream:
            yield from csv.DictReader(stream)


def evidence_check():
    for p in EVIDENCE.values():
        for name,sha in p['sha256'].items():
            f = ROOT/p['directory']/name
            assert hashlib.sha256(f.read_bytes()).hexdigest()==sha, f


def slots(row):
    return {str(i):int(n) for i,n in enumerate(row.split(';'),1)}


def stats(row):
    return {k:int(row[k]) for k in FIELDS}


def ntp(office, ballot, proof):
    wulai = read(folder(675)/'wulai-2026-precinct-returns.json')
    w, = [x for x in wulai['contests'] if x['office']==office and (x['ballot']==ballot or office=='township')]
    stations = defaultdict(list)
    for r in w['precincts']:
        proof[r['station_code']] = dict(id=r['station_code'],sourcePR=675,pages=w['station_pdf_pages'])
        stations['烏來區',r['source_reporting_label']].append((r['station_code'],r['candidate_votes'],stats(r)))
    if office!='township':
        pr = 676 if office=='mayor' else 677 if ballot=='regional' else 678
        for r in table(pr,'precincts-*.csv'):
            if office=='mayor':
                town,label = r['district_raw'],r['village_raw']
                votes = {str(i):int(r[f'votes_{i}']) for i in range(1,4)}
            else:
                if ballot!='regional' and r['contest_id'][-2:]!=('12' if ballot=='plains' else '13'): continue
                town,label = r['town_raw'],r.get('village_raw') or r['reporting_scope_raw']
                votes = slots(r['votes_in_ballot_order'])
            pages = r.get('return_pdf_pages') or r['return_pdf_page']
            proof[r['station_code']] = dict(id=r['station_code'],sourcePR=pr,pages=list(map(int,pages.split('+'))))
            stations[town,label].append((r['station_code'],votes,stats(r)))
    printed = []
    if office=='mayor':
        for r in csv.DictReader((ROOT/'sources/history-expansion/research/2026-new-taipei-mayor-villages/villages.csv').read_text().splitlines()):
            printed.append(('mayor:65000',r['district_raw'],r['village_raw'],'village',r['pdf_page'],
                            {str(i):int(r[f'votes_{i}']) for i in range(1,4)},stats(r)))
    elif office=='township':
        for r in w['new_village_returns']:
            printed.append((w['existing_contest_id'],'烏來區',r['source_reporting_label'],'village','283',r['candidate_votes'],stats(r)))
    else:
        for r in table(674,'rows-*.csv'):
            if r['electorate']!=ballot: continue
            kind = {'single_village_as_printed':'village','merged_areas':'combined',
                    'single_village_line_with_known_shared_scope':'unresolved'}[r['reporting_unit_type']]
            printed.append((r['contest_id'],r['town_raw'],r['reporting_unit_raw'],kind,
                            r['pdf_pages'],slots(r['candidate_votes_in_ballot_order']),stats(r)))
    for cid,town,name,kind,pages,votes,profile in printed:
        members = stations.pop((town,name))
        assert all(set(v)==set(votes) for _,v,_ in members)
        assert {k:sum(v[k] for _,v,_ in members) for k in votes}==votes,(cid,town,name)
        assert {k:sum(s[k] for _,_,s in members) for k in FIELDS}==profile
        yield cid,town,name,kind,pages,votes,profile,sorted(s for s,_,_ in members)
    assert not stations


def kinmen(office,proof):
    e = read(folder(671 if office=='township' else 672)/'evidence.json')
    stations = {r['id']:r for r in e['precincts']}
    for k,r in stations.items():
        proof[k]=dict(id=k,sourcePR=671 if office=='township' else 672,
                      mappingSheetRow=r.get('mapping_row') or r['mapping_sheet_row'],
                      pages=r.get('pages') or [r['source_pages']['returns']])
    if office=='township':
        for t in e['towns']:
            for r in t['villages']:
                ids = r['precinct_ids']
                rows = [stations.pop(k) for k in ids]
                assert all((p['town'],p['village_raw'])==(t['town'],r['village']) for p in rows)
                assert all(sum(p['votes_by_ballot'][k] for p in rows)==n for k,n in r['votes_by_ballot'].items())
                assert all(sum(p['statistics'][k] for p in rows)==r['statistics'][k] for k in FIELDS)
                yield t['contest_id'],t['town'],r['village'],'village',None,r['votes_by_ballot'],stats(r['statistics']),ids
    else:
        for r in e['villages']:
            ids = r['precinct_ids']
            rows = [stations.pop(k) for k in ids]
            assert all((p['town'],p['village'],p['district'])==(r['town'],r['village'],r['district']) for p in rows)
            for field in ['votes','turnout']:
                assert [sum(v) for v in zip(*(p[field] for p in rows),strict=True)]==r[field]
            profile = dict(zip(e['turnout_fields'],r['turnout'],strict=True))
            votes = {str(a['ballot']):v for a,v in zip(e['candidate_keys_by_district'][r['district']],r['votes'],strict=True)}
            yield r['district'],r['town'],r['village'],'village',None,votes,stats(profile),ids
    assert not stations


def build(code,office,ballot):
    nt = code==NT
    official = '新北市' if nt else '金門縣'
    county = simple(official)
    key = f'2026-{office}-{ballot}'
    mayor = read(OUT/'2026-mayor-regional'/f'{code}.json')
    towns = {u['townOfficial']:u['townCode'] for u in mayor['units']}
    contests = {r['contest_id']:r for r in MAIN['contests'] if r['election_id']=='2026-'+office
                and r['county_name']==county and r['electorate']==ballot}
    by_id = {c['candidacy_id']:c for c in MAIN['candidacies'] if c['contest_id'] in contests}
    roster = {cid:dict(id=cid,candidacyRef=cid,number=c['ballot_number'],name=c['candidate_name'],
                       party=c['party_name'],gender=c['gender'],incumbent=c['incumbent_at_election'],
                       officialElected=c['elected_official'],contestId=c['contest_id']) for cid,c in by_id.items()}
    units = []
    proof = {}
    results = ntp(office,ballot,proof) if nt else kinmen(office,proof)
    for cid,town,label,kind,pages,votes,profile,ids in results:
        cmap = {c['number']:k for k,c in roster.items() if c['contestId']==cid}
        assert set(votes)==set(cmap) and cmap,(cid,votes,cmap)
        assert sum(votes.values())==profile['valid_votes']
        assert profile['valid_votes']+profile['invalid_votes']==profile['ballots_cast']<=profile['registered_voters']
        u = dict(id=f'{DATE}:{cid}:{town}:{label}',county=county,countyCode=code,countyOfficial=official,
                 town=simple(town),townCode=towns[town],townOfficial=town,townCodeStatus='internal_source_key_not_official_code',
                 name=simple(label),nameOfficial=label,sourceCode=None,sourceCodeStatus='not_in_source_pending',
                 districtCode=cid[-2:] if office=='council' else '00',contestId=cid,unitType=kind,
                 statistics=profile,votes=[[cmap[n],v] for n,v in votes.items()],stationIds=ids,
                 sourceGrain='explicit_station_village_mapping',sourceId='official',boundaryStatus='missing',
                 verification='source_and_parent_reconciled',comparability='unverified')
        u['stationEvidence']=[proof[k] for k in ids]
        if pages: u['villagePdfPages']=list(map(int,pages.split('+')))
        if kind=='unresolved': u['scopeReason']='single_line_also_in_merged_scope'
        units.append(u)
    stations = [s for u in units for s in u['stationIds']]
    expected = range(2460,2467) if nt and office=='township' else range(1,2729 if nt else 102)
    assert sorted(stations)==[f'{n:04}' for n in expected]
    checks = 0
    for cid,c in contests.items():
        members = [u for u in units if u['contestId']==cid]
        for k in FIELDS:
            assert sum(u['statistics'][k] for u in members)==c[k],(cid,k)
            checks+=1
        for candidate,r in by_id.items():
            if r['contest_id']!=cid: continue
            assert sum(dict(u['votes'])[candidate] for u in members)==r['votes']
            checks+=1
    if office=='mayor':
        original = {(u['townOfficial'],u['nameOfficial']):u for u in mayor['units']}
        for u in units:
            r=original.pop((u['townOfficial'],u['nameOfficial']))
            assert r['statistics']==u['statistics'] and dict(r['votes'])==dict(u['votes'])
            r['stationIds']=u['stationIds']
            r['stationEvidence']=u['stationEvidence']
            r['stationMappingPRs']=[675,676]
        assert not original
        return mayor
    if office=='council':
        split = [r for r in MAIN['rows'] if r['level']=='town' and r['candidateId'] in by_id]
        for r in split:
            local = [u for u in units if u['town']==simple(r['town'])]
            assert local and sum(dict(u['votes'])[r['candidateId']] for u in local)==r['votes']
            checks+=1
        if nt:
            for group in read(ROOT/'sources/history-council-town-profiles-2026-new-taipei.json')['contests']:
                if group['contest_id'] not in contests: continue
                for r in group['town_profiles']:
                    local = [u for u in units if u['townOfficial']==r['town'] and u['contestId']==group['contest_id']]
                    for k in FIELDS:
                        assert sum(u['statistics'][k] for u in local)==r[k]
                        checks+=1
    tv = crosscheck(code,office,official,units,roster) if ballot=='regional' else dict(
        status='not_listed',scope='新北市议员CSV仅第1至11选区，不用区域票代填。')
    if nt:
        source=read(folder(674)/'evidence.json')['originals'][0].copy()
        source['file']=mayor['provenance'][0]['file']
        if office=='township':source['locator']='縣表4-3 PDF 283'
        prs=[675] if office=='township' else [674,675,677 if ballot=='regional' else 678]
    else:
        source=read(folder(672 if office=='council' else 671)/'evidence.json')['sources'][0].copy()
        source['file']=mayor['provenance'][0]['file']
        prs=[672 if office=='council' else 671]
    source.update(id='official',delivery='official_original',access='record')
    return dict(schemaVersion=1,year=2026,nature='regular',electionDate=DATE,office=office,ballot=ballot,
                countyCode=code,county=county,candidates=list(roster.values()),units=units,provenance=[source],
                verification=dict(nccu=dict(status='not_listed',latestYear=2024),taiwanvotes=tv,
                    cec=dict(status='record',researchPRs=prs,index='sources/villages/2026-ntp-km-evidence.json'),
                    decision='按当届同票种逐所和原印范围对账。合并范围不拆，另有合并记录的单列里不当作整里。'),
                acceptance=dict(parentChecks=checks,reviewer='Work / Codex',date='2026-12-12'))


def refresh():
    evidence_check()
    manifest=read(OUT/'manifest.json')
    summary=[]
    for code,office,ballot in PLANS:
        s=build(code,office,ballot)
        key=f'2026-{office}-{ballot}'
        dest=OUT/key/(code+'.json')
        units=s['units']
        save(dest,s)
        if office=='mayor':continue
        dataset=next((d for d in manifest['datasets'] if d['id']==key),None)
        if dataset is None:
            dataset=dict(id=key,year=2026,office=office,ballot=ballot,counties=[],boundaryVersion=None,
                         verification='source_and_parent_reconciled',independentVerification='pending',
                         expectedVillageCount=None,comparability='unverified')
            manifest['datasets'].append(dataset)
        kinds={k:sum(u['unitType']==k for u in units) for k in ('village','combined','unresolved')}
        entry=dict(code=code,name=s['county'],file=str(dest.relative_to(ROOT)),units=len(units),
                   villages=kinds['village'],combined=kinds['combined'],unresolved=kinds['unresolved'],
                   towns=len({u['town'] for u in units}),sourceDeclaredVillageCount=None,expectedVillageCount=None)
        order=[c['county_name'] for c in MAIN['contests'] if c['election_id']=='2026-mayor']
        counties=[e for e in dataset['counties'] if e['code']!=code]+[entry]
        counties.sort(key=lambda e:order.index(e['name']))
        shards=[read(ROOT/e['file']) for e in counties]
        count=len({r['county_name'] for r in MAIN['contests'] if r['election_id']=='2026-'+office and r['electorate']==ballot})
        dataset.update(counties=counties,unitCount=sum(e['units'] for e in counties),
                       candidateVoteCells=sum(len(u['votes']) for x in shards for u in x['units']),
                       parentChecks=sum(x['acceptance']['parentChecks'] for x in shards),
                       coverage=dict(status='partial',expectedCounties=count,includedCounties=len(counties)),
                       sourceFiles=[p for x in shards for p in x['provenance']])
        summary.append(dict(**entry,dataset=key,checks=s['acceptance']['parentChecks'],voteCells=sum(len(u['votes']) for u in units),
                            stations=sum(len(u['stationIds']) for u in units),verification=s['verification']))
        print(key,code,len(units),summary[-1]['voteCells'],kinds)
    manifest['datasets'].sort(key=lambda d:(-d['year'],d['office'],d['ballot']))
    save(OUT/'manifest.json',manifest)
    save(ROOT/'reports/village-2026-ntp-km.json',dict(date=DATE,nature='regular',batches=summary,
          existingMayorUnitsReconciled=1039,newMayorStationLinks=2728))


if __name__=='__main__':
    refresh()
