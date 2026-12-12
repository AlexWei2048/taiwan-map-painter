"""Replay 2026 general electorate batches. Refuse incomplete or duplicate partitions."""
import csv
import gzip
import hashlib
import io
import re
import unicodedata
from collections import defaultdict
from urllib.parse import quote

from build_village_local_2026 import ROOT, OUT, FIELDS, simple, read, save

INDEX = read(ROOT/'sources/villages/2026-regular-evidence.json')
MAIN = read(ROOT/'assets/history-2026.json')
OFFICES = {'mayor':'縣市長','township':'鄉鎮市長','council':'縣市議員'}
# Official county, physical stations, statistical groups, assignment, turnout, returns by office
AREAS = {
    '10005': ('苗栗縣',508,277,740,731,732,734,735),
    '10009': ('雲林縣',638,392,701,None,698,699,700),
    '10013': ('屏東縣',740,443,685,None,679,680,681),
    '10016': ('澎湖縣',121,96,687,None,688,688,689),
    '10002': ('宜蘭縣',436,237,696,713,715,717,719),
    '10015': ('花蓮縣',344,178,693,722,723,724,726),
    '10014': ('臺東縣',236,139,702,708,703,705,706),
    '09007': ('連江縣',12,11,694,712,712,712,712),
}
PDF = { '10009':'38395c23-7329-43d1-a4ea-2d9740370e8d',
        '10013':'ac887837-c99c-4d84-be9d-7abcb362bc3b',
        '10016':'1262a878-b6ea-4529-b9b7-5ac58f1223f2' }
DATE = '2026-11-28'


def file(pr, name):
    pkg = INDEX[str(pr)]
    path = ROOT/pkg['directory']/name
    assert hashlib.sha256(path.read_bytes()).hexdigest() == pkg['sha256'][name], path
    return path


def records(pr, name):
    path = file(pr, name)
    data = gzip.decompress(path.read_bytes()) if name.endswith('.gz') else path.read_bytes()
    return list(csv.DictReader(io.StringIO(data.decode('utf-8-sig'))))


def clean(s):
    return ''.join(unicodedata.normalize('NFKC', s).split())


def scope(pr):
    if pr == 740:
        return [(r['station'],r['town'],r['village']) for r in read(file(pr,'general-precinct-scope.json'))]
    if pr == 696:
        return [(r[0],r[1],r[4]) for r in read(file(pr,'evidence.json'))['precincts']]
    if pr == 693:
        return [(r['station'],r['town'],r['village']) for r in read(file(pr,'assignments.json'))['precincts']]
    if pr == 694:
        return [(r['station'],r['town'],'、'.join(r['members'])) for r in read(file(pr,'evidence.json'))['precincts']]
    name, k, t, v = {
        685:('general-neighborhoods.csv','station','historical_town','general_village_original'),
        701:('general-village-reference.csv','precinct','town_original','village_original'),
        687:('station-neighborhoods.csv','station','historical_town','village_original'),
        702:('polling-assignments.csv','station','town_raw','village_raw')
    }[pr]
    return [(r[k],r[t],r[v]) for r in records(pr,name)]


def tabulated(pr, office):
    if pr in [679,680]:
        files = [f'precincts-{i:02}.csv' for i in range(1,5)]
    elif pr == 700:
        files = [f'd{i}-precincts.csv' for i in range(1,7)]
    else:
        files = [{681:'regional.csv',688:office+'-precincts.csv',689:'council-villages-derived.csv'}.get(pr,'precincts.csv')]
    for name in files:
        for r in records(pr,name):
            stations = (r.get('station_codes') or r.get('station') or r.get('station_code') or r['precinct']).split(';')
            town = r.get('town_original') or r.get('town_raw') or r['historical_town']
            village = next(r[k] for k in ['reported_village','reported_scope','village_raw','village_original','source_village_scope'] if k in r)
            if pr in (681,688,689):
                votes = dict(p.split(':') for p in (r.get('votes_by_ballot_number') or r['candidate_votes_by_ballot_number']).split(';'))
            elif pr == 680:
                votes = {str(i):n for i,n in enumerate(r['candidate_votes_in_ballot_order'].split(';'),1)}
            else:
                votes = {k.split('_')[1]:n for k,n in r.items() if re.fullmatch(r'votes?_\d+',k) and n!=''}
            contest = 'council:10009:0'+name[1] if pr==700 else r.get('contest_id')
            yield stations,town,village,contest,r,votes,{}


def web_rows(pr, turnout, code, office):
    plain = turnout in [708,712]
    stats = records(turnout,'station-voting-statistics.csv'+('' if plain else '.gz'))
    votes = records(pr,{708:'station-candidate-returns.csv',712:'station-votes.csv'}.get(turnout,'station-candidate-votes.csv.gz'))
    def eligible(r):
        assert r['county_code']==code and r['election_date']==DATE
        return r['office']==office and r.get('ballot',r.get('electorate','regional'))=='regional'
    by_station = defaultdict(dict)
    for r in filter(eligible,votes):
        key = r['station']
        n = r.get('candidate_number') or r['ballot_number']
        assert n not in by_station[key]
        by_station[key][n] = r
    for row in filter(eligible,stats):
        key = row['station']
        cells = by_station.pop(key)
        town = row.get('town_name') or row['town_raw']
        assert all((r.get('town_name') or r['town_raw'])==town for r in cells.values())
        ids = {n:r.get('candidate_id') or r['candidacy_id'] for n,r in cells.items()}
        contest, = {cid.rsplit(':',1)[0] for cid in ids.values()}
        assert row.get('district_id',contest)==contest
        if row.get('district'): assert int(contest.split(':')[-1])==int(row['district'])
        yield [key],town,None,contest,row,{n:r['votes'] for n,r in cells.items()},ids
    assert not by_station


def crosscheck(code,office,official,units,roster):
    path = ROOT/f'sources/villages/taiwanvotes/{office}/2026/{code}.csv.gz'
    raw = gzip.decompress(path.read_bytes())
    tv = {}
    def key(t,v,d,n):
        return (simple(clean(t)),tuple(sorted(simple(clean(v)).split('、'))),d,n)
    for r in csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))):
        assert r['縣市']==official and r['屆期']=='2026'
        district = re.search(r'第(\d+)選舉區',r['選區'])[1].zfill(2) if office=='council' else '00'
        k = key(r['鄉鎮市區'],r['村里'],district,r['號次'])
        assert k not in tv
        tv[k] = int(r['得票數'].replace(',','')),r['候選人']
    differences = []
    for u in units:
        for cid,n in u['votes']:
            c = roster[cid]
            k = key(u['townOfficial'],u['nameOfficial'],u['districtCode'],c['number'])
            assert k in tv,(code,k, list(tv)[:1])
            value, name = tv.pop(k)
            assert n==value,(k,n,value)
            if simple(name)!=c['name'] and [name,c['name']] not in differences:
                differences.append([name,c['name']])
    assert not tv,(code,len(tv))
    return dict(status='record',file=str(path.relative_to(ROOT)),sha256=hashlib.sha256(raw).hexdigest(),
                url='https://www.taiwanvotes.tw/data/csv/'+quote(('原住民區長' if code=='65000' and office=='township' else OFFICES[office])+f'_2026_{official}.csv'),
                matchingCells=sum(len(u['votes']) for u in units),displayVariants=differences)


def build(code, office):
    official,count,expected,mapping,turnout,*returns = AREAS[code]
    county = simple(official)
    pr = returns[list(OFFICES).index(office)]
    scopes = scope(mapping)
    lookup = {s:(clean(t),clean(v),i) for i,(s,t,v) in enumerate(scopes,1)}
    assert len(scopes)==len(lookup)==count and set(lookup)=={f'{i:04d}' for i in range(1,count+1)}
    contests = {r['contest_id']:r for r in MAIN['contests'] if r['election_id']=='2026-'+office
                and r['county_name']==county and r['electorate']=='regional'}
    towncodes = {r['district_name']:r['contest_id'].split(':')[-1] for r in MAIN['contests']
                 if r['election_id']=='2026-township' and r['county_name']==county}
    candidates = {c['candidacy_id']:c for c in MAIN['candidacies'] if c['contest_id'] in contests}
    roster = {cid:dict(id=cid,candidacyRef=cid,number=c['ballot_number'],name=c['candidate_name'],
                      party=c['party_name'],officialElected=c['elected_official'],gender=c['gender'],
                      incumbent=c['incumbent_at_election'],contestId=c['contest_id'])
              for cid,c in candidates.items()}
    totals = defaultdict(int)
    grouped = {}
    seen = set()
    rows = web_rows(pr,turnout,code,office) if turnout else tabulated(pr,office)
    for stations,town,label,contest,row,votes,ids in rows:
        contest = contest or 'mayor:'+code
        town = clean(town)
        village = lookup[stations[0]][1]
        assert label is None or clean(label)==village,(code,stations,label,village)
        assert contest in contests and simple(town) in towncodes,(contest,town)
        if office=='township': assert towncodes[simple(town)]==contest.split(':')[-1]
        numbers = {c['number']:cid for cid,c in roster.items() if c['contestId']==contest}
        assert numbers and set(numbers)==set(votes) and (not ids or numbers==ids),(contest,stations,ids,numbers)
        stats = {f:int(row[f]) for f in FIELDS}
        assert min(stats.values())>=0 and min(map(int,votes.values()))>=0
        assert sum(map(int,votes.values()))==stats['valid_votes']
        assert stats['valid_votes']+stats['invalid_votes']==stats['ballots_cast']<=stats['registered_voters']
        group = grouped.setdefault((town,village),dict(contest=contest,stations=[],stats=defaultdict(int),votes=defaultdict(int)))
        assert group['contest']==contest
        for s in stations:
            assert s not in seen and lookup[s][:2]==(town,village),(s,town,village)
            seen.add(s)
            group['stations'].append(s)
        for k,n in stats.items(): group['stats'][k]+=n
        for k,n in votes.items():
            group['votes'][numbers[k]]+=int(n)
            totals[numbers[k]]+=int(n)
    assert seen==set(lookup) and len(grouped)==expected,(code,len(grouped),len(seen))
    assert totals=={cid:c['votes'] for cid,c in candidates.items()}
    units = []
    for (town,village),g in grouped.items():
        contest = g['contest']
        tid = towncodes[simple(town)]
        district = contest.split(':')[-1] if office=='council' else '00'
        units.append(dict(id=f'{DATE}:{contest}:{town}:{village}',county=county,countyOfficial=official,countyCode=code,
            town=simple(town),townOfficial=town,townCode=tid,townCodeStatus='same_election_township_contest_key',
            name=simple(village),nameOfficial=village,sourceCode=None,sourceCodeStatus='not_in_source_pending',
            districtCode=district,contestId=contest,unitType='combined' if '、' in village else 'village',
            statistics=g['stats'],votes=sorted(g['votes'].items(),key=lambda v:int(roster[v[0]]['number'])),
            stationIds=g['stations'],sourceRows=[lookup[s][2] for s in g['stations']],
            sourceGrain='explicit_station_village_mapping',sourceId=str(pr),
            verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
    checks = len(totals)
    for cid,c in contests.items():
        for f in FIELDS:
            assert sum(u['statistics'][f] for u in units if u['contestId']==cid)==c[f],(cid,f)
            checks+=1
    for t in towncodes:
        members = [u for u in units if u['town']==t]
        assert members,(county,t)
        raw = {r['candidateId']:r['votes'] for r in MAIN['rows'] if r['type']==office and r['county']==county
               and r['level']=='town' and r['town']==t and r['electorate']=='regional'}
        assert raw=={cid:sum(dict(u['votes'])[cid] for u in members) for cid,_ in members[0]['votes']},(office,t,raw)
        if office!='township': checks+=len(raw)
        if office=='mayor':
            profile, = [p for p in MAIN['townProfiles'] if p['office']=='mayor' and p['county']==county and p['town']==t]
            for f in FIELDS:
                assert sum(u['statistics'][f] for u in members)==profile[f]
                checks+=1
    tv = crosscheck(code,office,official,units,roster)
    source = dict(id=str(pr),file=INDEX[str(pr)]['handoff'],delivery='official_original',access='record',
                  url='https://web.cec.gov.tw/api/file/'+PDF[code]+'.pdf' if code in PDF else 'https://vote.cec.gov.tw/2026-local/zh-TW/indexP.html')
    evidence = dict(mapping=mapping,statistics=turnout or pr,returns=pr,sourceRows='1-based assignment record index, excluding header',
                    index='sources/villages/2026-regular-evidence.json')
    if mapping==696: evidence['amendment']=721
    if mapping==693: evidence['neighborhoodWarning']='泰昌里14邻重列于0304与0305，均属同里。仅按所号各计一次，邻别归属待核。'
    return dict(schemaVersion=1,year=2026,nature='regular',electionDate=DATE,office=office,ballot='regional',
                countyCode=code,county=county,candidates=list(roster.values()),units=units,provenance=[source],
                verification=dict(nccu=dict(status='not_listed',catalog='https://vote.nccu.edu.tw/cec/ceclist.asp',latestYear=2024),
                    taiwanvotes=tv,cec=dict(status='record',evidence=evidence),
                    decision='以当届公告一般选民辖区和逐所票表核算，按选区、乡镇、村里和号次核对TaiwanVotes。姓名显示异文保留主库，不算独立三源。'),
                acceptance=dict(parentChecks=checks,reviewer='Work / Codex',date='2026-12-12'))


def refresh():
    path = OUT/'manifest.json'
    manifest = read(path)
    batch = []
    for office in OFFICES:
        name = f'2026-{office}-regional'
        old = next((d for d in manifest['datasets'] if d['id']==name),None)
        entries = {e['code']:e for e in old['counties']} if old else {}
        verified = {code:build(code,office) for code in AREAS}
        for code,s in verified.items():
            dest = OUT/name/(code+'.json')
            units = s['units']
            combined = sum(u['unitType']=='combined' for u in units)
            save(dest,s)
            entries[code] = dict(code=code,name=s['county'],file=str(dest.relative_to(ROOT)),units=len(units),
                villages=len(units)-combined,combined=combined,towns=len({u['town'] for u in units}),
                sourceDeclaredVillageCount=None,expectedVillageCount=None)
            batch.append(dict(office=office,county=s['county'],code=code,ballot='regional',
                contests=len({u['contestId'] for u in units}),stations=sum(len(u['stationIds']) for u in units),
                single=len(units)-combined,combined=combined,statistics=len(units)*4,
                voteCells=s['verification']['taiwanvotes']['matchingCells'],checks=s['acceptance']['parentChecks'],
                evidence=s['verification']))
        order = [r['county_name'] for r in MAIN['contests'] if r['election_id']=='2026-mayor']
        counties = sorted(entries.values(),key=lambda e:order.index(e['name']))
        shards = [read(ROOT/e['file']) for e in counties]
        expected = len({r['county_name'] for r in MAIN['contests'] if r['election_id']=='2026-'+office})
        assert len(counties)<expected
        dataset = dict(id=name,year=2026,office=office,ballot='regional',counties=counties,
            unitCount=sum(c['units'] for c in counties),candidateVoteCells=sum(len(u['votes']) for s in shards for u in s['units']),
            parentChecks=sum(s['acceptance']['parentChecks'] for s in shards),boundaryVersion=None,
            verification='source_and_parent_reconciled',independentVerification='pending',
            expectedVillageCount=None,comparability='unverified',coverage=dict(status='partial',expectedCounties=expected,
            includedCounties=len(counties)),sourceFiles=[p for s in shards for p in s['provenance']])
        if old: manifest['datasets'].remove(old)
        manifest['datasets'].append(dataset)
        print(name, dataset['unitCount'],dataset['candidateVoteCells'],dataset['parentChecks'])
    manifest['datasets'].sort(key=lambda d:(-d['year'],d['office'],d['ballot']))
    save(path,manifest)
    save(ROOT/'reports/village-2026-precincts.json',dict(date=DATE,nature='regular',batches=batch,
        totals={k:sum(b[k] for b in batch) for k in ['contests','stations','single','combined','statistics','voteCells','checks']}))


    if (ROOT/'sources/villages/2026-ntp-km-evidence.json').exists():
        from build_village_2026_ntp_km import refresh as followup
        followup()


if __name__=='__main__':
    refresh()
