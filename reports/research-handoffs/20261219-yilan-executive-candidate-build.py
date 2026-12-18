import csv,gzip,hashlib,json
from pathlib import Path
from collections import Counter
fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
held='township:10002:10002110'
expected_sha={'yilan-history.json':'5b0b2f3990133997c73310325722e64e0a32b410b8fba90f5f6949b09c235f60','yilan-mayor.csv.gz':'ae7fb60bb34f25ee2288c5b45ce780db99a252119073d721b6303e98b9e335cd','yilan-township.csv.gz':'b46b70739226c785fcd39f11d8b4cf5029034d9c4067e9bdb576f88d9559e6e7','713.csv.gz':'03d3d3ca4e1a1d27ba130e6aee656e3b244bdf6a8100dc019af1f91030caf47b'}
def csv_rows(name):
    with gzip.open(name,'rt',encoding='utf-8-sig',newline='') as f:
        return list(csv.DictReader(f))
for name,sha in expected_sha.items():
    assert hashlib.sha256(Path(name).read_bytes()).hexdigest()==sha,name
d=json.loads(Path('yilan-history.json').read_bytes())
base={x['contest_id']:x for x in d['contests']}
names={x['candidate_id']:x for x in d['candidacies']}
out={}
for office in ('mayor','township'):
    rawstat=[x for x in csv_rows('713.csv.gz') if x['office']==office]
    rawvotes=csv_rows('yilan-'+office+'.csv.gz')
    stats={(x['district_id'],x['station']):tuple(int(x[k]) for k in fields) for x in rawstat if x['district_id']!=held}
    by_station=Counter()
    by_candidate=Counter()
    seen=set()
    for x in rawvotes:
        if x['district_id']==held: continue
        k=x['district_id'],x['station']
        assert k in stats and x['ballot']=='regional' and x['election_date']=='2026-11-28'
        a=x['candidate_id']
        assert (k,a) not in seen and names[a]['contest_id']==k[0] and str(names[a]['ballot_number'])==x['candidate_number']
        seen.add((k,a))
        n=int(x['votes'])
        assert n>=0
        by_station[k]+=n
        by_candidate[a]+=n
    assert set(by_station)==set(stats) and all(by_station[k]==v[2] and v[1]==v[2]+v[3] and v[0]>=v[1] for k,v in stats.items())
    assert all(names[a]['votes']==n for a,n in by_candidate.items())
    contests={k[0] for k in stats}
    assert set(by_candidate)=={x['candidate_id'] for x in d['candidacies'] if x['contest_id'] in contests}
    for a in contests:
        selected=[v for k,v in stats.items() if k[0]==a]
        assert tuple(map(sum,zip(*selected)))==tuple(base[a][k] for k in fields),a
    out[office]={"stations":len(stats),"vote_cells":len(seen),"contests":sorted(contests),"held_station_rows":len(rawstat)-len(stats),"held_vote_cells":len(rawvotes)-len(seen)}
assert out['mayor']['stations']==436 and out['township']['stations']==426 and out['township']['held_station_rows']==10
print(json.dumps({"pinned_sha256":expected_sha,"scope":"candidate precheck only, no precinct-to-village mapping","result":out},ensure_ascii=False,indent=2))

rawout=Path("yilan-intake-candidate"); rawout.mkdir(exist_ok=True)
for office in ('mayor','township'):
    ss={(r['district_id'],r['station']):r for r in csv_rows('713.csv.gz') if r['office']==office and r['district_id']!=held}
    manifest=json.loads(Path('cecreplay-'+office+'/manifest.json').read_bytes())
    all_votes={}
    for r in csv_rows('yilan-'+office+'.csv.gz'):
        k=r['district_id'],r['station']
        if k not in ss:
            assert k[0]==held
            continue
        from urllib.parse import urlsplit
        u='/'.join(urlsplit(r['source_url']).path.split('/')[-2:])
        all_votes.setdefault(k,[]).append(dict(candidateId=r['candidate_id'],number=int(r['candidate_number']),votes=int(r['votes']),nameOriginal=r['candidate_name_raw'],source=dict(url=r['source_url'],sha256=manifest[u]['sha256'])))
    obj=dict(schemaVersion=1,status='verified_candidate_not_published',date='2026-11-28',office=office,countyCode='10002',ballot='regional',noNewVillageMapping=True,stations=[dict(countyCode='10002',contestId=k[0],station=k[1],townOfficial=v['town_name'],townCode=v['town_code'],existingVillageId=None,scopeStatus='official_station_only_no_village_scope_assertion',statistics={a:int(v[a]) for a in fields},statisticsSource=dict(pr=713,url=v['source_url']),votes=sorted(all_votes[k],key=lambda v:v['number'])) for k,v in sorted(ss.items())])
    assert len(obj['stations'])==out[office]['stations'] and sum(len(s['votes']) for s in obj['stations'])==out[office]['vote_cells']
    raw=(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n').encode()
    file=rawout/(office+'.json.gz')
    file.write_bytes(gzip.compress(raw,mtime=0))
    print(office,hashlib.sha256(file.read_bytes()).hexdigest(),file.stat().st_size)
