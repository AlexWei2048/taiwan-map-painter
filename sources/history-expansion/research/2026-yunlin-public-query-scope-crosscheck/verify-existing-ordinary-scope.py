"""Prove #885's two ordinary scopes were already released; no write to production."""
import hashlib,json,sys
from pathlib import Path as P
main,live,archive,base=sys.argv[1:]
main,live,archive=map(P,(main,live,archive))
root=P(__file__).resolve().parent
sha=lambda b:hashlib.sha256(b).hexdigest()
read=lambda p:json.loads(p.read_bytes())
sources=read(root/'sources.json')
exceptions=read(root/'exceptions.json')
for n,v in sources.items():assert sha((archive/n).read_bytes())==v['sha256'],n
out=[]
for bl in ('mayor','council','township'):
    n=f'2026-{bl}-regional.json'
    old=read(archive/n); now=read(main/n)
    after=main/n
    assert after.read_bytes()==(live/n).read_bytes(),n
    matches=[]
    for st in ('0061','0475'):
        proof=exceptions['scopedBulletinTranscription'][st]
        [r]=[u for u in now['units'] if st in u.get('stationIds',[])]
        [past]=[u for u in old['units'] if u['id']==r['id']]
        [e]=[x for x in r['stationEvidence'] if x['id']==st and x.get('sourcePR')==885]
        assert (e['neighborhoodsOfficial'],e['pages'],e['scope'])==(proof['neighbors'],[proof['page']],'ordinary_ballot_only')
        assert e['sourceCommit']=='017fbcc92f68f5310fcf55287e86c6553312c041'
        assert e['sourceURL']==sources[proof['document']]['url']
        assert r['nameOfficial']==proof['village']
        for k in ('statistics','votes','stationIds','boundaryStatus','comparability'): assert r[k]==past[k],(r['id'],k)
        matches.append(dict(station=st,unitId=r['id'],village=r['nameOfficial'],scopeEvidence=e,statisticsUntouched=True,votesUntouched=True))
    out.append(dict(path=f'assets/village-elections/2026-{bl}-regional/10009.json',identicalMainAndLiveSha256=sha(after.read_bytes()),records=matches))
print(json.dumps(dict(base=base,scope='existing_ordinary_scope_already_live_no_reimport',
 receipts='reports/research-handoffs/20261213-yunlin-ordinary-neighborhood-acceptance.md',
 sourceFiles={n:sources[n] for n in ('taixi.pdf','county-bulletin.pdf','01.json','02.json','03.json','returns.zip')},
 originalLookedAt={'taixi.pdf':{'physicalPage':2,'station':'0061','range':'和豐村21–27、32–37鄰'},
                   'county-bulletin.pdf':{'physicalPage':2,'stations':{'0475':'文化里1–12鄰','0476':'文化里13–21鄰'}}},
 records=out,countySourcesReplayedWithSeparateVerifyPy=exceptions['counts'],
 retainedNotReallocated=[v for v in exceptions['douliu0475ReturnEvidence'] if v['ballot'] in ('plains','mountain')],
 remaining=['全县线上村里标签对账不能证明其余所的精确辖邻。','0475山地仍为镇东里、文化里合报，保留5有效票，不套普通票辖区。']),ensure_ascii=False,indent=2,sort_keys=True))
