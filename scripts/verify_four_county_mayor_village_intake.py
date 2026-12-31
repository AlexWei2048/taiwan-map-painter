#!/usr/bin/env python3
"""Replay archived original county-executive returns, not just research aggregates.
Strictly independent of reference geometry for voting scope; no historical boundary claims.
"""
import gzip
import hashlib
import io
import json
import tarfile
from collections import Counter, defaultdict
from pathlib import Path
from zipfile import ZipFile
from lxml import html, etree

ROOT = Path(__file__).resolve().parents[1]
FIELDS = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
BASE = 'https://vote.cec.gov.tw/2026-local/zh-TW/'
SPECS = [
    (779,'10007','2026-changhua-county-magistrate-village-returns','彰化縣',591,1087,216),
    (773,'10004','2026-hsinchu-county-magistrate-village-returns','新竹縣',193,492,98),
    (769,'10010','2026-chiayi-county-magistrate-village-returns','嘉義縣',358,540,114),
    (765,'10008','2026-nantou-magistrate-village-returns','南投縣',263,496,84),
]
def read(path):
    b = path.read_bytes()
    return json.loads(gzip.decompress(b) if path.suffix == '.gz' else b)
def sha(b): return hashlib.sha256(b).hexdigest()
def require(ok, *context):
    if not ok: raise ValueError(context)
def integer(n): return type(n) is int and n >= 0
def num(s): return int(s.replace(',',''))
def totals(rows, field):
    out = Counter()
    for r in rows: out.update(r[field])
    return dict(out)
def check_profile(stats, votes):
    require(set(stats)==set(FIELDS) and all(integer(n) for n in [*stats.values(), *votes.values()]),'values')
    a,b,c,d = (stats[k] for k in FIELDS)
    require(a>=b==c+d and sum(votes.values())==c,'balance')
def archive_members(folder):
    result = defaultdict(dict)
    for arc in sorted([*folder.glob('*.tar.gz'), *folder.glob('*.tgz')]):
        with tarfile.open(arc,'r:gz') as tar:
            for m in tar:
                if not m.isfile(): continue
                name = Path(m.name).name
                if not name.endswith(('.html','.json','.ods','.csv','.pdf')): continue
                b = tar.extractfile(m).read()
                result[name][sha(b)] = b
    for p in folder.iterdir():
        if p.is_file() and p.suffix in ('.html','.json','.ods','.csv','.pdf'):
            b=p.read_bytes();result[p.name][sha(b)]=b
    return result
def by_name(manifest, name):
    rows=[x for k,x in manifest.items() if Path(k).name==Path(name).name]
    require(len(rows)==1,'manifest key',name,len(rows))
    return rows[0]
def original(archive, manifest, name):
    proof=by_name(manifest,name)
    b=archive.get(Path(name).name,{}).get(proof['sha256'])
    require(b is not None,'missing exact original',name,proof['sha256'])
    return b,proof
def scope_json(archive, manifest, code):
    source=[(k,x) for k,x in manifest.items() if x.get('url','').endswith('/tbox/'+code+'/01'+code+'.json')]
    require(len(source)==1,'general-elector scope',code)
    raw,_=original(archive,manifest,source[0][0])
    result=defaultdict(list)
    for d in json.loads(raw)['depts']:
        for v in d['lis']:
            for z in v['tboxs']:
                require(z['ScopeLiName']==v['liName'],'scope name',z)
                result[z['tboxNo']].append((d['deptCode'],v['liCode'],v['liName'],z['neighbor']))
    for sid,group in result.items():
        require(len({r[:3] for r in group})==1,'cross-village station',code,sid)
    return result,source[0][0]
def scope_ods(archive,manifest):
    raw,_=original(archive,manifest,'notice.ods')
    z=etree.fromstring(ZipFile(io.BytesIO(raw)).read('content.xml'))
    ns={'t':z.nsmap['table'],'p':z.nsmap['text']}
    import re
    out={}
    for sheet in z.xpath('//t:table',namespaces=ns):
        sn=sheet.get('{'+ns['t']+'}name')
        for i,row in enumerate(sheet.xpath('./t:table-row',namespaces=ns),1):
            a=['|'.join(c.xpath('.//p:p//text()',namespaces=ns)).strip() for c in row]
            m=re.fullmatch(r'彰化縣(.+)第([0-9]{4})投開票所',a[0] if a else '')
            if not m:continue
            town,station=m.groups()
            require(station not in out,'duplicate ODS station',station)
            out[station]=(town,a[3],a[4],sn,i)
    return out
# An independently sourced RIS code does not retroactively become a code printed in the original
# CEC vote table. Only these four explicitly accepted mayor shards may be projected back to
# their exact, immutable original JSON; any other county still requires sourceCode is None.
def git_blob(b):
    return hashlib.sha1(b'blob '+str(len(b)).encode('ascii')+b'\0'+b).hexdigest()
def original_unprinted_mayor_codes(shard, code):
    accepted={
        '10007': ('sources/history-expansion/research/2026-changhua-ris-cec-official-village-code-1773/evidence.json','f22c4a61cebfb26957def7e8469eada197c2f7b7','1abe6048813c8d09ac03fd4d6353d1fdfb07cfaf'),
        '10008': ('sources/history-expansion/research/2026-ris-cec-mayor-official-village-code-467/evidence.json','93be2d70c4e2e79426cb2f456ddc8a348d9c9bd7','f0ceaa110662f3bd3061974bc1c4ab3410075b7a'),
        '10004': ('sources/history-expansion/research/2026-hsinchu-county-ris-cec-official-village-code-579/evidence.json','0ac02fdae8cfdf521f487599b8dc2c054553d7a6','f61a0cc83d0584e70895d266149e8f911b232083'),
        '10010': ('sources/history-expansion/research/2026-chiayi-county-ris-cec-official-village-code-1074/evidence.json','78f721a46a5eeef9fd42794b28ad907635cc39d2','76c2e1b2c6c327a936a0f07cda7d8a008e40ec19'),
    }
    if code not in accepted:
        return shard
    from copy import deepcopy
    path,proof_blob,old_blob=accepted[code]
    raw=(ROOT/path).read_bytes()
    require(git_blob(raw)==proof_blob,'fixed separate RIS proof',code)
    proof=json.loads(raw)
    if code=='10007':
        record=next(x for x in proof['shards'] if x['office']=='mayor')
        require(record['path']=='assets/village-elections/2026-mayor-regional/10007.json' and not record['remainingHold'],'accepted scope',code)
        rows=record['good']+record['resolvedAliases']
        dept_key,li_key='cecDept','cecLi'
    elif code in ('10004','10010'):
        record,=[x for x in proof['shards'] if x['path']==f'assets/village-elections/2026-mayor-regional/{code}.json']
        require(record['path']==f'assets/village-elections/2026-mayor-regional/{code}.json' and record['hold']==[],'accepted exact scope',code)
        rows=record['good']
        dept_key,li_key='cecDept','cecLi'
    else:
        record=proof['countyScopes'][code]
        rows=record['rows']
        dept_key,li_key='cecTownId','cecVillageId'
    require(record['oldBlob']==old_blob,'fixed original shard',code)
    by_id={r['id']:r for r in rows}
    require(len(by_id)==len(rows)==len(shard['units']) and len({r['code'] for r in rows})==len(rows),'exact accepted unit set',code)
    original=deepcopy(shard)
    for actual,prior in zip(shard['units'],original['units']):
        r=by_id.get(actual['id'])
        require(r is not None,'unproved unit',actual['id'])
        expected_code=r['code']
        require(len(expected_code)==11 and expected_code.isascii() and expected_code.isdigit() and
                expected_code==code+r[dept_key]+r[li_key] and actual['sourceCode']==expected_code and
                actual['sourceCodeStatus']=='official_ris_election_period_corroborated' and
                actual['sourceCodeEvidence']==dict(kind='official_ris_cec_election_period',proofFile=path,risMonths=['11509','11510','11511'],electionDate='2026-11-28'),
                'external official code provenance',code,actual['id'])
        require(actual['unitType']=='village' and actual['countyCode']==code and
                (actual['countyOfficial'],actual['townOfficial'],actual['nameOfficial'],actual['cecTownId'],actual['cecVillageId'],
                 actual['referenceMapId'],actual['stationIds'])==
                (r['county'],r['town'],r['village'],r[dept_key],r[li_key],expected_code,r['stationIds']),
                'exact official code identity',code,actual['id'])
        prior['sourceCode']=None
        prior['sourceCodeStatus']='not_in_source_pending'
        del prior['sourceCodeEvidence']
    restored=(json.dumps(original,ensure_ascii=False,separators=(',',':'))+'\n').encode('utf-8')
    require(git_blob(restored)==old_blob,'original CEC shard byte identity after removing only external code evidence',code)
    return original
def replay(spec, main):
    pr,code,name,official,expected_v,expected_s,expected_checks=spec
    folder=ROOT/'sources/history-expansion/research'/name
    manifest=read(next(p for p in [folder/'source-manifest.json.gz',folder/'source-manifest.json'] if p.is_file()))
    archive=archive_members(folder)
    station_rows=read(folder/'station-returns.json.gz')
    village_rows=read(folder/'village-returns.json.gz')
    shard=original_unprinted_mayor_codes(read(ROOT/'assets/village-elections/2026-mayor-regional'/f'{code}.json'),code)
    roster={str(c['number']):c['id'] for c in shard['candidates']}
    require(len(roster)==len(shard['candidates']),'roster')
    cid='mayor:'+code
    county=shard['county']
    scope=scope_ods(archive,manifest) if code=='10007' else scope_json(archive,manifest,code)[0]
    require(len(scope)==len(station_rows)==expected_s,'scope count')
    stats_cache={}
    def table(key,town='000',station='0000'):
        url=BASE+f'{key}/{code}00{town}000{station}.html'
        file=f'{key}_{code}00{town}000{station}.html'
        if file not in stats_cache:
            b,p=original(archive,manifest,file)
            require(p['url']==url,'url',file)
            h=html.fromstring(b.decode('utf-8-sig'))
            title=h.xpath('string(//*[@id="vote-table-header"]//b)').strip()
            require(official in title and '縣長選舉' in title and ('候選人得票數' if key=='TC' else '選舉概況') in title,'title',title)
            stats_cache[file]=[[c.text_content().strip() for c in row.xpath('./td')] for row in h.xpath('//tbody/tr')]
        return stats_cache[file]
    def vote_rows(rows):
        require(len(rows)==len(roster) and all(len(r)==7 for r in rows),'vote table shape')
        require({r[1] for r in rows}==set(roster),'ballot numbers')
        return {roster[r[1]]:num(r[4]) for r in rows},{r[1]:(r[2],r[3],r[6]) for r in rows}
    county_votes, identities=vote_rows(table('TC'))
    groups=defaultdict(list); used=set()
    for row in station_rows:
        sid,t=row['station'],row['townCecId']
        village=row.get('village',row.get('rawVillage'))
        require(sid not in used and sid in scope and row['countyCode']==code and row['contestId']==cid and row['electionDate']=='2026-11-28','station identity',sid)
        used.add(sid)
        if code=='10007':
            town,v,n,sheet,idx=scope[sid]
            require((town,v,n,sheet,idx)==(row['town'],village,row['rawNeighbors'],row['source']['sheet'],row['source']['odsRow']),'ODS scope',sid)
        else:
            require(scope[sid][0][:3]==(t,row['villageCecId'],village),'general scope',sid)
            neighbor=row.get('neighborRaw')
            if isinstance(neighbor,list):require([x[3] for x in scope[sid]]==neighbor,'neighbor',sid)
        votes,identity=vote_rows(table('TC',t,sid))
        require(identity==identities and votes==row['candidateVotes'],'original candidate row',sid)
        raw=[r for r in table('SC',t) if r[0]==sid]
        require(len(raw)==1,'SC station row',sid)
        stats=dict(zip(FIELDS,map(num,raw[0][1:5])))
        require(stats==row['statistics'],'original turnout row',sid)
        check_profile(stats,votes)
        groups[(row['town'],village)].append(row)
    require(used==set(scope),'station set')
    require(len(groups)==len(village_rows)==len(shard['units'])==expected_v,'village count')
    production={(u['townOfficial'],u['nameOfficial']):u for u in shard['units']}
    require(len(production)==expected_v,'unique unit')
    for v in village_rows:
        k=(v['town'],v['village']); rows=groups.pop(k); u=production[k]
        stats,votes=totals(rows,'statistics'),totals(rows,'candidateVotes')
        require(stats==v['statistics']==u['statistics'] and votes==v['candidateVotes']==dict(u['votes']),'village rollup',k)
        require([x['station'] for x in rows]==v['stationNumbers']==u['stationIds'],'station order',k)
        require(u['sourceCode'] is None and u['boundaryStatus']=='missing' and u['comparability']=='unverified','unsupported geography',k)
    require(not groups,'unconsumed units')
    checks=0
    towns=defaultdict(list)
    for u in shard['units']: towns[u['town']].append(u)
    for town,units in [('',shard['units']),*towns.items()]:
        parents=[c for c in main['contests'] if c['contest_id']==cid] if not town else [t for t in main['townProfiles'] if t['office']=='mayor' and t['county']==county and t['town']==town]
        require(len(parents)==1,'parent',town)
        for k in FIELDS:
            require(sum(u['statistics'][k] for u in units)==parents[0][k],'parent statistic',town,k);checks+=1
        rows=[r for r in main['rows'] if r['type']=='mayor' and r['county']==county and r['level']==('town' if town else 'county') and r['town']==town]
        require(len(rows)==len(roster),'parent candidate count',town)
        for r in rows:
            require(sum(dict(u['votes'])[r['candidateId']] for u in units)==r['votes'],'parent votes',town,r['candidateId']);checks+=1
    require(totals(station_rows,'candidateVotes')==county_votes and checks==expected_checks,'county balance')
    return dict(pr=pr,county=county,code=code,units=expected_v,stations=expected_s,candidateVoteCells=expected_v*len(roster),statistics=expected_v*4,originalStationVoteCells=expected_s*len(roster),originalStationStatistics=expected_s*4,parentChecks=checks,originalScope='ODS' if code=='10007' else 'CEC general-elector JSON',exactBoundaryIncrement=0)

if __name__=='__main__':
    main=read(ROOT/'assets/history-2026.json')
    results=[replay(s,main) for s in SPECS]
    out=ROOT/'reports/research-handoffs/20261213-four-county-original-replay.json'
    out.write_text(json.dumps(dict(date='2026-12-13',results=results,policy='Archived original TC/SC HTML and dated general-elector scope fingerprint and value replay. No independent third-source or election-date boundary certification.'),ensure_ascii=False,indent=2)+'\n')
    print(json.dumps(results,ensure_ascii=False))
