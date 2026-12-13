"""Replay pinned four-city source packages and validate the staged regional-council shards.
Never generate candidate precinct votes from village totals; preserve original ballot denominators.
Run only on the isolated intake branch. All sources are verified against their archived hashes.
"""
import gzip, hashlib, io, json, pathlib, shutil, subprocess, tarfile, tempfile
from collections import Counter
from urllib.parse import urlparse
from urllib.request import Request, urlopen
ROOT=pathlib.Path(__file__).resolve().parents[1]
REPORT=ROOT/'reports/research-handoffs/20261213-four-metros-regional-council-intake.json'
BASE='6ed5ae4e350cc8154a275ffd0fd78c9d148b1b0a'
PREFIX=ROOT/'sources/history-expansion/research'
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
def read(p):
    return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def write(p,obj):
    p.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
def git(*args):
    return subprocess.check_output(['git',*args],cwd=ROOT)
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def archive_research(name,ref):
    rel='sources/history-expansion/research/'+name
    handoff='reports/research-handoffs/'+name+'.md'
    git('fetch','--no-tags','origin',ref)
    git('checkout',ref,'--',rel,handoff)
    return ROOT/rel
def replay(folder,supplement_dest):
    with tempfile.TemporaryDirectory() as d:
        work=pathlib.Path(d); members={}
        for archive in sorted(folder.glob('*.tar.gz')):
            with tarfile.open(archive) as t:
                for m in t.getmembers():
                    if m.isfile(): members[m.name.removeprefix('./')]=archive
                t.extractall(work,filter='data')
        for p in folder.iterdir():
            if p.suffix=='.py' or p.name in ('sources.json','areas.txt'):
                shutil.copyfile(p,work/p.name)
        source=read(work/'sources.json')
        supplemental=[]
        for n,info in source.items():
            p=work/n
            if not p.exists():
                p.parent.mkdir(parents=True,exist_ok=True)
                url=info['url']; parsed=urlparse(url)
                if parsed.hostname=='raw.githubusercontent.com':
                    a=parsed.path.strip('/').split('/')
                    assert a[:2]==['AlexWei2048','taiwan-map-painter'] and len(a[2])==40
                    git('fetch','--no-tags','origin',a[2])
                    p.write_bytes(git('show',a[2]+':'+ '/'.join(a[3:])))
                    if n.startswith('raw/'): supplemental.append(n)
                else:
                    matches=[q for q in work.rglob(pathlib.Path(n).name) if q.is_file() and q!=p and sha(q)==info['sha256']]
                    if matches:
                        shutil.copyfile(matches[0],p)
                    else:
                        assert parsed.scheme=='https' and parsed.hostname in ('web.cec.gov.tw','info.cec.gov.tw','vote.cec.gov.tw','taiwanvotes.tw','www.taiwanvotes.tw'),url
                        with urlopen(Request(url,headers={'User-Agent':'IslandPalette original replay/1.0'}),timeout=90) as response:
                            p.write_bytes(response.read())
                    supplemental.append(n)
            assert sha(p)==info['sha256'],(folder.name,n)
        if supplemental:
            # Deterministic tar metadata; never overwrite a parallel intake archive.
            buf=io.BytesIO()
            with tarfile.open(fileobj=buf,mode='w') as t:
                for n in sorted(supplemental):
                    payload=(work/n).read_bytes()
                    item=tarfile.TarInfo(n); item.size=len(payload); item.mtime=0; item.mode=0o644
                    t.addfile(item,io.BytesIO(payload))
                    members[n]=supplement_dest
            supplement_dest.write_bytes(gzip.compress(buf.getvalue(),mtime=0))
        subprocess.run(['python',str(work/'verify.py')],cwd=work,check=True)
        outputs=list((work/'out').iterdir())
        assert len(outputs) in (6,7),(folder.name,len(outputs))
        for p in outputs:
            assert read(p)==read(folder/p.name),(folder.name,p.name)
        assert {'station-statistics.json.gz','village-returns.json.gz','metrics.json'} <= {p.name for p in outputs}
        return source,members
def aggregate(rows,k):
    c=Counter()
    for row in rows: c.update(row[k])
    return dict(c)
def main():
    report=read(REPORT)
    parent=read(ROOT/'assets/history-2026.json')
    maps={r['id']:r for i in range(1,6) for r in read(ROOT/f'assets/map-villages-current-{i}.json')}
    manifest=read(ROOT/'assets/village-elections/manifest.json')
    dataset=next(d for d in manifest['datasets'] if d['id']=='2026-council-regional')
    results=[]
    for b in report['batches']:
        city,co=b['city'],b['co']
        folder=archive_research(f'2026-{city}-regional-council-village-returns',b['ref'])
        scope=archive_research(f'2026-{city}-mayor-village-returns',b['scopeRef'])
        scope_sources,scope_members=replay(scope,folder/'council-scope-supplemental-originals.tar.gz')
        sources,members=replay(folder,folder/'council-intake-supplemental-originals.tar.gz')
        original=read(folder/'village-returns.json.gz')
        stations={x['station']:x for x in read(folder/'station-statistics.json.gz')}
        scope_index={x['station']:x for x in read(scope/'station-statistics.json.gz')}
        assert set(stations)==set(scope_index) and len(stations)==b['stations']
        shard_path=ROOT/f'assets/village-elections/2026-council-regional/{co}.json'
        shard=read(shard_path)
        index={(x['contestId'],x['townCecId'],x['villageCecId']):x for x in original}
        assert len(index)==len(shard['units'])==b['units']
        seen=set()
        for u in shard['units']:
            v=index[u['contestId'],u['cecTownId'],u['cecVillageId']]
            assert u['statistics']==v['statistics'] and dict(u['votes'])==v['candidateVotes']
            assert u['stationIds']==v['stationNumbers'] and u['candidateSource']==v['candidateSource']
            assert u['sourceCode'] is None and u['boundaryStatus']=='missing' and u['comparability']=='unverified'
            feature=maps[u['referenceMapId']]
            assert feature['county']==u['county'] and feature['town']==u['town'] and feature['name']==u['name']
            rs=[]
            for e in u['stationEvidence']:
                sid=e['id']; assert sid in u['stationIds'] and sid not in seen
                seen.add(sid); s=stations[sid]; original_scope=scope_index[sid]; rs.append(s)
                for k in ('townCecId','villageCecId','village','town','referenceMapId','scopeNoticeFile','scopeGeneralNeighborsRaw'):
                    assert s[k]==original_scope[k],(city,sid,k)
                assert s['contestId']==u['contestId'] and s['village']==u['nameOfficial'] and s['town']==u['townOfficial']
                assert e['sourcePR']==b['scopePR'] and e['sourceFile']==s['scopeNoticeFile']
                assert e['neighborhoodsOfficial']==s['scopeGeneralNeighborsRaw']
                assert e['statisticsPage']==s['statisticsPage'] and e['statisticsRow']==s['statisticsRow']
                if co=='64000': assert e['mappingSheetRow']==s['scopeNoticeExpandedRow']==original_scope['scopeNoticeExpandedRow']
                else: assert e['pages']==[s['scopeNoticePage']]==[original_scope['scopeNoticePage']]
            assert aggregate(rs,'statistics')==u['statistics']
        assert seen==set(stations)
        assert sum(len(u['votes']) for u in shard['units'])==b['cells']
        roster={x['candidacy_id']:x for x in parent['candidacies']}
        for c in shard['candidates']:
            p=roster[c['id']]
            assert (c['name'],c['gender'],c['number'],c['officialElected'])==(p['candidate_name'],p['gender'],p['ballot_number'],p['elected_official'])
        provenance=[]
        for label,ss,mm in ((str(b['pr']),sources,members),(str(b['scopePR']),scope_sources,scope_members)):
            for n,info in ss.items():
                if n not in mm: continue
                provenance.append(dict(id=label+':'+n,url=info['url'],sha256=info['sha256'],file=str(mm[n].relative_to(ROOT)),archiveMember=n,locator=n,delivery='public_cec_data_distribution' if n=='raw/tv.csv' else 'official_original',access='record'))
        assert any(x['id']==str(b['pr'])+':raw/tv.csv' for x in provenance)
        for path in (folder/'station-statistics.json.gz',folder/'official-page-index.json.gz',folder/'reconciliation.json.gz',folder/'source-differences.json',scope/'station-statistics.json.gz'):
            provenance.append(dict(id=str(b['pr'])+':'+path.parent.name+'/'+path.name,url=f"https://github.com/AlexWei2048/taiwan-map-painter/pull/{b['pr']}",file=str(path.relative_to(ROOT)),sha256=sha(path),locator=path.name,delivery='official_original_transcription',access='record'))
        shard['provenance']=provenance
        write(shard_path,shard)
        results.append(dict(city=city,originalReplay=True,scopeReplay=True,units=b['units'],candidateVoteCells=b['cells'],stations=b['stations'],checks=b['checks'],statisticsFields=b['units']*4))
    report['originalReplay']=results
    report['state']='original_replay_passed_pending_full_ci_and_merge'
    write(REPORT,report)
if __name__=='__main__':main()
