"""Adapt #821's three existing archives for the read-only replay adopted in #904."""
import argparse, csv, gzip, hashlib, importlib.util, io, json, tarfile, tempfile, zipfile
from pathlib import Path

CODE='10007'
FIELDS=('valid_votes','invalid_votes','ballots_cast','registered_voters')
BALLOTS=('regional','plains','mountain')
def sha(b):return hashlib.sha256(b).hexdigest()
def j(p):return json.loads(p.read_bytes())
def csv_bytes(rows):
    b=io.StringIO(newline='')
    w=csv.DictWriter(b,fieldnames=list(rows[0]),lineterminator='\n')
    w.writeheader(); w.writerows(rows)
    return b.getvalue().encode()
def pack(data):
    b=io.BytesIO()
    with tarfile.open(fileobj=b,mode='w') as t:
        for f,content in sorted(data.items()):
            m=tarfile.TarInfo(f);m.size=len(content)
            t.addfile(m,io.BytesIO(content))
    return gzip.compress(b.getvalue(),mtime=0)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for f in ('research','archive','base','report'): p.add_argument(f,type=Path)
    p.add_argument('--baseline',required=True);p.add_argument('--research-head',required=True)
    a=p.parse_args()
    manifest_file=a.research/'changhua-intake-manifest.json'
    m=j(manifest_file); orig=m['sourceWorkbook']
    runner=a.base/'scripts/build_council_precinct_intake_2026.py'
    spec=importlib.util.spec_from_file_location('verified_release_builder',runner)
    v=importlib.util.module_from_spec(spec);spec.loader.exec_module(v);v.ROOT=a.base
    raw=a.archive.read_bytes();assert sha(raw)==orig['zipSha256']==v.ZIP_SHA
    inputs={}
    files={}
    stable=set()
    shard=j(a.base/'assets/village-elections/2026-council-regional/10007.json')
    mapped=v.unique(((station,u) for u in shard['units'] for station in u['stationIds']),lambda x:x[0])
    aliases=[]
    for ballot in BALLOTS:
        f=f'changhua-{ballot}-intake.tar.gz'
        source=(a.research/f).read_bytes();assert sha(source)==m['candidateArchivesSha256'][f]
        with tarfile.open(fileobj=io.BytesIO(source)) as t:
            payload={}
            for f0 in t:
                assert f0.isfile() and f0.name not in payload
                payload[f0.name]=t.extractfile(f0).read()
        table={}
        for fn in ('station-voting-statistics.csv','station-candidate-votes.csv'):
            rows=list(csv.DictReader(io.StringIO(payload[fn].decode('utf-8-sig'))))
            table[fn]=rows
        profiles=v.unique(table['station-voting-statistics.csv'],v.key)
        scope={}
        if ballot!='regional':
            scope=v.unique(json.loads(payload['held-scope-evidence.json']),lambda r:(r['contestId'],r['station']))
            assert scope.keys()=={(r['district_id'],r['station']) for r in profiles.values()}
        for k,r in profiles.items():
            assert k not in stable; stable.add(k)
            assert r['ballot']==ballot and r['county_code']==CODE
            assert (bool(r['unit_id']))==(ballot=='regional')
            rawlines=json.loads(r['original_village_lines_json'])
            if ballot=='regional':
                assert len(rawlines)==1
                _,u=mapped[r['station']]
                assert (r['unit_id'],r['district_id'],r['town_name'])==(u['id'],u['contestId'],u['townOfficial'])
                names=[u['nameOfficial']]
                if rawlines!=names:
                    aliases.append(dict(station=r['station'],original=rawlines[0],existingOfficial=u['nameOfficial']))
            else:
                s=scope[(r['district_id'],r['station'])]
                assert (s['sourceSheet'],s['sourceRows'],s['originalExcelLines'])==(r['source_sheet'],json.loads(r['source_rows_json']),rawlines)
                names=s['evidenceOnlyScopeVillages']
            r['scope_members_json']=json.dumps(names,ensure_ascii=False,separators=(',',':'))
        for r in table['station-candidate-votes.csv']:
            q=profiles[v.key(r)]
            assert r['source_sheet']==q['source_sheet']
            assert json.loads(r['source_rows_json'])==json.loads(q['source_rows_json'])
            assert r['original_village_lines_json']==q['original_village_lines_json']
            source_rows=json.loads(r['source_rows_json'])
            assert len(source_rows)==len(json.loads(r['original_village_lines_json']))
            assert int(r['source_excel_row'])==source_rows[0]
            r['source_continuation_excel_row']=';'.join(map(str,source_rows[1:]))
            r['original_village_label']=''.join(json.loads(r['original_village_lines_json']))
        for name,rows in table.items(): files[ballot+'/'+name]=csv_bytes(rows)
        inputs[ballot]={'statisticsRows':len(profiles),'votes':len(table['station-candidate-votes.csv']),
                        'heldScopeRowsSeparate':len(scope)}
    published=set()
    intake=a.base/'assets/village-precincts/2026-council-intake.json'
    published_manifest=j(intake)
    for b in BALLOTS:
        f=a.base/f'assets/village-precincts/2026-council-{b}.json'
        meta,=[r for r in published_manifest['files'] if r['ballot']==b]
        assert sha(f.read_bytes())==meta['sha256']
        d=j(f);assert (d['date'],d['ballot'],d['office'])==(v.DATE,b,'council')
        for r in d['stations']:
            k=(r['countyCode'],v.DATE,'council',b,r['contestId'],r['station'])
            assert k not in published;published.add(k)
    assert len(published)==published_manifest['totals']['stationRows']
    assert not published.intersection(stable), 'The latest official dataset already has candidate rows'
    candidate=pack(files)
    bridge=dict(countyCode=CODE,electionDate=v.DATE,
          officialWorkbook=dict(url=orig['workbook'],zipSha256=orig['zipSha256'],xlsSha256=orig['memberSha256']),
          package=dict(file='candidate.tar.gz',sha256=sha(candidate),members={n:sha(b) for n,b in files.items()}))
    history=j(a.base/'assets/history-2026.json')
    rows={b:[] for b in BALLOTS}
    with tempfile.TemporaryDirectory() as td,zipfile.ZipFile(io.BytesIO(raw)) as z:
        assert z.testzip() is None
        cache=Path(td)/CODE; cache.mkdir()
        (cache/'manifest.json').write_text(json.dumps(bridge,sort_keys=True))
        (cache/'candidate.tar.gz').write_bytes(candidate)
        rep=v.replay((CODE,821,a.research_head,'2026-changhua-council-official-precinct-workbook',
                      10,22228,3261,591,orig['memberSha256'],sha(candidate)),z,Path(td),history,rows)
    assert rep['counts']==dict(continuationRows=180,stationRows=3261,voteCells=22228),rep
    assert all(r['unitId'] is None for b in ('plains','mountain') for r in rows[b])
    status=dict(status='read_only_candidate_replayed_not_production',sourceResearchPR=821,sourceHead=a.research_head,
          referenceMain=a.baseline,officialReplayScriptSha256=sha(runner.read_bytes()),
          publishedFourCityManifestSha256=sha(intake.read_bytes()),originalManifestSha256=sha(manifest_file.read_bytes()),
          overlapStationBallotKeys=0,existingReleaseStationBallotKeys=len(published),researchArchives=inputs,replay=rep,regionalLabelVariants=aliases,
          candidateStationHashes={b:sha(json.dumps(rows[b],ensure_ascii=False,separators=(',',':')).encode()) for b in BALLOTS},
          productionWrites=0,newVillageVotes=0,newVillageMappings=0,
          note='The normalized pack exists only in temporary memory/cache. Existing archived scope rows retain original grain.')
    a.report.write_text(json.dumps(status,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
    print(rep['counts'],rep['ballots'])

if __name__=='__main__':main()
