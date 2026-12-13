#!/usr/bin/env python3
"""Replay last missing 2026 township county against original CEC and CSV evidence."""
import csv,io,re
from collections import defaultdict,Counter
from pathlib import Path
from lxml import html
from verify_four_county_mayor_village_intake import read,archive_members,original,scope_ods,require,check_profile,FIELDS,sha
from accept_three_county_regional_2026 import save,count,num,norm
ROOT=Path(__file__).resolve().parents[1]
SRC=ROOT/'sources/history-expansion/research'
OUT=ROOT/'assets/village-elections'
F=SRC/'2026-changhua-township-executive-village-returns'
CODE='10007';DATE='2026-11-28';REF='4d6913777ea5d84e364403b74bdc7f19024ce192'
def main():
    a=archive_members(F); m=read(F/'source-manifest.json.gz'); external=read(F/'external-sources.json')
    prior=SRC/'2026-changhua-county-magistrate-village-returns'/'station-returns.json.gz'
    require(sha(prior.read_bytes())==external['previousResearch']['sha256'],'general scope original fingerprint')
    a['notice.ods'].update(archive_members(prior.parent).get('notice.ods',{}))
    sc=scope_ods(a,m); require(len(sc)==1087,'ODS scope count')
    raw,_=original(a,m,'tv-town.csv')
    csvrows={}
    for x in csv.DictReader(io.StringIO(raw.decode('utf-8-sig'))):
        k=(x['鄉鎮市區'],x['村里'],x['號次']);require(k not in csvrows,'duplicate CSV',k);csvrows[k]=num(x['得票數'])
    require(len(csvrows)==1243,'CSV row count')
    mayor=read(OUT/'2026-mayor-regional/10007.json')
    accepted={s:u for u in mayor['units'] for s in u['stationIds']}
    refs={(u['townOfficial'],u['nameOfficial']):u for u in mayor['units']}
    require(len(accepted)==1087 and len(refs)==591,'accepted scope')
    parent=read(ROOT/'assets/history-2026.json')
    contests={c['contest_id']:c for c in parent['contests'] if c['election_id']=='2026-township' and c['county_name']=='彰化县' and c['electorate']=='regional'}
    roster={cid:{str(c['ballot_number']):c for c in parent['candidacies'] if c['contest_id']==cid} for cid in contests}
    require(len(contests)==26,'contest count')
    cache={};variants=[]
    def table(kind,t='000',sid='0000'):
        stem=f'{CODE}00{t}000{sid}.html';name=f'{kind}_{stem}'
        if name not in cache:
            raw,p=original(a,m,name)
            require(p['url']=='https://vote.cec.gov.tw/2026-local/zh-TW/'+kind+'/'+stem,'source URL',name)
            h=html.fromstring(raw.decode('utf-8-sig'))
            title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
            require('彰化縣' in title and '鄉鎮市長選舉' in title and ('候選人得票數' if kind=='TD' else '選舉概況') in title,'title',name,title)
            cache[name]=[[c.text_content().strip() for c in tr.xpath('./td')] for tr in h.xpath('//tbody/tr')]
        return cache[name]
    alias={'黄永欽':'黃永欽','凃俊任':'涂俊任','許豊麟':'許豐麟'}
    def votes(cid,rows,upper=False):
        by=roster[cid];out={}
        require(len(rows)==len(by),'candidate count',cid)
        for row in rows:
            require(len(row)==7 and row[1] in by,'ballot number',cid,row)
            c=by[row[1]];ident=c['candidacy_id']
            require(ident not in out and c['gender']==row[3],'identity',ident)
            if norm(c['candidate_name_official'])!=norm(row[2]):
                require(alias.get(norm(c['candidate_name_official']),norm(c['candidate_name_official']))==alias.get(norm(row[2]),norm(row[2])),'unreviewed name difference',ident,row[2],c['candidate_name_official'])
                if upper:variants.append(dict(candidateId=ident,formal=c['candidate_name_official'],original=row[2]))
            out[ident]=num(row[4])
            if upper:require(out[ident]==c['votes'] and bool(row[0])==c['elected_official'],'formal winner and vote',ident)
        return out
    st=read(F/'precinct-returns.json.gz');vs=read(F/'village-returns.json.gz')
    require(len(st)==1087 and len(vs)==591,'research counts')
    groups=defaultdict(list);seen=set();raw_cells=0
    for i,x in enumerate(st,1):
        sid=x['station'];t=x['townCecId'];cid=x['contestId']
        require(sid not in seen and cid in contests and x['countyCode']==CODE and x['electionDate']==DATE and x['electorate']=='regional','precinct identity',sid)
        seen.add(sid)
        town,village,neighbors,sheet,row=sc[sid]
        r=accepted[sid]
        require((town,village,neighbors)==(x['town'],x['rawVillage'],str(x['rawNeighbors'])),'ODS mapping',sid)
        require(r['townOfficial']==town and r['nameOfficial']==village and r['cecVillageId']==x['villageCecId'] and r['referenceMapId']==x['referenceMapId'],'accepted scope mismatch',sid)
        require(sheet==x['sources']['scopeSheet'] and row==x['sources']['scopeRow'],'ODS row',sid)
        rr=[r for r in table('SD',t) if r[0]==sid]
        require(len(rr)==1 and dict(zip(FIELDS,map(num,rr[0][1:5])))==x['statistics'],'original statistics',sid)
        cv=votes(cid,table('TD',t,sid));require(cv==x['candidateVotes'],'original votes',sid)
        raw_cells+=len(cv);check_profile(x['statistics'],cv)
        groups[(cid,town,village)].append((i,x))
    require(seen==set(sc)==set(accepted) and len(groups)==591,'precinct partition')
    rows=[];cells=0
    for v in vs:
        key=(v['contestId'],v['town'],v['village']);g=groups.pop(key)
        stat=count([x for i,x in g],'statistics');cv=count([x for i,x in g],'candidateVotes')
        ids=[x['station'] for i,x in g]
        require(stat==v['statistics'] and cv==v['candidateVotes'] and ids==v['stationNumbers'],'village rollup',key)
        check_profile(stat,cv);cid=v['contestId']
        for n,c in roster[cid].items():
            require(csvrows.pop((v['town'],v['village'],n))==cv[c['candidacy_id']],'TaiwanVotes',key,n)
        ref=refs[(v['town'],v['village'])];require(ref['referenceMapId']==v['referenceMapId'],'reference match',key)
        cells+=len(cv)
        rows.append(dict(id=DATE+':'+cid+':'+v['town']+':'+v['village'],county='彰化县',countyOfficial='彰化縣',countyCode=CODE,town=ref['town'],townOfficial=v['town'],townCode=ref['townCode'],townCodeStatus=ref['townCodeStatus'],name=ref['name'],nameOfficial=v['village'],sourceCode=None,sourceCodeStatus='not_in_source_pending',cecTownId=v['townCecId'],cecVillageId=v['villageCecId'],referenceMapId=v['referenceMapId'],districtCode=cid.split(':')[-1],contestId=cid,unitType='village',statistics=stat,votes=list(cv.items()),stationIds=ids,sourceRows=[i for i,x in g],stationEvidence=[dict(id=x['station'],sourcePR=780,archiveRecordRow=i,archiveFile=str((F/'precinct-returns.json.gz').relative_to(ROOT)),source=x['sources'],scopeResearchPR=779,neighborhoodsOfficial=x['rawNeighbors']) for i,x in g],sourceGrain='explicit_station_village_mapping',sourceId='780',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
    require(not groups and not csvrows and raw_cells==2317 and cells==1243,'all rows used')
    checks=0
    for cid,c in contests.items():
        u=[x for x in rows if x['contestId']==cid]
        require(u and len({x['cecTownId'] for x in u})==1,'township scope')
        t=u[0]['cecTownId'];stt=count(u,'statistics');v=count([{'votes':dict(x['votes'])} for x in u],'votes')
        require(stt=={k:c[k] for k in FIELDS} and v==votes(cid,table('TD',t),True),'upper vote',cid)
        raw=table('SD',t)[0];require(raw[0]=='總計' and stt==dict(zip(FIELDS,map(num,raw[1:5]))),'upper statistics',cid);checks+=4+len(v)
    cc=table('SD');require(len(cc)==26 and count(rows,'statistics')==dict((k,sum(num(r[i+1]) for r in cc)) for i,k in enumerate(FIELDS)),'county summary')
    candidates=[dict(id=x['candidacy_id'],candidacyRef=x['candidacy_id'],contestId=cid,number=str(x['ballot_number']),name=x['candidate_name'],party=x['party_name'],gender=x['gender'],incumbent=x['incumbent_at_election'],officialElected=x['elected_official']) for cid,rr in roster.items() for x in rr.values()]
    tv=next(x for k,x in m.items() if k.endswith('tv-town.csv'))
    prov=[dict(id='780',url='https://github.com/AlexWei2048/taiwan-map-painter/tree/'+REF+'/sources/history-expansion/research/2026-changhua-township-executive-village-returns',file=str((F/'precinct-returns.json.gz').relative_to(ROOT)),locator='逐所票及四项，原件指纹同目录',delivery='official_original_transcription',access='record'),dict(id='780:TaiwanVotes',url=tv['url'],file=str(F.relative_to(ROOT)),sha256=tv['sha256'],locator='逐村票原CSV',delivery='official_data_redistribution',access='record')]
    shard=dict(schemaVersion=1,year=2026,nature='regular',electionDate=DATE,office='township',ballot='regional',countyCode=CODE,county='彰化县',candidates=candidates,units=rows,provenance=prov,verification=dict(cec=dict(status='record',researchPRs=[780,779]),taiwanvotes=dict(status='record',note='逐格相符，同源不等同独立三源'),nccu=dict(status='unchecked',note='蛋卷已查公开目录至2022；本轮未独立查目录')),decision='当届原始逐所票、四项、公告一般选民辖里和同源逐村原CSV复放；参考地图不等于历史准确边界。',acceptance=dict(researchPR=780,sourceCommit=REF,parentChecks=checks,reviewer='主 Chat',date='2026-12-13'))
    mp=OUT/'manifest.json';manifest=read(mp);d=next(x for x in manifest['datasets'] if x['id']=='2026-township-regional')
    p=OUT/d['id']/(CODE+'.json');require(not p.exists() and not any(x['code']==CODE for x in d['counties']),'refuse overwrite')
    d['counties'].append(dict(code=CODE,name='彰化县',file=str(p.relative_to(ROOT)),units=591,villages=591,combined=0,unresolved=0,towns=26,sourceDeclaredVillageCount=591,expectedVillageCount=None))
    d['unitCount']+=591;d['candidateVoteCells']+=cells;d['parentChecks']+=checks;d['sourceFiles'].extend(prov);d['coverage']['includedCounties']=len(d['counties'])
    for entry in manifest['datasets']:
        if entry['id'] in ('2026-township-regional','2026-council-regional') and entry['coverage']['includedCounties']==entry['coverage']['expectedCounties']:entry['coverage']['status']='complete'
    report=dict(pr=780,sourceCommit=REF,scopePR=779,county='彰化县',code=CODE,units=591,candidateVoteCells=cells,statisticsFields=2364,explicitStationMappings=1087,parentChecks=checks,originalTables=len(cache),rawCandidateVoteCells=raw_cells,exactBoundaryIncrement=0,identityObservations=variants)
    lp=ROOT/'sources/villages/research-ledger.json';ledger=read(lp)
    ledger['tasks'].append(dict(id='village-scope:township:2026:彰化县:regional',branch='chat/20261213-four-scope-village-final',owner='主 Chat',claimedAt='2026-12-13',state='original_replay_passed_pending_release',scope='2026彰化乡镇市长村里票表',researchPR=780,sourceCommit=REF,sourceUnits=591,candidateVoteCells=cells,statisticsFields=2364,explicitStationMappings=1087,parentChecks=checks,remaining=['正式发布','独立三源','当届准确边界','官方村里代码','跨年可比性']))
    save(p,shard);save(mp,manifest);save(lp,ledger);save(ROOT/'reports/research-handoffs/20261213-last-township-replay.json',report);print(__import__('json').dumps(report,ensure_ascii=False))
if __name__=='__main__':main()
