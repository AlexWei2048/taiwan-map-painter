#!/usr/bin/env python3
"""Complete the last two 2026 regional council county shards.
Re-read archived CEC tables and TaiwanVotes original CSVs, compare each station
with the same-election general-elector scope already independently accepted.
No historical geometry claims; no candidate changes without separate proof."""
import csv,io,re,traceback
from collections import Counter,defaultdict
from pathlib import Path
from lxml import html
from verify_four_county_mayor_village_intake import read,archive_members,original,require,check_profile,FIELDS,sha
from accept_three_county_regional_2026 import save,count,num,norm
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'sources/history-expansion/research'
OUT=ROOT/'assets/village-elections'
SPECS=[
(781,'a768e05c9cdd4d54a7bc40108e5e1fc3987d32c1',779,'10007','彰化縣','2026-changhua-regional-council-village-returns','2026-changhua-county-magistrate-village-returns','station-returns.json.gz','page-index.json.gz','sources-ch.json',591,1087),
(799,'21cfcc484fd6b060365515627b8158376d9c42b7',797,'67000','臺南市','2026-tainan-regional-council-village-returns','2026-tainan-mayor-village-returns','station-statistics.json.gz','official-page-index.json.gz','sources.json',650,1563)]
def geo(s):return s.replace('臺','台')
def replay(spec,parent):
    pr,commit,scopepr,code,official,folder,mayorFolder,mayorStationFile,indexFile,sourcesFile,nv,ns=spec
    f=SRC/folder; a=archive_members(f); m=read(f/indexFile); sources=read(f/sourcesFile)
    for name in m:original(a,m,name)
    csvbytes,_=original(a,sources,'tv.csv')
    rawrows=list(csv.DictReader(io.StringIO(csvbytes.decode('utf-8-sig'))))
    csvrows={i:x for i,x in enumerate(rawrows,2)}
    require(len(csvrows)==(5872 if code=='10007' else 4903),'CSV row count',code)
    prior=SRC/mayorFolder/mayorStationFile
    require(sha(prior.read_bytes())==sources['raw/scope.json.gz']['sha256'],'original scope fingerprint',code)
    scopes={x['station']:x for x in read(prior)}
    require(len(scopes)==ns,'scope count',code)
    ms=read(OUT/'2026-mayor-regional'/f'{code}.json')
    refs={(u['townOfficial'],u['nameOfficial']):u for u in ms['units']}
    accepted={sid:u for u in ms['units'] for sid in u['stationIds']}
    require(len(refs)==nv and len(accepted)==ns,'accepted reference coverage')
    county=ms['county'];contests={c['contest_id']:c for c in parent['contests'] if c['election_id']=='2026-council' and c['county_name']==county and c['electorate']=='regional'}
    roster={cid:{str(c['ballot_number']):c for c in parent['candidacies'] if c['contest_id']==cid} for cid in contests}
    cache={}
    def table(kind,cid,t='000',sid='0000'):
        d=cid.split(':')[-1]; stem=f'{code}{d}{t}000{sid}.html'; name=f'{kind}_{stem}'
        if name not in cache:
            raw,p=original(a,m,name)
            require(p['url']=='https://vote.cec.gov.tw/2026-local/zh-TW/'+kind+'/'+stem,'source URL',name)
            h=html.fromstring(raw.decode('utf-8-sig'))
            title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
            require(official in title and '議員選舉' in title and f'第{int(d)}選舉區' in title and ('候選人得票數' if kind=='T1' else '選舉概況') in title,'title',name,title)
            cache[name]=[[c.text_content().strip() for c in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
        return cache[name]
    observations=[]
    def votes(cid,rows,upper=False):
        by=roster[cid]; out={}
        require(len(rows)==len(by),'roster length',cid)
        for row in rows:
            require(len(row)==7 and row[1] in by,'original ballot number',cid,row)
            c=by[row[1]]; ident=c['candidacy_id']
            require(ident not in out,'duplicate candidate',ident)
            # Candidate identity is the exact contest and official ballot number.
            # Keep original printed name if orthographic form differs, never overwrite.
            if norm(c['candidate_name_official'])!=norm(row[2]) and upper:
                observations.append(dict(candidateId=ident,field='name',formal=c['candidate_name_official'],original=row[2]))
            if c['gender']!=row[3]:
                raise ValueError(('gender discrepancy requires separate core adjudication',ident,c['gender'],row[3]))
            out[ident]=num(row[4])
            if upper:require(out[ident]==c['votes'] and bool(row[0])==c['elected_official'],'district result',ident)
        return out
    st=read(f/'station-statistics.json.gz'); vv=read(f/'village-returns.json.gz')
    require(len(st)==ns and len(vv)==nv,'research counts',code)
    group=defaultdict(list);seen=set()
    for i,x in enumerate(st,1):
        sid=x['station']; cid=x['contestId'];t=x['townCecId'];v=x['village'];sc=scopes[sid];r=accepted[sid]
        require(sid not in seen and x['countyCode']==code and x['electionDate']=='2026-11-28' and x['electorate']=='regional' and cid in contests,'station identity',sid)
        seen.add(sid)
        require(sc['town']==x['town'] and sc.get('rawVillage',sc.get('village'))==v and sc['townCecId']==t and sc['villageCecId']==x['villageCecId'],'source scope mismatch',sid)
        require(r['townOfficial']==x['town'] and r['nameOfficial']==v and r['referenceMapId']==x['referenceMapId'] and r['cecVillageId']==x['villageCecId'],'accepted scope mismatch',sid)
        if code=='10007':require(sc['rawNeighbors']==x['neighborRaw'],'scope neighbors',sid)
        else:require(sc['scopeGeneralNeighborsRaw']==x['scopeGeneralNeighborsRaw'],'scope neighbors',sid)
        rr=[r for r in table('ST',cid,t) if r[0]==sid]
        require(len(rr)==1 and dict(zip(FIELDS,map(num,rr[0][1:5])))==x['statistics'],'raw stats',sid)
        group[(cid,x['town'],v)].append((i,x))
    require(seen==set(scopes)==set(accepted) and len(group)==nv,'scope partition')
    rows=[];usedCSV=set();cells=0
    for v in vv:
        cid=v['contestId'];key=(cid,v['town'],v['village']);rr=group.pop(key)
        stat=count([x for i,x in rr],'statistics'); require(stat==v['statistics'],'village stats',key)
        ids=[x['station'] for i,x in rr];require(ids==v['stationNumbers'],'village station set',key)
        source=v.get('candidateSource') or v['source']; csvMap=source.get('rows') or source['candidateRows']; origVotes={}
        by=roster[cid]
        for ident,lineno in csvMap.items():
            raw=csvrows[lineno]; n=raw['號次']; c=by[n]
            require(lineno not in usedCSV and c['candidacy_id']==ident and geo(raw['鄉鎮市區'])==geo(v['town']) and geo(raw['村里'])==geo(v['village']) and int(re.search(r'第(\d+)選舉區',raw['選區'])[1])==int(cid.split(':')[-1]),'CSV line identity',key,lineno)
            usedCSV.add(lineno);origVotes[ident]=num(raw['得票數'])
        require(origVotes==v['candidateVotes'],'CSV votes',key)
        check_profile(stat,origVotes)
        ref=refs[(v['town'],v['village'])];require(ref['referenceMapId']==v['referenceMapId'],'reference identity',key)
        cells+=len(origVotes)
        rows.append(dict(id='2026-11-28:'+cid+':'+v['town']+':'+v['village'],county=county,countyOfficial=official,countyCode=code,town=ref['town'],townOfficial=v['town'],townCode=ref['townCode'],townCodeStatus=ref['townCodeStatus'],name=ref['name'],nameOfficial=v['village'],sourceCode=None,sourceCodeStatus='not_in_source_pending',cecTownId=v['townCecId'],cecVillageId=v['villageCecId'],referenceMapId=v['referenceMapId'],districtCode=cid.split(':')[-1],contestId=cid,unitType='village',statistics=stat,votes=list(origVotes.items()),stationIds=ids,sourceRows=[i for i,x in rr],stationEvidence=[dict(id=x['station'],sourcePR=pr,archiveRecordRow=i,archiveFile=str((f/'station-statistics.json.gz').relative_to(ROOT)),source=x.get('source',dict(statisticsPage=x.get('statisticsPage'),statisticsRow=x.get('statisticsRow'))),scopeResearchPR=scopepr,scopeEvidence=next(y for y in accepted[x['station']]['stationEvidence'] if y['id']==x['station'])) for i,x in rr],candidateSource=source,sourceGrain='explicit_station_village_mapping',sourceId=str(pr),verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
    require(not group and usedCSV==set(csvrows),'unused original rows')
    checks=0
    for cid,c in contests.items():
        local=[x for x in rows if x['contestId']==cid]
        totals=count(local,'statistics'); v=count([{'votes':dict(x['votes'])} for x in local],'votes')
        require(totals=={k:c[k] for k in FIELDS} and v==votes(cid,table('T1',cid),True),'district parent reconciliation',cid);checks+=len(FIELDS)+len(v)
        towns={x['town'] for x in local}; split=[x for x in parent['rows'] if x['level']=='town' and x['candidateId'] in v]
        require({x['town'] for x in split}==towns,'parent town set',cid)
        for town in towns:
            u=[x for x in local if x['town']==town];t=u[0]['cecTownId']
            tv=count([{'votes':dict(x['votes'])} for x in u],'votes');ts=count(u,'statistics')
            rr=[x for x in split if x['town']==town]
            require(len(rr)==len(tv) and tv=={x['candidateId']:x['votes'] for x in rr} and tv==votes(cid,table('T1',cid,t)),'town votes',cid,town)
            raw=table('ST',cid,t)[0];require(raw[0]=='總計' and ts==dict(zip(FIELDS,map(num,raw[1:5]))),'town raw statistics',cid,town)
            checks+=len(tv)
    candidates=[dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=cid,number=str(x['ballot_number']),name=x['candidate_name'],party=x['party_name'],gender=x['gender'],incumbent=x['incumbent_at_election'],officialElected=x['elected_official']) for cid,rr in roster.items() for x in rr.values()]
    prov=[dict(id=str(pr),url=f'https://github.com/AlexWei2048/taiwan-map-painter/tree/{commit}/sources/history-expansion/research/{folder}',file=str((f/'station-statistics.json.gz').relative_to(ROOT)),locator='逐所统计及原件指纹',delivery='official_original_transcription',access='record'),dict(id=str(pr)+':TaiwanVotes',url=sources['raw/tv.csv']['url'],file=str(f.relative_to(ROOT)),locator='raw/tv.csv，逐格原始行定位',sha256=sources['raw/tv.csv']['sha256'],delivery='official_data_redistribution',access='record'),dict(id=str(scopepr),url=sources['raw/scope.json.gz']['url'],file=str(prior.relative_to(ROOT)),locator='同届一般选举人所辖里，已复放通过',sha256=sources['raw/scope.json.gz']['sha256'],delivery='official_original_transcription',access='record')]
    shard=dict(schemaVersion=1,year=2026,nature='regular',electionDate='2026-11-28',office='council',ballot='regional',countyCode=code,county=county,candidates=candidates,units=rows,provenance=prov,verification=dict(cec=dict(status='record',researchPRs=[pr,scopepr]),taiwanvotes=dict(status='record',note='原CSV逐格核验与中选会原表上级闭合，同源不等于独立三源'),nccu=dict(status='unchecked'),decision='同届已验收一般选民辖里、原始逐所统计、TaiwanVotes原始逐里票及中选会乡镇/选区对账。地图只参考。'),acceptance=dict(researchPR=pr,sourceCommit=commit,parentChecks=checks,reviewer='主 Chat',date='2026-12-13'))
    return shard,dict(pr=pr,sourceCommit=commit,scopePR=scopepr,county=county,code=code,units=nv,candidateVoteCells=cells,statisticsFields=4*nv,explicitStationMappings=ns,parentChecks=checks,originalTables=len(cache),originalPagesFingerprinted=len(m),exactBoundaryIncrement=0,identityObservations=observations)
def main():
    parent=read(ROOT/'assets/history-2026.json');mp=OUT/'manifest.json';m=read(mp);d=next(x for x in m['datasets'] if x['id']=='2026-council-regional')
    lp=ROOT/'sources/villages/research-ledger.json';ledger=read(lp);result=[];blocked=[]
    for spec in SPECS:
        try:
            shard,r=replay(spec,parent)
            p=OUT/d['id']/(r['code']+'.json')
            require(not p.exists() and not any(x['code']==r['code'] for x in d['counties']),'refuse overwrite')
            save(p,shard);d['counties'].append(dict(code=r['code'],name=r['county'],file=str(p.relative_to(ROOT)),units=r['units'],villages=r['units'],combined=0,unresolved=0,towns=len({u['town'] for u in shard['units']}),sourceDeclaredVillageCount=r['units'],expectedVillageCount=None))
            for k,v in [('unitCount',r['units']),('candidateVoteCells',r['candidateVoteCells']),('parentChecks',r['parentChecks'])]:d[k]+=v
            d['sourceFiles'].extend(shard['provenance'])
            ledger['tasks'].append(dict(id='village-scope:council:2026:'+r['county']+':regional',branch='chat/20261213-nantou-and-regional-final',owner='主 Chat',claimedAt='2026-12-13',state='original_replay_passed_pending_release',scope='2026区域议员村里票',researchPR=r['pr'],sourceCommit=r['sourceCommit'],scopePR=r['scopePR'],sourceUnits=r['units'],candidateVoteCells=r['candidateVoteCells'],statisticsFields=r['statisticsFields'],explicitStationMappings=r['explicitStationMappings'],parentChecks=r['parentChecks'],exactBoundaryIncrement=0,remaining=['统一发布','独立三源','当届准确边界','跨年可比性','官方村里代码']))
            result.append(r)
        except Exception as e:
            traceback.print_exc();blocked.append(dict(pr=spec[0],reason=str(e)))
    require(result,'no accepted county')
    d['coverage']['includedCounties']=len(d['counties'])
    if len(d['counties'])==d['coverage']['expectedCounties']:d['coverage']['status']='recorded_county_scope'
    save(mp,m);save(lp,ledger);save(ROOT/'reports/research-handoffs/20261213-last-two-regional-replay.json',dict(results=result,blocked=blocked));print(__import__('json').dumps(dict(results=result,blocked=blocked),ensure_ascii=False))
if __name__=='__main__':main()
