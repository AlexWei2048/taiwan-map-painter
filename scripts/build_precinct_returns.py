"""Exact polling-place records from the same election and ballot, no spatial allocation."""
from pathlib import Path
from collections import defaultdict, Counter
from urllib.parse import quote
import json,csv,gzip,hashlib,html,re,io,sys
from build_village_elections import simple

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/village-elections'
RAW=ROOT/'sources/villages/raw'
FIELDS=['valid_votes','invalid_votes','ballots_cast','registered_voters']
CHECK='--check' in sys.argv

def read(p):
    return json.loads(p.read_bytes())

def save(p,obj):
    if CHECK:
        assert obj==read(p),p
        return
    p.parent.mkdir(exist_ok=True,parents=True)
    p.write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':'))+'\n')

def unpack(path):
    return gzip.decompress(path.read_bytes())

def rows(path):
    return csv.reader(io.StringIO(unpack(path).decode('utf-8-sig')))

def digest(data):
    return hashlib.sha256(data).hexdigest()

def parse_np(code):
    data=unpack(RAW/f'2024/party/nccu/{code}.gz')
    prefix='NP.add("'+('2024' if code=='2024' else '2024/'+code)+'",'
    s=data.decode().strip()
    assert s.startswith(prefix) and s.endswith(');')
    return json.loads(s[len(prefix):-2]),digest(data)

def party_check(s,station,ballot):
    code=s['countyCode']
    data,sha=parse_np(code)
    vills={t+v['k']:v for t,vs in data['vills'].items() for v in vs}
    polls={(k,str(r['k']).zfill(4)):r for k,rs in data['polls'].items() for r in rs}
    assert len(polls)==sum(map(len,data['polls'].values()))
    for u in s['units']:
        k=''.join(u['id'].split(':')[-2:])
        row=vills.pop(k)
        assert [p[0] for p in row['v']]==[n for _,n in sorted(u['votes'],key=lambda x:int(x[0].split(':')[-1]))]
        assert row['prof'][:4]==[u['statistics'][f] for f in FIELDS]
        for r in station[u['id']]:
            q=polls.pop((k,r[0]))
            assert q['prof'][:4]==r[3:7] and [p[0] for p in q['v']]==r[7],(code,k,r[0])
    assert not polls and not vills
    tv=tv_check(s,'party',RAW/f'2024/party/taiwanvotes/{code}.gz','立委不分區政黨票')
    return dict(nccu=dict(status='record',url='https://vote.nccu.edu.tw/cec/np/data/2024/'+code+'.js',sha256=sha,
                          stations=sum(len(station[u['id']]) for u in s['units'])),taiwanvotes=tv)

def tv_check(s,kind,file,category):
    data=unpack(file)
    actual={}
    names={simple(c['name']):c['number'] for c in s['candidates']}
    for r in csv.DictReader(io.StringIO(data.decode('utf-8-sig'))):
        n=names[simple(r['政黨'])] if kind=='party' else r['號次']
        k=r['鄉鎮市區'],r['村里'],n
        assert k not in actual
        actual[k]=int(r['得票數'])
    expected={(u['townOfficial'],u['nameOfficial'].replace(chr(0xe006),'塭'),cid.split(':')[-1]):n for u in s['units'] for cid,n in u['votes']}
    assert actual==expected,(s['county'],kind,list(actual.keys()-expected.keys())[:2],list(expected.keys()-actual.keys())[:2])
    url='https://www.taiwanvotes.tw/data/csv/'+quote(category+'_2024_'+s['units'][0]['countyOfficial']+'.csv')
    return dict(status='record',sha256=digest(data),url=url,matchingCells=len(actual))

def compile_ballot(d,area=None):
    kind='president' if d['office']=='president' else d['ballot']
    folder=RAW/str(d['year'])/kind
    if area:folder=RAW/'2022/mayor'/area
    profile=folder/'elprof.csv.gz'
    ticks=folder/'elctks.csv.gz'
    vs=defaultdict(dict)
    visited=set()
    for i,r in enumerate(rows(ticks),1):
        if not int(r[5]):continue
        key=tuple(r[:6])
        n=int(r[6])
        assert n not in vs[key]
        vs[key][n]=(i,int(r[7]))
    results=defaultdict(list)
    cells=0
    for i,r in enumerate(rows(profile),1):
        if not int(r[5]):continue
        key=tuple(r[:6])
        county_station=(r[0],r[1],int(r[5]))
        assert county_station not in visited
        visited.add(county_station)
        uid=':'.join(r[:5])
        row=vs.pop(key)
        assert sorted(row)==list(range(1,len(row)+1))
        loc,votes=map(list,zip(*(row[n] for n in sorted(row))))
        valid,invalid,cast,registered=map(int,r[6:10])
        assert min(votes+[valid,invalid,cast,registered])>=0
        assert sum(votes)==valid and valid+invalid==cast<=registered,key
        results[uid].append([r[5],i,loc,valid,invalid,cast,registered,votes])
        cells+=len(votes)
    assert not vs
    checks=0
    seen=set()
    scope={}
    for e in d['counties']:
        if area and (e['code']=='10020' or (e['code'].startswith('6'))!=(area=='prv')):continue
        s=read(ROOT/e['file'])
        assert s['year']==d['year'] and s['ballot']==d['ballot'] and s['office']==d['office']
        assert all(digest(unpack(f))==next(p['sha256'] for p in s['provenance'] if p['file']==str(f.relative_to(ROOT))) for f in [profile,ticks])
        partial={(u['townCode'],label) for u in s['units'] if u['unitType']=='combined' for label in u['nameOfficial'].split('、')}
        for u in s['units']:
            uid=u['id']
            assert uid not in seen and uid in results
            seen.add(uid)
            group=results[uid]
            for j,f in enumerate(FIELDS):
                assert sum(r[3+j] for r in group)==u['statistics'][f],(uid,f)
                checks+=1
            for cid,votes in u['votes']:
                n=int(cid.split(':')[-1])
                assert sum(r[7][n-1] for r in group)==votes,(uid,cid)
                checks+=1
            assert all(len(r[7])==len(u['votes']) for r in group)
            if kind in ('plains','mountain') and u['unitType']!='combined':
                if (u['townCode'],u['nameOfficial']) in partial:
                    u.update(unitType='unresolved',scopeReason='single_line_also_in_merged_scope')
                if e['code']=='10016' and any(r[0]=='0105' for r in group):
                    u.update(unitType='unresolved',scopeReason='published_station_scope_differs')
        if kind in ('plains','mountain'):
            e.update(villages=sum(u['unitType']=='village' for u in s['units']),unresolved=sum(u['unitType']=='unresolved' for u in s['units']))
            save(ROOT/e['file'],s)
        info=dict(stations=sum(len(results[u['id']]) for u in s['units']))
        if kind=='party':
            info.update(party_check(s,results,d))
        if e['code']=='10016' and d['year']==2024:
            penghu_check(s,kind,results,info)
        scope[e['code']]=info
    assert seen==set(results)
    suffix='-'+area if area else ''
    path=ROOT/'assets/village-precincts'/(d['id']+suffix+'.json')
    if area:
        for e in d['counties']:
            if e['code'] in scope:e['precinctFile']=str(path.relative_to(ROOT))
    else:
        d['precinctFile']=str(path.relative_to(ROOT))
    payload=dict(dataset=d['id'],year=d['year'],office=d['office'],ballot=d['ballot'],date=s['electionDate'],
        locator='1-based CSV row numbers. Vote rows and counts in ballot number order. Shared scopes never allocated.',
        sources=[dict(file=str(f.relative_to(ROOT)),sha256=digest(unpack(f))) for f in [profile,ticks]],
        fields=['station','profileRow','voteRows',*FIELDS,'votes'],byUnit=results)
    save(path,payload)
    report=dict(id=d['id'],file=str(path.relative_to(ROOT)),units=len(seen),stations=len(visited),voteCells=cells,statistics=4*len(visited),checks=checks,counties=scope)
    print(d['id'],len(seen),len(visited),cells,checks,flush=True)
    return report

def penghu_check(s,kind,results,info):
    source=read(ROOT/'sources/villages/2024-penghu-evidence.json')
    for entry in source.values():
        for name,sha in entry['sha256'].items():
            assert digest((ROOT/entry['directory']/name).read_bytes())==sha
    notice=ROOT/source['683']['directory']/'station-notice.csv'
    precincts=ROOT/source['682']['directory']/(kind+'-precincts.csv')
    nominal={r['station']:r for r in csv.DictReader(notice.open())}
    ballot={r['station']:r for r in csv.DictReader(precincts.open())}
    assert set(nominal)==set(ballot)=={f'{i:04}' for i in range(1,121)}
    for u in s['units']:
        for rec in results[u['id']]:
            r=ballot.pop(rec[0])
            assert (r['historical_town'],r['reported_scope'])==(u['townOfficial'],u['nameOfficial']),(kind,rec[0],r['reported_scope'],u['nameOfficial'])
            assert [int(r[k]) for k in FIELDS]==rec[3:7]
            assert list(map(int,r['votes_by_ballot_number'].split(';')))==rec[7]
            assert nominal[rec[0]]['historical_town']==u['townOfficial']
    assert not ballot
    if kind=='president':
        labels=[dict(station=k,town=r['historical_town'],village=r['nominal_village_original'],
                     neighborhoods=r['neighborhoods_original'],page=int(r['notice_pdf_page']))
                for k,r in nominal.items()]
        assert sum(len(r['neighborhoods_expanded'].split(';')) for r in nominal.values())==1405
        save(ROOT/'assets/village-precincts/2024-penghu-notice.json',
             dict(date='2024-01-13',notice='澎選一字第1123150160號',
                  scope='nominal_only_no_ballot_allocation',rows=labels,
                  differences=list(csv.DictReader((notice.parent/'scope-differences.csv').open()))))
    info['chronicle']=dict(source='https://web.cec.gov.tw/api/file/2dd298dc-b506-458a-b75c-604af77c723a.pdf',
        sha256='3d8262937b287cd47b266842ae8c9cba2be491824df7f7139bedaad0f5021f4f',
        ballots=str(precincts.relative_to(ROOT)),scope=str(notice.relative_to(ROOT)),stations=120,
        adjudication='名义辖邻与实际票种范围分开，平地山地 0105 仅按原始统计范围保留。')
    if kind=='party':return
    folder=RAW/'2024/penghu'
    category=dict(president='總統',regional='區域立委',mountain='山地原住民立委',plains='平地原住民立委')[kind]
    info['taiwanvotes']=tv_check(s,kind,folder/(kind+'.csv.gz'),category)
    archive=unpack(folder/'nccu.json.gz')
    doc=json.loads(archive)
    by_town=kind in ['plains','mountain']
    keys=[{'plains':'town1','mountain':'town2'}[kind]] if by_town else [('pr' if kind=='president' else 'v0-')+str(i) for i in range(6)]
    expected=defaultdict(Counter)
    for u in s['units']:
        expected[u['countyOfficial']+u['townOfficial']+('' if by_town else u['nameOfficial'])].update(u['statistics'])
    fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
    variants={} if by_town else {'澎湖縣馬公市時裡里':'澎湖縣馬公市嵵裡里','澎湖縣湖西鄉果葉村':'澎湖縣湖西鄉菓葉村'}
    printed=0
    dashes=[]
    for key in keys:
        for tr in html.unescape(doc[key]['text']).split('<tr>'):
            if '澎湖縣' not in tr:continue
            name=re.search(r'(澎湖縣[^<]+)</a>',tr)[1]
            data=re.findall(r'<td align=right>([0-9]+|--)</td>',tr)
            stats=expected.pop(variants.get(name,name))
            assert len(data)==4 or (len(data)==5 and data[-1]=='--'),(name,data)
            data=data[:4]
            for k,n in zip(fields,data,strict=True):
                if n=='--':
                    assert stats[k]==0
                    dashes.append([name,k])
                else:
                    assert stats[k]==int(n),(name,k,n)
                    printed+=1
    assert not expected
    info['nccu']=dict(status='record',scope='town_profiles' if by_town else 'village_profiles',
        checks=printed,variants=variants,notPrinted=dashes,sha256=digest(archive),urls=[doc[k]['url'] for k in keys])



def main():
    m=read(OUT/'manifest.json')
    reports=[compile_ballot(d) for d in m['datasets'] if d['year'] in (2016,2020,2024)]
    mayor=next(d for d in m['datasets'] if d['id']=='2022-mayor-regional')
    reports.extend(compile_ballot(mayor,area) for area in ['city','prv'])
    save(OUT/'manifest.json',m)
    totals={k:sum(r[k] for r in reports) for k in ['units','stations','voteCells','statistics','checks']}
    national,sha=parse_np('2024')
    assert national['date']=='2024-01-13'
    assert [p['seq'] for p in national['parties']]==list(range(1,17))
    sums=[0]*20
    for c in national['cities']:
        s=read(OUT/'2024-legislative-party'/(c['k']+'.json'))
        v=[0]*16
        for u in s['units']:
            for cid,n in u['votes']:v[int(cid.split(':')[-1])-1]+=n
        totals_city=[sum(u['statistics'][k] for u in s['units']) for k in FIELDS]+v
        assert totals_city==c['prof'][:4]+[x[0] for x in c['v']]
        sums=[a+b for a,b in zip(sums,totals_city,strict=True)]
    assert sums==national['prof'][:4]+[x[0] for x in national['nat']]
    save(ROOT/'reports/village-precinct-intake.json',dict(datasets=reports,totals=totals,
        partyNational=dict(sha256=sha,url='https://vote.nccu.edu.tw/cec/np/data/2024.js',checks=460),
        adjudication='只按当届原始选区、乡镇、统计单元及所号关联。2024 政党票三处发布资料同源。台南安南区公塭里与塭南里仅核对时解码原表私用字 U+E006。澎湖政大双横线未计入直接核验数。其他未获三源的所别保留独立复核任务。'))
    print(totals)

if __name__=='__main__':
    main()
