#!/usr/bin/env python3
"""2022 township/indigenous district executive original CEC village subtotals.
D1/D2 are kept distinct by canonical contest id and raw source code.
Do not infer the election-date polygon or split merged source units.
"""
import csv,gzip,hashlib,io,json,re,unicodedata
from collections import Counter,defaultdict
from urllib.parse import quote
import requests
from build_village_elections import ROOT,OUT,RAW,simple,save,stats,key
from build_village_miaoli_hualien import require,roster_for,FIELDS

BASE='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/voteData/'
DATASET='2022-township-regional'
DATE='2022-11-26'

def original(kind,file):
    p=RAW/'2022'/'township'/kind/(file+'.csv.gz')
    url=BASE+quote('2022-111年地方公職人員選舉/'+kind+'/'+file+'.csv')
    if p.exists(): raw=gzip.decompress(p.read_bytes())
    else:
        r=requests.get(url,timeout=(20,90));r.raise_for_status();raw=r.content
        p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(gzip.compress(raw,mtime=0))
    return list(csv.reader(io.StringIO(raw.decode('utf-8-sig')))),dict(file=str(p.relative_to(ROOT)),url=url,sha256=hashlib.sha256(raw).hexdigest(),access='record',delivery='public_archive_of_cec_original_files')

def norm(s):
    return simple(unicodedata.normalize('NFKC',s or ''))

def main():
    parent=json.loads((ROOT/'assets/history-2022.json').read_text())
    contests={c['district_id']:c for c in parent['contests'] if c['election_id']=='2022-township'}
    require(len(contests)==204,'canonical township count')
    canonical={t:roster_for(parent,c['contest_id']) for t,c in contests.items()}
    review=json.loads((ROOT/'sources/villages/2022-township-glyph-map-acceptance.json').read_text())
    glyph_rows={x['unitId']:x for x in review['claims']}
    require(review.get('electionDate')==DATE and len(glyph_rows)==13,'exact private-use label reviews')
    used_glyphs=set()
    units=defaultdict(list);provenance={};checks=Counter();rosters={};glyphs=[];station_checks=0;source_counts={}
    for kind,ballot in [('D1','regional'),('D2','mountain')]:
        data={};evidence=[]
        for f in ('elbase','elcand','elprof','elctks','elpaty'):
            data[f],m=original(kind,f);evidence.append(m)
        provenance[kind]=evidence
        names={key(r):r[5] for r in data['elbase']}
        parties={r[0]:r[1] for r in data['elpaty']}
        candidates=defaultdict(dict)
        for r in data['elcand']:
            tid=r[0]+r[1]+r[3];c=contests[tid]
            require(c['electorate']==ballot,tid,ballot)
            found=[p for p in parent['candidacies'] if p['contest_id']==c['contest_id'] and str(p['ballot_number'])==r[5]]
            require(len(found)==1,tid,r[5]);p=found[0]
            raw,expected=norm(r[6]),norm(p.get('candidate_name_official') or p['candidate_name'])
            same=raw==expected
            pua=not same and len(raw)==len(expected) and all(a==b or 0xe000<=ord(a)<=0xf8ff for a,b in zip(raw,expected))
            require(same or pua,tid,r[6],p['candidate_name'])
            require(norm(parties[r[7]])==norm(p.get('party_name_official') or p['party_name']) and p['elected_official']==(r[14].strip()=='*'),tid,r[5],'party/elected')
            if pua:glyphs.append(dict(townCode=tid,number=r[5],source=r[6],accepted=p['candidate_name'],votes=p['votes'],reason='同届同区同号次、存留字、推荐政党、当选及上级总票一致；保留源字'))
            require(r[5] not in candidates[tid],tid,'duplicate candidate')
            candidates[tid][r[5]]=p['candidacy_id'];rosters[p['candidacy_id']]=canonical[tid][p['candidacy_id']]
        prof={};votes=defaultdict(dict);station_prof=defaultdict(list);station_votes=defaultdict(dict)
        for i,r in enumerate(data['elprof'],1):
            if r[0]=='00' or r[3]=='000':continue
            k=key(r);p=stats(r)
            if r[5]=='0000':
                require(k not in prof,k,'duplicate profile');prof[k]=p
            elif r[4]!='0000':
                station_prof[k].append((r[5],i,p))
        for i,r in enumerate(data['elctks'],1):
            if r[0]=='00' or r[3]=='000':continue
            k=key(r);no=r[6];v=int(r[7])
            if r[5]=='0000':
                require(no not in votes[k],k,no,'duplicate vote');votes[k][no]=v
            elif r[4]!='0000':
                k2=(k,r[5]);require(no not in station_votes[k2],k2,no,'duplicate station vote');station_votes[k2][no]=(v,i)
        require(set(prof)==set(votes),kind,'profile/vote keys')
        for k,p in prof.items():
            tid=k[0]+k[1]+k[3];require(set(votes[k])==set(candidates[tid]) and sum(votes[k].values())==p['valid_votes'],k,'vote sum/roster')
        claims=Counter()
        for k in prof:
            if k[4]=='0000':continue
            for member in names[k].split('、'):claims[(k[:4],member)]+=1
        seen=defaultdict(set);seen_towns=set()
        for k,p in sorted(prof.items()):
            a,b,d,t,v=k;tid=a+b+t;c=contests[tid]
            if v=='0000':
                require(c['electorate']==ballot,tid)
                for f in FIELDS:require(p[f]==c[f],tid,f);checks[a+b]+=1
                for no,cid in candidates[tid].items():
                    cr=next(x for x in parent['candidacies'] if x['candidacy_id']==cid)
                    require(votes[k][no]==cr['votes'],tid,no);checks[a+b]+=1
                seen_towns.add(tid);continue
            label=names[k];town=names[(a,b,d,t,'0000')];county=names[(a,b,'00','000','0000')]
            require(norm(town)==norm(c['district_name_official']) and norm(county)==norm(c['county_name_official']),k,'official geography')
            members=label.split('、');kindunit='village' if len(members)==1 and v.isdigit() else 'combined'
            reason=None
            if kindunit=='village' and claims[(k[:4],label)]>1:kindunit='unresolved';reason='single_line_also_in_merged_scope'
            if any(0xe000<=ord(ch)<=0xf8ff for ch in label):kindunit='unresolved';reason='source_private_use_glyph_pending'
            sourcecode=a+b+t+v
            unit=dict(id=':'.join(k),county=c['county_name'],countyOfficial=county,countyCode=a+b,town=c['district_name'],townOfficial=town,townCode=tid,
                name=simple(label),nameOfficial=label,sourceCode=sourcecode if v.isdigit() else None,originalSourceCode=sourcecode,
                sourceCodeStatus='cec_original_table_code' if v.isdigit() else 'combined_source_code_not_single_village',
                districtCode=d,contestId=c['contest_id'],electorate=ballot,unitType=kindunit,statistics=p,
                votes=[[candidates[tid][no],n] for no,n in votes[k].items()],verification='source_and_parent_reconciled',
                boundaryStatus='missing',comparability='unverified',sourceGrain='explicit_village_subtotal',sourceGroup=kind)
            if reason:unit['scopeReason']=reason
            if kindunit=='combined':
                membercodes=[]
                for member in members:
                    matches=[kk for kk,nn in names.items() if kk[:4]==k[:4] and kk[4].isdigit() and kk[4]!='0000' and nn==member]
                    if len(matches)==1:membercodes.append(a+b+t+matches[0][4])
                if len(membercodes)==len(members) and len(set(membercodes))==len(members):unit['memberSourceCodes']=membercodes
            stations=station_prof[k]
            require(stations,k,'missing station data')
            ids=[]
            for sid,row,sp in stations:
                require(sid not in seen[a+b],a+b,sid,'duplicate station');seen[a+b].add(sid);ids.append(sid)
                vs=station_votes[(k,sid)]
                require(set(vs)==set(votes[k]) and sum(n for n,i in vs.values())==sp['valid_votes'],k,sid,'station closure')
                station_checks+=1
            for f in FIELDS:require(sum(sp[f] for sid,row,sp in stations)==p[f],k,f);station_checks+=1
            for no,n in votes[k].items():
                require(sum(station_votes[(k,sid)][no][0] for sid in ids)==n,k,no,'station to village');station_checks+=1
            unit.update(stationIds=ids,sourceRows=[row for sid,row,sp in stations],sourceGrain='explicit_station_village_mapping',stationSourceGrain='cec_original_village_code_in_station_row')
            glyph=glyph_rows.get(unit['id'])
            if glyph:
                require(kind=='D1' and kindunit=='unresolved' and reason=='source_private_use_glyph_pending'
                        and len(members)==1 and claims[(k[:4],label)]==1
                        and claims.get((k[:4],glyph['officialLabel']),0)==0
                        and glyph['originalLabel']==label and glyph['sourceCode']==sourcecode
                        and glyph['countyCode']==a+b and glyph['townCode']==tid and glyph['stationIds']==ids,
                        k,'reviewed glyph scope changed')
                unit.update(sourceNameAsPrinted=label,name=glyph['displayLabel'],nameOfficial=glyph['officialLabel'],unitType='village')
                del unit['scopeReason']
                used_glyphs.add(unit['id'])
            units[a+b].append(unit)
        expected={t for t,c in contests.items() if c['electorate']==ballot}
        require(seen_towns==expected,kind,'town coverage')
        source_counts[kind]=dict(towns=len(seen_towns),sourceRows=len(data['elprof']),stations=sum(len(s) for s in seen.values()))
    for tid,c in contests.items():
        local=[u for u in units[tid[:5]] if u['townCode']==tid]
        require(local,tid)
        for f in FIELDS:require(sum(u['statistics'][f] for u in local)==c[f],tid,f,'village to canonical')
        for cid,p in canonical[tid].items():
            expected=next(x['votes'] for x in parent['candidacies'] if x['candidacy_id']==cid)
            require(sum(dict(u['votes'])[cid] for u in local)==expected,tid,cid,'village to canonical')
    require(used_glyphs==set(glyph_rows),'all reviewed labels applied')
    entries=[];report=[]
    for code,us in sorted(units.items()):
        ids={cid for u in us for cid,n in u['votes']};kinds=Counter(u['unitType'] for u in us)
        s=dict(schemaVersion=1,year=2022,nature='regular',electionDate=DATE,office='township',ballot='regional',countyCode=code,
            county=us[0]['county'],candidates=[rosters[cid] for cid in sorted(ids)],units=us,
            provenance=[p for k in sorted({u['sourceGroup'] for u in us}) for p in provenance[k]],
            verification=dict(cec=dict(status='record',delivery='public_archive_of_cec_original_files'),nccu=dict(status='unchecked'),taiwanvotes=dict(status='unchecked'),
                decision='D1乡镇市长、D2山地少数民族区长按正式场次保留；原始村里小计和逐所票表逐项闭合；合并组不拆分，边界和跨年关系待核。'),
            acceptance=dict(parentChecks=checks[code],reviewer='Chat',date='2026-12-13'))
        p=OUT/DATASET/(code+'.json');save(p,s)
        entries.append(dict(code=code,name=s['county'],file=str(p.relative_to(ROOT)),units=len(us),villages=kinds['village'],combined=kinds['combined'],unresolved=kinds['unresolved'],
            towns=len({u['townCode'] for u in us}),sourceDeclaredVillageCount=None,expectedVillageCount=None))
        report.append(dict(code=code,units=len(us),voteCells=sum(len(u['votes']) for u in us),stationMappings=sum(len(u['stationIds']) for u in us),kinds=dict(kinds),parentChecks=checks[code]))
    require(len(entries)==17 and sum(e['units'] for e in entries)==3241,'county/units')
    require(sum(r['voteCells'] for r in report)==8432 and sum(checks.values())==1325,'vote/parent checks')
    m=json.loads((OUT/'manifest.json').read_text())
    require(not any(d['id']==DATASET for d in m['datasets']) or len([d for d in m['datasets'] if d['id']==DATASET])==1,'duplicate dataset')
    ds=dict(id=DATASET,year=2022,nature='regular',office='township',ballot='regional',counties=entries,unitCount=3241,candidateVoteCells=8432,parentChecks=1325,
        coverage=dict(status='complete',expectedCounties=17,includedCounties=17),boundaryVersion=None,verification='source_and_parent_reconciled',
        independentVerification='pending',expectedVillageCount=None,comparability='unverified',sourceFiles=[p for v in provenance.values() for p in v])
    m['datasets']=[d for d in m['datasets'] if d['id']!=DATASET]+[ds];m['datasets'].sort(key=lambda d:(-d['year'],d['office'],d['ballot']));save(OUT/'manifest.json',m)
    out=dict(dataset=DATASET,countyCount=17,towns=204,units=3241,voteCells=8432,parentChecks=1325,stationChecks=station_checks,sourceCounts=source_counts,
        glyphAdjudications=glyphs,byCounty=report,sourceFiles=ds['sourceFiles'],boundaryIncrement=0)
    save(ROOT/'reports/village-2022-township-intake.json',out);print(json.dumps(out,ensure_ascii=False))

if __name__=='__main__':main()
