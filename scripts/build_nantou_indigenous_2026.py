#!/usr/bin/env python3
"""Build only the Nantou 2026 indigenous council shards from fixed original research.
No guessing of precinct scope, geometry, codes, zero candidate cells or combined-unit votes.
Run on isolated candidate branch; refuses existing shard/manifest entries."""
import collections as C
import gzip,hashlib,json,tarfile
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
S=ROOT/'sources/history-expansion/research/2026-nantou-indigenous-council-village-returns/'
P=ROOT/'sources/history-expansion/research/2026-nantou-magistrate-village-returns'
OUT=ROOT/'assets/village-elections'
DATE='2026-11-28'
SOURCE='e79a8d0cc7a934ee8e3f28d61290e0e91a56d0b8'
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
def req(b,*x):
    if not b: raise ValueError(x)
def read(p): return json.loads(p.read_text())
def gz(p): return json.loads(gzip.decompress(p.read_bytes()))
def save(p,v):
    p.parent.mkdir(parents=True,exist_ok=True)
    p.write_text(json.dumps(v,ensure_ascii=False,separators=(',',':'))+'\n')
def h(b): return hashlib.sha256(b).hexdigest()
def add(xs):
    out=C.Counter()
    for x in xs: out.update(x)
    return dict(out)
def check(st,v):
    req(set(st)==set(FIELDS) and all(type(n)==int and n>=0 for n in list(st.values())+list(v.values())),'invalid count')
    req(st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters'] and sum(v.values())==st['valid_votes'],'closure',st,v)
def fingerprint():
    for l in (S/'files.sha256').read_text().splitlines():
        digest,name=l.split(None,1); name=name.strip()
        p=(P if name in ('scope-originals.tgz','reference-match.json') else S)/name
        req(h(p.read_bytes())==digest,'archive fingerprint',name)
    raw={}
    for p in sorted(S.glob('raw-pages-*.tgz'))+[S/'ballot-scope-originals.tgz',P/'scope-originals.tgz']:
        with tarfile.open(p) as t:
            for m in t.getmembers():
                if m.isfile(): raw[Path(m.name).name]=t.extractfile(m).read()
    raw['reference-match.json']=(P/'reference-match.json').read_bytes()
    for name,meta in read(S/'source-manifest.json').items():
        req(name in raw and h(raw[name])==meta['sha256'],'original member fingerprint',name)
    return raw
def main():
    raw=fingerprint()
    from lxml import html
    from functools import lru_cache
    @lru_cache(None)
    def table(name):
        doc=html.fromstring(raw[name].decode('utf-8-sig'))
        return [[td.text_content().strip() for td in tr.xpath('./td')] for tr in doc.xpath('//tbody/tr')]
    def num(v): return int(v.replace(',',''))
    st=gz(S/'station-returns.json.gz'); groups=gz(S/'village-units.json.gz')
    req(len(st)==992 and len(groups)==381,'input counts')
    main=read(ROOT/'assets/history-2026.json')
    mayor=read(OUT/'2026-mayor-regional/10008.json')
    towns={x['townOfficial']:x for x in mayor['units']}
    refs={(x['townOfficial'],x['nameOfficial']):x for x in mayor['units']}
    lookup={(x['electorate'],x['station']):(i,x) for i,x in enumerate(st,1)}
    req(len(lookup)==992,'duplicate station')
    manifests=read(OUT/'manifest.json'); lp=ROOT/'sources/villages/research-ledger.json'; ledger=read(lp)
    paths=[]; results=[]; assigned=set()
    prior=read(S/'crosscheck.json')
    prov=[dict(id='768',url='https://github.com/AlexWei2048/taiwan-map-painter/tree/'+SOURCE+'/sources/history-expansion/research/2026-nantou-indigenous-council-village-returns/',file='sources/history-expansion/research/2026-nantou-indigenous-council-village-returns/station-returns.json.gz',locator='逐所票、四项统计与专用辖里，归档原件及指纹',sha256=h((S/'station-returns.json.gz').read_bytes()),delivery='official_original_transcription',access='record'),dict(id='768:scope',url='https://info.cec.gov.tw/vote2026/static/json/tbox/10008/0310008.json',file='sources/history-expansion/research/2026-nantou-indigenous-council-village-returns/ballot-scope-originals.tgz',locator='平地03/山地02当届专用查询原件',sha256=h((S/'ballot-scope-originals.tgz').read_bytes()),delivery='official_original',access='record')]
    raw_stats=raw_votes=scope_checks=0
    for ballot,vc,role in [('plains','03','平地原住民'),('mountain','02','山地原住民')]:
        d=next(x for x in manifests['datasets'] if x['id']=='2026-council-'+ballot)
        p=OUT/d['id']/'10008.json'
        req(not p.exists() and not any(x['code']=='10008' for x in d['counties']),'refuse overwrite',ballot)
        contests={c['contest_id']:c for c in main['contests'] if c['election_id']=='2026-council' and c['county_name']=='南投县' and c['electorate']==ballot}
        roster={c['candidacy_id']:c for c in main['candidacies'] if c['contest_id'] in contests}
        bynum={(c['contest_id'],str(c['ballot_number'])):k for k,c in roster.items()}
        scope=C.defaultdict(set)
        for t in json.loads(raw[vc+'10008.json'])['depts']:
            for v in t['lis']:
                for s in v['tboxs']:
                    label=s['ScopeLiName']
                    if label.startswith('<'): label=html.fromstring(label).text_content()
                    name=v['liName']
                    if label==name or (label.endswith(role+'議員異動至本所') and name in label.removesuffix(role+'議員異動至本所').split('、')):
                        scope[s['tboxNo']].add((v['liCode'],name))
                    else: req(label.startswith(name) and '不含'+role+'議員' in label,'unknown scope',label)
        for x in st:
            if x['electorate']!=ballot: continue
            rr=[a for a in table(x['source']['statisticsFile']) if a[0]==x['station']]
            req(len(rr)==1 and dict(zip(FIELDS,map(num,rr[0][1:5])))==x['statistics'],'raw stats',x['station'])
            raw_stats+=4
            if x['candidateVotes'] is None:
                req(not any(x['statistics'].values()),'zero electorate');continue
            votes={bynum[x['contestId'],a[1]]:num(a[4]) for a in table(x['source']['voteFile'])}
            req(votes==x['candidateVotes'],'raw votes',x['station'])
            raw_votes+=len(votes)
            req(scope[x['station']]=={(v['villageCecId'],v['village']) for v in x['villageMembers']},'raw scope',x['station'])
            scope_checks+=1
        def make(g,unknown=False):
            members=[] if unknown else g['villageMembers']
            labels=[v['village'] for v in members]
            t=towns[g['town']]
            rs=[refs[g['town'],n] for n in labels]
            rawname='第'+g['station']+'投開票所（轄區待核）' if unknown else '、'.join(labels)
            name='第'+g['station']+'投开票所（辖区待核）' if unknown else '、'.join(x['name'] for x in rs)
            ids=[g['station']] if unknown else g['stationNumbers']
            rows=[lookup[ballot,s] for s in ids]
            for i,x in rows:
                k=ballot,x['station']
                req(k not in assigned and x['contestId']==g['contestId'] and x['town']==g['town'],'overlap or wrong scope',k);assigned.add(k)
                if not unknown: req(x['villageMembers']==members,'member set',k)
            stt=add(x['statistics'] for i,x in rows);vv=add(x['candidateVotes'] for i,x in rows)
            req(stt==g['statistics'] and vv==g['candidateVotes'],'group sum',rawname);check(stt,vv)
            kind='unresolved' if unknown else 'combined' if len(members)>1 else 'unresolved' if g['coverage']=='partial' else 'village'
            u=dict(id=DATE+':'+g['contestId']+':'+g['town']+':'+rawname,county='南投县',countyOfficial='南投縣',countyCode='10008',town=t['town'],townOfficial=g['town'],townCode=t['townCode'],townCodeStatus=t['townCodeStatus'],name=name,nameOfficial=rawname,sourceCode=None,sourceCodeStatus='not_in_source_pending',cecTownId=g['townCecId'],districtCode=g['contestId'].split(':')[-1],contestId=g['contestId'],unitType=kind,statistics=stt,votes=list(vv.items()),stationEvidence=[dict(id=x['station'],sourcePR=768,archiveRecordRow=i,archiveFile='sources/history-expansion/research/2026-nantou-indigenous-council-village-returns/station-returns.json.gz',source=x['source'],scopeFile=vc+'10008.json') for i,x in rows],sourceId='768',sourceGrain='original_precinct_unresolved' if unknown else 'explicit_station_village_mapping',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified')
            if unknown:
                u.update(originalStationId=g['station'],scopeReason='ballot_scope_not_printed',scopeEvidenceStatus='unresolved')
            else:
                u.update(stationIds=ids,sourceRows=[i for i,x in rows],printedVillageLabels=labels,cecVillageIds=[v['villageCecId'] for v in members])
                if len(members)==1:
                    u['cecVillageId']=members[0]['villageCecId']
                    if kind=='village':
                        req(g['referenceMapId']==rs[0]['referenceMapId'],'reference mismatch',rawname)
                        u['referenceMapId']=g['referenceMapId']
                if g['coverage']=='partial':u['scopeReason']=';'.join(g['flags'])
            return u
        units=[make(g) for g in groups if g['electorate']==ballot]
        units.extend(make(x,True) for x in st if x['electorate']==ballot and x['candidateVotes'] is not None and x['scopeState']=='scope_unresolved')
        req(len({u['id'] for u in units})==len(units),'duplicate unit')
        checks=0
        for cid,c in contests.items():
            local=[u for u in units if u['contestId']==cid]
            rr={k:v for k,v in roster.items() if v['contest_id']==cid}
            for u in local: req(set(dict(u['votes']))==set(rr),'roster')
            req(add(u['statistics'] for u in local)=={f:c[f] for f in FIELDS},'district stats',cid);checks+=4
            req(add(dict(u['votes']) for u in local)=={k:x['votes'] for k,x in rr.items()},'district votes',cid);checks+=len(rr)
            for town in {u['town'] for u in local}:
                rows=[x for x in main['rows'] if x['level']=='town' and x['candidateId'] in rr and x['town']==town]
                req(len(rows)==len(rr),'town roster',cid,town)
                req(add(dict(u['votes']) for u in local if u['town']==town)=={x['candidateId']:x['votes'] for x in rows},'town votes',cid,town);checks+=len(rows)
        candidates=[dict(id=k,candidacyRef=k,contestId=c['contest_id'],number=str(c['ballot_number']),name=c['candidate_name'],party=c['party_name'],gender=c['gender'],incumbent=c['incumbent_at_election'],officialElected=c['elected_official']) for k,c in roster.items()]
        shard=dict(schemaVersion=1,year=2026,nature='regular',electionDate=DATE,office='council',ballot=ballot,countyCode='10008',county='南投县',candidates=candidates,units=units,provenance=prov,verification=dict(cec=dict(status='record',researchPRs=[768]),taiwanvotes=dict(status='unchecked',note='#824报表补充另行验收'),nccu=dict(status='unchecked'),decision='当届分票种原件复放；原合并组不拆，部分单里及未知辖区不着色，准确边界待核。'),acceptance=dict(researchPR=768,sourceCommit=SOURCE,parentChecks=checks,reviewer='主 Chat',date='2026-12-13'))
        n=len(units); v=sum(u['unitType']=='village' for u in units); c=sum(u['unitType']=='combined' for u in units); cells=sum(len(u['votes']) for u in units);maps=sum(len(u.get('stationIds',[])) for u in units)
        d['counties'].append(dict(code='10008',name='南投县',file=str(p.relative_to(ROOT)),units=n,villages=v,combined=c,unresolved=n-v-c,towns=len({u['town'] for u in units}),sourceDeclaredVillageCount=None,expectedVillageCount=None))
        d['unitCount']+=n;d['candidateVoteCells']+=cells;d['parentChecks']+=checks;d['coverage']['includedCounties']=len(d['counties']);d['sourceFiles'].extend(prov)
        paths.append((p,shard))
        results.append(dict(ballot=ballot,units=n,individualVillages=v,combined=c,unresolved=n-v-c,candidateVoteCells=cells,statisticsFields=4*n,explicitStationMappings=maps,parentChecks=checks,exactBoundaryIncrement=0))
    req(assigned=={(x['electorate'],x['station']) for x in st if x['candidateVotes'] is not None},'positive station partition')
    req(raw_stats==3968 and raw_votes==939 and scope_checks==485,'raw checks')
    result=dict(base='543cf6c1d99db264e580a6683e42df8df3ea1b08',sourceCommit=SOURCE,researchPR=768,results=results,rawStatisticsFields=raw_stats,rawCandidateVoteCells=raw_votes,scopeChecks=scope_checks,rawTablesRead=table.cache_info().currsize,zeroElectorateRowsPreservedInArchive=507,unmappedPositiveStationRecords=16,unmappedValidVotes=613,heldSupplement=dict(pr=824,groups=94,replacements=2,reason='different reporting grain; no append pending separate workbook replay and disjoint station coverage'),state='original_replay_passed_pending_release')
    ledger['tasks'].append(dict(id='village-scope:council:2026:南投县:indigenous',branch='chat/20261213-nantou-indigenous-intake',owner='主 Chat',claimedAt='2026-12-13',state=result['state'],scope='2026-11-28 南投平地06与山地07/08原统计单元',researchPR=768,sourceCommit=SOURCE,results=results,remaining=['统一发布','独立三源','当届准确边界','官方村里代码','跨年可比性','#824补充统计']))
    for p,x in paths:save(p,x)
    save(OUT/'manifest.json',manifests);save(lp,ledger);save(ROOT/'reports/research-handoffs/20261213-nantou-indigenous-intake.json',result)
    print(json.dumps(result,ensure_ascii=False))
if __name__=='__main__':main()
