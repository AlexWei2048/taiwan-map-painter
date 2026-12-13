"""Reproduce 2026-11-28 Hsinchu County mountain council D13/D14 research from exact originals.
Usage: python verify.py RAW_DIR MAIN_ASSETS_HISTORY_2026_JSON OUTPUT_DIR MAIN_VILLAGE_REFERENCE_JSON DISTRICT
Requires Python, lxml, PyMuPDF. See sources.json for source URLs and SHA-256.
"""
import sys, json, hashlib, gzip, re, csv
from pathlib import Path
from collections import defaultdict, Counter
from lxml import html
import fitz

raw, main, out, map_reference = map(Path, sys.argv[1:5])
d=sys.argv[5]
assert d in ("13","14")
contest="council:10004:"+d
out.mkdir(exist_ok=True)
off='https://vote.cec.gov.tw/2026-local/zh-TW'
towns=dict(zip((f'{i:03}' for i in range(10,131,10)),
    '竹北市 竹東鎮 新埔鎮 關西鎮 湖口鄉 新豐鄉 芎林鄉 橫山鄉 北埔鄉 寶山鄉 峨眉鄉 尖石鄉 五峰鄉'.split()))
urls={}
def source(filename,url):
    urls[filename]=url
    return raw/filename
def read(k,t,s='0000'):
    filename=f'V-{d}-{t}-{s}.html' if s!='0000' else f'{k}-{d}-{t}.html'
    p=source(filename,f'{off}/{k}/10004{d}{t}000{s}.html')
    dom=html.fromstring(p.read_text(encoding='utf-8-sig'))
    header=dom.xpath('//*[@id="vote-table-header"]//b/text()')
    assert len(header)==1 and f'新竹縣 縣議員選舉 第{d}選舉區(山地原住民)' in header[0], (p,header)
    if t!='000': assert towns[t] in header[0], (p,header)
    if s!='0000': assert '總投票所數:' in dom.text_content() and '/1' in dom.text_content(), (p,header)
    return [[c.text_content().strip() for c in tr.xpath('td')] for tr in dom.xpath('//tbody/tr')]
def num(s): return int(s.replace(',',''))
def plus(rows): return list(map(sum,zip(*rows))) if rows else [0,0,0,0]
def stats(a):
    e,c,v,i=map(num,a[1:5]); assert 0<=v<=c<=e and i>=0 and c==v+i, a
    assert abs(float(a[5])-(c/e*100 if e else 0))<=.005001, a
    return [e,c,v,i]
numbers={str(i) for i in range(1,6 if d=='13' else 4)}
nc=len(numbers)
def votes(rows):
    assert len(rows)==nc and {a[1] for a in rows}==numbers,rows
    return [num(a[4]) for a in sorted(rows,key=lambda a:a[1])]
def check_rate(rows,valid):
    assert sum(votes(rows))==valid
    if valid:
        for a in rows: assert abs(float(a[5])-num(a[4])/valid*100)<=.005001,(a,valid)

base=json.loads(main.read_text())
cont=next(a for a in base['contests'] if a['contest_id']==contest)
parent=[cont[k] for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]
allowed=set(('120 010 050 060 040 030 080' if d=='13' else '130 070 020 100 090 110').split())
county=read('ST','000')
assert county[0][0]=='總計' and stats(county[0])==parent
ct={a[0]:stats(a) for a in county[1:]}
assert set(ct)=={towns[t] for t in allowed} and plus(list(ct.values()))==parent
district=sorted(read('T3','000'),key=lambda a:a[1]); check_rate(district,parent[2])
baserows=[a for a in base['rows'] if a.get('candidateId','').startswith(contest+':')]
main_district={a['number']:a for a in baserows if a['level']=='district'}
candidates=[]
for a in district:
    m=main_district[a[1]]
    assert (m['name'],m['gender'],m['votes'],m['elected'],m['party'])==(a[2].translate(str.maketrans('國經偉羅張･','国经伟罗张．')),a[3],num(a[4]),bool(a[0]),{'無黨籍及未經政黨推薦':'无党籍','中國國民黨':'中国国民党','民主進步黨':'民主进步党'}.get(a[6],a[6]))
    assert a[6] in ('無黨籍及未經政黨推薦','中國國民黨','民主進步黨')
    candidates.append(dict(number=a[1],candidateId=m['candidateId'],originalCells=a,mainExisting={k:m[k] for k in ('name','gender','party','votes','elected')}))
assert (cont['seats'],cont['reserved_seats'])==(1,0) and sum(bool(a[0]) for a in district)==1
legal=fitz.open(source('legal.pdf','https://info.cec.gov.tw/vote2026/static/file/2074fdd683844689b5bbdfe0e3ac48b3.pdf'))
legalPage = 6 if d=='13' else 7
assert f'第{d}選舉區' in legal[legalPage].get_text()
assert all(towns[t] in legal[legalPage].get_text() for t in allowed)
winner=fitz.open(source('winners.pdf','https://web.cec.gov.tw/api/file/75e342d7-567e-48b9-bf11-bf9bf690df09.pdf'))
assert all(s in winner[16].get_text() for s in (['曾國大','Masaw','Moto','1,848'] if d=='13' else ['張益生','2,092']))
p=source('initial.pdf','https://web.cec.gov.tw/api/file/c5a7f6ba-2d08-4b58-9ea4-7fe941286b3f.pdf')
pdf={}
for page in fitz.open(p):
    boundaries=sorted(set(round(s[1].y,2) for d in page.get_drawings() for s in d['items'] if s[0]=='l' and abs(s[1].y-s[2].y)<.03 and min(s[1].x,s[2].x)<73 and max(s[1].x,s[2].x)>155))
    words=page.get_text('rawdict')['blocks']
    for y,z in zip(boundaries,boundaries[1:]):
        cells=['']*9
        spans=[s for b in words if 'lines' in b for l in b['lines'] for s in l['spans']]
        from bisect import bisect_right
        for s in sorted(spans,key=lambda s:(round(s['bbox'][1],1),s['bbox'][0])):
            for ch in s['chars']:
                x1,y1,x2,y2=ch['bbox']
                if not y<(y1+y2)/2<z: continue
                col=bisect_right([72,163,410,452,510,551,651,714],(x1+x2)/2)
                cells[col]+=ch['c']
        station=re.search(r'第(\d{4})投',cells[1])
        if station:
            sid=station[1]
            assert sid not in pdf and cells[0].strip() in towns.values(),(sid,cells)
            pdf[sid]=dict(page=page.number+1,town=cells[0].strip(),generalVillage=cells[3].strip(),generalNeighbors=cells[4].strip(),nativeVillage=cells[5].strip(),nativeNeighbors=cells[6].strip(),electorate=cells[7].strip(),note=cells[8].strip())
assert set(pdf)=={f'{i:04}' for i in range(1,493)},(len(pdf),sorted({f'{i:04}' for i in range(1,493)}-set(pdf)))
u='https://info.cec.gov.tw/vote2026/static/json/tbox/10004/'
j=json.loads(source('0210004.json',u+'0210004.json').read_text(encoding='utf-8-sig'))
source('0210004_deptLiNeighbor.json',u+'0210004_deptLiNeighbor.json')
reference=json.loads(source('0110004.json',u+'0110004.json').read_text(encoding='utf-8-sig'))
known={d['deptCode']:{l['liName']:l['liCode'] for l in d['lis']} for d in reference['depts']}
assert set(known)==set(towns) and sum(map(len,known.values()))==193
mapids={a['id']:a for a in json.loads(map_reference.read_text()) if a.get('county')=='新竹县'}
assert {f'10004{t}{code}' for t,names in known.items() for code in names.values()}==set(mapids)
lookup=defaultdict(list)
for dept in j['depts']:
    for l in dept['lis']:
        for s in l['tboxs']:
            lookup[dept['deptCode'],s['tboxNo']].append(dict(liCode=l['liCode'],liName=l['liName'],scope=s['ScopeLiName'],neighbor=s['neighbor']))
assert all(t!='010' for t,s in lookup)
rows=[]; group=defaultdict(list); townsums=[]; cv=[]
for t,n in towns.items():
    if t not in allowed: continue
    above=read('ST',t); vtop=read('T3',t)
    assert above[0][0]=='總計' and stats(above[0])==ct[n]
    check_rate(vtop,ct[n][2])
    namesimp=n.translate(str.maketrans('東鎮關豐鄉橫寶','东镇关丰乡横宝'))
    m={a['number']:a['votes'] for a in baserows if a['level']=='town' and a['town']==namesimp}
    assert m=={a[1]:num(a[4]) for a in vtop},(n,m,vtop)
    townrows=[]
    for a in above[1:]:
        s=a[0]; st=stats(a)
        assert pdf[s]['town']==n,(s,pdf[s],n)
        p=pdf[s]; w=lookup[t,s]
        observed=read('T3',t,s) if st[0] else None
        if observed:
            check_rate(observed,st[2])
            assert all(next(c for c in candidates if c['number']==a[1])['originalCells'][2:4]==a[2:4] for a in observed)
        else: assert not st[0] and not any(st)
        # Only assign when both same-election, ballot-specific sources give the same one explicit village.
        # Initial notice only: multiple names, scope differences, or unverified amendments remain provisional.
        # Match exact roster labels solely inside the dedicated native-scope text, never the address.
        pattern='|'.join(map(re.escape, sorted(known[t],key=lambda n:(-len(n),n))))
        printable=set(re.findall(pattern,p['nativeVillage']+';'+p['nativeNeighbors']))
        # Any other Chinese place name or text outside the known label list stays unresolved.
        remaining=re.sub(pattern,'',p['nativeVillage']+';'+p['nativeNeighbors']).replace('全里','').replace('全村','')
        official=set(x['liName'] for x in w if x['liName'] and '不含山地原住民議員' not in (x['scope'] or ''))
        agree=st[0] and '山地' in p['electorate'] and bool(printable) and official==printable and not re.search(r'[\u4e00-\u9fff]',remaining)
        status=('candidate_single_label_agreement' if len(official)==1 else 'candidate_combined_label_agreement') if agree else ('zero_registered' if not st[0] else 'scope_unresolved')
        row=dict(townCode=t,town=n,station=s,statistics=st,rawStatistics=a,candidateVotes=observed,originalNotice=p,official0210004=w,originalVillageLabels=sorted(printable),officialVillageLabels=sorted(official),status=status)
        rows.append(row); townrows.append(row)
        if agree: group[t,tuple(sorted(official))].append(row)
    assert plus([a['statistics'] for a in townrows])==ct[n]
    assert [sum(votes(a['candidateVotes'])[i] for a in townrows if a['candidateVotes']) for i in range(nc)]==votes(vtop)
    townsums.append(dict(townCode=t,town=n,statistics=ct[n],candidateVotes=votes(vtop)))
    cv.append(votes(vtop))
assert len(rows)==len(set(a['station'] for a in rows))==sum(p['town'] in {towns[t] for t in allowed} for p in pdf.values())
assert list(map(sum,zip(*cv)))==votes(district)
unresolved=[a for a in rows if a['status']=='scope_unresolved']
# Agreement groups are intentionally a provisional subtotal, not claimed complete village totals:
# any unresolved positive station can contain one of these villages.
g=[dict(townCode=t,villages=list(v),rosterCodeReferences=[known[t][n] for n in v],referenceMapIds=[f'10004{t}{known[t][n]}' for n in v],stationIds=[r['station'] for r in rr],statistics=plus([r['statistics'] for r in rr]),candidateVotes=list(map(sum,zip(*(votes(r['candidateVotes']) for r in rr)))),status='partial_research_subtotal_not_for_map') for (t,v),rr in sorted(group.items())]
zones=Counter(a['status'] for a in rows)
assert plus([a['statistics'] for a in g]+[a['statistics'] for a in unresolved])==parent
# The same-origin TaiwanVotes publication has a dedicated mountain file with original village/group labels.
tvpl=source('taiwanvotes-mountain.csv','https://taiwanvotes.tw/data/csv/%E5%B1%B1%E5%9C%B0%E5%8E%9F%E4%BD%8F%E6%B0%91%E8%AD%B0%E5%93%A1_2026_%E6%96%B0%E7%AB%B9%E7%B8%A3.csv?v=20261204022701')
tvgroups=defaultdict(list)
with tvpl.open(encoding='utf-8-sig',newline='') as f:
    for a in csv.DictReader(f):
        assert a['屆期']=='2026' and a['縣市']=='新竹縣' and a['選區'] in {'新竹縣第13選舉區','新竹縣第14選舉區'}
        if a['選區']!=f'新竹縣第{d}選舉區': continue
        c=next(c for c in candidates if c['number']==a['號次'])
        assert (a['候選人'],a['政黨'],bool(a['當選註記']))==(c['originalCells'][2],c['originalCells'][6],bool(c['originalCells'][0]))
        t=next(t for t,n in towns.items() if n==a['鄉鎮市區'])
        tvgroups[t,a['村里']].append(dict(candidateId=c['candidateId'],number=a['號次'],votes=num(a['得票數']),raw=a))
tvout=[]; groupIndex={(a['townCode'],tuple(a['villages'])):a for a in g}
for (t,label),aa in sorted(tvgroups.items()):
    vv=sorted(label.split('、'))
    assert len(vv)==len(set(vv)) and set(vv)<=set(known[t]) and {a['number'] for a in aa}==numbers and len(aa)==nc, (t,label)
    aa.sort(key=lambda a:a['number'])
    p=groupIndex.get((t,tuple(vv)))
    cmp='no_exact_label_group_in_precinct_reconstruction' if not p else ('matches_provisional_precinct_subtotal' if p['candidateVotes']==[a['votes'] for a in aa] else 'not_equal_to_partial_subtotal_not_a_source_conflict')
    tvout.append(dict(contestId=contest,townCode=t,town=towns[t],originalLabel=label,villages=vv,referenceMapIds=[f'10004{t}{known[t][v]}' for v in vv],votes=aa,statistics=None,precinctComparison=cmp))
for a in townsums:
    sub=[z for z in tvout if z['townCode']==a['townCode']]
    assert [sum(z['votes'][i]['votes'] for z in sub) for i in range(nc)]==a['candidateVotes'],a
def write(filename,obj):
    b=json.dumps(obj,ensure_ascii=False,indent=2).encode()+b'\n'
    (out/filename).write_bytes(gzip.compress(b,mtime=0) if filename.endswith('.gz') else b)
write('station-evidence.json.gz',dict(pollingDate='2026-11-28',countyCode='10004',office='council',contestId=contest,electorate='mountain',statsFields=['registered','cast','valid','invalid'],candidateVoteColumns=['electedMark','number','name','gender','votes','voteSharePercent','recommendation'],candidates=candidates,county=parent,towns=townsums,stations=rows))
write('village-research-subtotals.json',g)
write('taiwanvotes-original-village-units.json.gz',tvout)
write('sources.json',dict(officialPages={f:dict(url=url,sha256=hashlib.sha256((raw/f).read_bytes()).hexdigest()) for f,url in sorted(urls.items())},unavailableOrUnchecked={'NCCU':'政大歷屆公開目錄只列至2022縣市議員；本屆分所分村資料未獨立核驗： https://vote.nccu.edu.tw/cec/ceclist.asp','TaiwanVotes':'山地專檔保留原始單組；票數逐鄉鎮合計對帳，與中選會同源分發，不宣稱獨立核驗','countyAmendment':'11月19日有變更公告索引，未取得附件；初版轄區不得充當投票日認定'}))
print(dict(district=d,stations=len(rows),candidateCells=sum(len(a['candidateVotes'] or []) for a in rows),observedZero=sum(num(z[4])==0 for a in rows for z in a['candidateVotes'] or []),zones=zones,groups=len(g),pooledGroups=sum(len(a['villages'])>1 for a in g),parent=parent,unresolved=plus([a['statistics'] for a in unresolved]),sources=len(urls),tvGroups=len(tvout),tvPooled=sum(len(a['villages'])>1 for a in tvout),tvCompare=Counter(a['precinctComparison'] for a in tvout)))
