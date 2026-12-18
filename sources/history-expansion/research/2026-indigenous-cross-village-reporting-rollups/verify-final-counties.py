"""Verify additional composite totals without assigning any votes to individual villages."""
import csv,hashlib,io,json,re,sys,zipfile
from pathlib import Path
from collections import defaultdict,Counter
from subprocess import check_output
import xlrd
root=Path(__file__).resolve().parent
indir=Path(sys.argv[1]) if len(sys.argv)>1 else root/'inputs'
sources=json.loads((root/'final-counties-sources.json').read_text())
def get(f):
    p=indir/f
    if p.is_file():a=p.read_bytes()
    else:
        a=check_output(['curl','-fsSL','--max-time','50',sources[f]['url']])
    assert hashlib.sha256(a).hexdigest()==sources[f]['sha256'],f
    return a
archive=zipfile.ZipFile(io.BytesIO(get('returns.zip')))
glyphmap={('10010','東石鄉','下楫村'):'下揖村',('10008','竹山鎮','硘\ue008里'):'硘磘里',('10008','名間鄉','\ue02d下村'):'廍下村'}
def labels(v,c,t):
    return frozenset(glyphmap.get((c,t,w),w) for w in re.split('[、,，]',v) if w)
results=[];held=[];counts=Counter()
county_prs={'10010':823,'10015':727,'10009':700,'10013':681,'10016':689,'09020':None,'09007':None,'65000':674,'10020':None}
for county,pr in county_prs.items():
    m=sources['workbooks'][county]
    raw=archive.read(m['member']);assert hashlib.sha256(raw).hexdigest()==m['memberSha256']
    book=xlrd.open_workbook(file_contents=raw)
    districts=defaultdict(list)
    for e in ('plain','mountain'):
        f=e+'-'+county+'.csv'
        if f not in sources:continue
        for i,r in enumerate(csv.DictReader(io.StringIO(get(f).decode('utf-8-sig'))),2):
            d=int(re.search(r'第(\d+)選舉區',r['選區'])[1])
            districts[d].append((f,i,r))
    for district,tv in sorted(districts.items()):
        sh=book.sheet_by_name(f'第{district}選舉區')
        head=[(re.match(r'^(\d+)\n',v)[1],j) for j,v in enumerate(sh.row_values(2)) if isinstance(v,str) and re.match(r'^(\d+)\n',v)]
        N=len(head);assert N and head==[(str(i),i+2) for i in range(1,N+1)]
        allstations=defaultdict(list)
        town=None;current=None
        for i in range(4,sh.nrows):
            a=sh.row_values(i)
            if a[0]:town=str(a[0])
            if not town:continue
            if re.fullmatch(r'\d{1,4}',str(a[2])):
                current=dict(station=str(a[2]).zfill(4),rows=[i+1],originalLabels=[a[1]],votes={k:int(str(a[j]).replace(",","")) for k,j in head},statistics={k:int(str(a[N+j]).replace(",","")) for k,j in [('valid_votes',3),('invalid_votes',4),('ballots_cast',5),('registered_voters',9)]})
                v=current['statistics']; assert sum(current['votes'].values())==v['valid_votes'] and v['valid_votes']+v['invalid_votes']==v['ballots_cast']<=v['registered_voters']
                allstations[town].append(current)
            elif a[2]:current=None
            elif a[1] and current:
                current['originalLabels'].append(a[1]); current['rows'].append(i+1)
        for t,rr in allstations.items():
            for r in rr:r['members']=labels(''.join(r['originalLabels']),county,t)
        groups=defaultdict(list)
        for f,i,r in tv:
            t=r['鄉鎮市區'];S=labels(r['村里'],county,t)
            if len(S)>1 and (county!='10010' or (t=='東石鄉' and S=={'下揖村','溪下村'})):groups[t,S].append((f,i,r))
        for (town,members),ev in groups.items():
            if len(ev)!=N or len({r['號次'] for _,_,r in ev})!=N:
                counts['incomplete_candidate_key']+=1
                continue
            target={r['號次']:int(r['得票數']) for _,_,r in ev}
            assert set(target)=={k for k,_ in head}
            if not sum(target.values()):continue
            ar=allstations[town]
            active=[r for r in ar if r['members']&members and r['statistics']['registered_voters']>0]
            same={k:sum(r['votes'][k] for r in active if r['members']==members) for k in target}
            if same==target and county!='10010':counts['same_reporting_scope']+=1;continue
            if not active or any(r['members']-members for r in active):
                counts['outside_or_unmatched']+=1
                held.append(dict(countyCode=county,worksheet=sh.name,town=town,taiwanVotesSource=ev[0][0],taiwanVotesRows=[i for _,i,_ in ev],taiwanVotesOriginalLabels=sorted({r['村里'] for _,_,r in ev}),matchedVotes=None,taiwanVotesByBallotNumber=target,originalStations=[{k:v for k,v in r.items() if k!='members'} for r in active],reason='scope_or_glyph_unverified',legalBoundaryVerified=False))
                continue
            kept=[r for r in ar if r['members']&members and r['members']<=members]
            assert len(set(r['station'] for r in kept))==len(kept)
            if {k:sum(r['votes'][k] for r in kept) for k in target}!=target:counts['does_not_reconcile']+=1;continue
            stat={k:sum(r['statistics'][k] for r in kept) for k in kept[0]['statistics']}
            counts['explained_scoped_glyph' if county=='10010' and same==target else 'explained_different_aggregation']+=1
            results.append(dict(countyCode=county,priorPR=pr,town=town,worksheet=sh.name,workbookMember=m['member'],members=sorted(members),originalStations=[{k:v for k,v in r.items() if k!='members'} for r in kept],matchedVotes=target,ballotNumberLabels={k:sh.cell_value(2,j).split('\n')[1] for k,j in head},taiwanVotesOriginalLabels=sorted({r['村里'] for _,_,r in ev}),originalExactGroupVotes=same,arithmeticAggregate=stat,taiwanVotesSource=ev[0][0],taiwanVotesRows=[i for _,i,r in ev],additionalVotes=0,legalBoundaryVerified=False))
incidence=[(a['countyCode'],a['worksheet'],s['station']) for a in results for s in a['originalStations']]
assert len(set(incidence))==len(incidence)==151
assert len(results)==34 and len(held)==5 and counts['same_reporting_scope']==177
assert sum(len(r['matchedVotes']) for r in results)==111
assert sum(r['arithmeticAggregate']['valid_votes'] for r in results)==919
assert results[0]['countyCode']=='10010' and results[0]['originalExactGroupVotes']=={'1':1}
assert any(r['town']=='烏來區' and r['arithmeticAggregate']['valid_votes']==665 for r in results)
assert all(r['additionalVotes']==0 and not r['legalBoundaryVerified'] for r in results)



rfile=root/'final-counties.ndjson'
output=''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in results)
heldOutput=''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in held)
heldfile=root/'final-counties-held.ndjson'
if '--generate' in sys.argv:
    rfile.write_text(output);heldfile.write_text(heldOutput)
else:
    assert rfile.read_text()==output and heldfile.read_text()==heldOutput
print(dict(counts))
print(len(results),len(incidence),sum(len(a['matchedVotes']) for a in results),sum(a['arithmeticAggregate']['valid_votes'] for a in results))
for a in results: print(a['countyCode'],a['worksheet'],a['town'],a['members'],a['arithmeticAggregate']['valid_votes'])
