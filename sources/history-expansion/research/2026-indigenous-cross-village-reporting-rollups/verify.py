import csv,hashlib,io,json,re,sys,zipfile
from pathlib import Path
from collections import defaultdict,Counter
from urllib.request import urlopen
import xlrd
root=Path(__file__).resolve().parent
indir=Path(sys.argv[1]) if len(sys.argv)>1 else root/'inputs'
sources=json.loads((root/'sources.json').read_text())
def get(f):
    p=indir/f
    if p.is_file(): a=p.read_bytes()
    else:
        with urlopen(sources[f]['url'],timeout=50) as r:a=r.read()
    assert hashlib.sha256(a).hexdigest()==sources[f]['sha256'],f
    return a
archive=zipfile.ZipFile(io.BytesIO(get('returns.zip')))
format_label=lambda x: x.replace('檨','檨').replace('龜売','龜売')
glyphmap={}
for line in get('glyph-871.ndjson').decode().splitlines():
    x=json.loads(line)
    for raw,new in zip(x['rawLabels'],x['normalizedLabels']):
        if raw!=new:
            k=(x['pr'],x['town'],raw)
            assert glyphmap.setdefault(k,new)==new
def labels(text,pr,town):
    return frozenset(format_label(glyphmap.get((pr,town,x),x)) for x in re.split('[、,，]',text) if x)
out=[]
held=[]
counts=Counter()
covered_stations={}
handled={
    (832,9,'彰化市',frozenset(('古夷里','寶廍里'))):871,
    (832,9,'彰化市',frozenset(('東芳里','磚磘里'))):871,
    (832,10,'北斗鎮',frozenset(('西德里','重慶里'))):832,
}
for pr,plains in [(827,15),(828,12),(829,12),(831,7),(832,9)]:
    m=json.loads(get(f'{pr}-metrics-and-sources.json'))
    b=archive.read(m['member']);assert hashlib.sha256(b).hexdigest()==m['memberSha256']
    book=xlrd.open_workbook(file_contents=b)
    for w,spec in m['ballotSheets'].items():
        distr=int(re.search(r'\d+',w).group())
        townrows=defaultdict(list)
        town=None;active=None
        votes_meta=spec['candidates']
        N=len(votes_meta)
        ws=book.sheet_by_name(w)
        for n in range(1,N+1):
            assert str(n)+'\n'+votes_meta[str(n)]['nameOriginal'] in ws.cell_value(2,n+2)
        for i in range(4,ws.nrows):
            row=ws.row_values(i)
            if row[0]:town=str(row[0])
            cell=str(row[2])
            if not town:continue
            if re.fullmatch(r'\d{1,4}',cell):
                active=dict(station=cell.zfill(4),originalLines=[row[1]],excelRows=[i+1],votes={str(n):int(row[2+n]) for n in range(1,N+1)},statistics={k:int(row[N+j]) for k,j in [('valid_votes',3),('invalid_votes',4),('ballots_cast',5),('registered_voters',9)]})
                v=active['statistics']
                assert sum(active['votes'].values())==v['valid_votes'] and v['valid_votes']+v['invalid_votes']==v['ballots_cast']<=v['registered_voters']
                townrows[town].append(active)
            elif cell:
                active=None
            elif row[1] and active:
                active['originalLines'].append(row[1]);active['excelRows'].append(i+1)
        for t,rs in townrows.items():
            for r in rs:r['memberSet']=labels(''.join(r['originalLines']),pr,t)
        fname=f"{pr}-{'plain' if distr==plains else 'mountain'}.csv"
        groups=defaultdict(list)
        for i,r in enumerate(csv.DictReader(io.StringIO(get(fname).decode('utf-8-sig'))),2):
            if not re.search(r'第0*'+str(distr)+r'選舉區',r['選區']):continue
            town=r['鄉鎮市區']; members=labels(r['村里'],pr,town)
            if len(members)>1:groups[town,members].append((i,r))
        for (town,members), tv in groups.items():
            key=(pr,distr,town,members)
            if key in handled:
                counts['previously_reconciled_omitted']+=1
                continue
            if len(tv)!=N or len({r['號次'] for _,r in tv})!=N:
                counts['duplicate_or_incomplete_tv_keys']+=1
                continue
            recv={r['號次']:int(r['得票數']) for _,r in tv}
            if not sum(recv.values()):continue
            raw=townrows[town]
            potential=[r for r in raw if r['memberSet']&members and r['statistics']['registered_voters']>0]
            fine=[r for r in potential if r['memberSet']==members]
            own={k:sum(r['votes'][k] for r in fine) for k in recv}
            if own==recv:
                counts['same_reporting_scope']+=1
                continue
            if not potential or any(r['memberSet']-members for r in potential):
                counts['outside_member_or_no_sources']+=1
                continue
            allrows=[r for r in raw if r['memberSet']&members and r['memberSet']<=members]
            assert len({r['station'] for r in allrows})==len(allrows),(key,allrows)
            whole={k:sum(r['votes'][k] for r in allrows) for k in recv}
            if whole!=recv:
                counts['complete_subset_did_not_reconcile']+=1
                continue
            stat={k:sum(r['statistics'][k] for r in allrows) for k in allrows[0]['statistics']}
            counts['scope_aggregate_reconciled']+=1
            for r in potential:
                sk=(pr,distr,r['station'])
                covered_stations.setdefault(sk,[]).append(sorted(members))
            out.append(dict(relatedPR=pr,officialWorksheet=w,town=town,members=sorted(members),originalTownSheetMember=m['member'],
                        officialExactGroupOnlyVotes=own,officialNonoverlappingRows=[{k:v for k,v in r.items() if k!='memberSet'} for r in allrows],
                        officialArithmeticAggregate=stat,taiwanVotesCSVRows=[i for i,_ in tv],candidateVotesByBallot=recv,
                        additionalVotes=0,legalScopeVerified=False,aggregationUse='compare_only_do_not_add_to_station_votes'))
assert all(len(v)==1 for v in covered_stations.values()),[(k,v) for k,v in covered_stations.items() if len(v)>1]
incidence=[(a['relatedPR'],a['officialWorksheet'],r['station']) for a in out for r in a['officialNonoverlappingRows']]
assert len(incidence)==len(set(incidence))==143
assert len(out)==30 and sum(len(a['candidateVotesByBallot']) for a in out)==150
assert sum(a['officialArithmeticAggregate']['valid_votes'] for a in out)==205
result={'summary':dict(counts),'rows':out}
render=''.join(json.dumps(a,ensure_ascii=False,separators=(',',':'))+'\n' for a in out)
p=root/'reconciliation.ndjson'
if '--generate' in sys.argv:p.write_text(render)
else:assert p.read_text()==render
print(dict(counts))
for x in out:print(x['relatedPR'],x['officialWorksheet'],x['town'],x['members'],[r['station'] for r in x['officialNonoverlappingRows']],x['officialArithmeticAggregate']['valid_votes'],x['officialExactGroupOnlyVotes'],x['candidateVotesByBallot'])
