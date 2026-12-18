"""Reproduce original 2026 return, name evidence, and candidate-number comparison."""
import csv, hashlib, io, json, re, subprocess, sys, zipfile
from pathlib import Path
import xlrd
here = Path(__file__).resolve().parent
root = Path(sys.argv[1]) if len(sys.argv)>1 else here
source = json.loads((here/'scoped-variant-sources.json').read_text())
def load(name):
    path = root/name
    data = path.read_bytes() if path.exists() else subprocess.check_output(['curl','-fsSL','--max-time','60',source[name]['url']])
    assert hashlib.sha256(data).hexdigest() == source[name]['sha256'],name
    return data
cases = [
 ('10009','03',7,'西螺鎮','0412','公館里','公舘里'),
 ('10009','02',8,'元長鄉','0226','瓦\ue008村','瓦磘村'),
 ('10013','02',9,'里港鄉','0381','三\ue02d村','三廍村'),
 ('10013','02',13,'林邊鄉','0605','崎峰村','崎峯村'),
 ('65000','03',12,'永和區','1779','新\ue02d里','新廍里'),
]
archive = zipfile.ZipFile(io.BytesIO(load('returns.zip')))
paper = subprocess.check_output(['pdftotext','-layout','-f','48','-l','48','-','-'], input=load('ptec.pdf')).decode()
# Confirm the paper reports the transfer to 0605, not just a venue address.
assert re.search(r'0605\s+投開票所[^\n]*?崎峯村\s+全村\s+山原\s+\(0604\s*山\)',paper)
prior = {(r['countyCode'],r['town']):r for r in map(json.loads,(here/'final-counties-held.ndjson').read_text().splitlines())}
assert set(prior)=={(c,town) for c,_,_,town,_,_,_ in cases}
results = []
for c,ballot,d,town,station,old,new in cases:
    r = prior[c,town]
    matched = set(r['taiwanVotesOriginalLabels'][0].split('、'))
    assert new in matched
    f = r['taiwanVotesSource']
    tv = [(i,row) for i,row in enumerate(csv.DictReader(io.StringIO(load(f).decode('utf-8-sig'))),2)
          if row['鄉鎮市區']==town and set(row['村里'].split('、'))==matched and int(re.search(r'第(\d+)選舉區',row['選區'])[1])==d]
    assert [i for i,_ in tv]==r['taiwanVotesRows']
    tv_votes = {v['號次']:int(v['得票數']) for i,v in tv}
    assert len(tv)==len(tv_votes) and tv_votes==r['taiwanVotesByBallotNumber']
    m=source['workbooks'][c]
    x=archive.read(m['member'])
    assert hashlib.sha256(x).hexdigest()==m['memberSha256']
    sh=xlrd.open_workbook(file_contents=x).sheet_by_name(f'第{d}選舉區')
    cols = [(re.match(r'^(\d+)\n',v)[1],j) for j,v in enumerate(sh.row_values(2)) if isinstance(v,str) and re.match(r'^(\d+)\n',v)]
    n=len(cols)
    assert {k for k,_ in cols}==set(tv_votes)
    slots=[]; town_active=''; current=None
    for i in range(4,sh.nrows):
        row=sh.row_values(i)
        if row[0]:town_active=row[0];current=None
        if town_active!=town:continue
        if re.fullmatch(r'\d{1,4}',str(row[2])):
            current=dict(station=str(row[2]).zfill(4),rows=[i+1],originalLabels=[row[1]],
                votes={k:int(str(row[j]).replace(',','')) for k,j in cols},
                statistics={k:int(str(row[n+j]).replace(',','')) for k,j in [('valid_votes',3),('invalid_votes',4),('ballots_cast',5),('registered_voters',9)]})
            slots.append(current)
        elif row[2]:current=None
        elif row[1] and current:
            current['rows'].append(i+1)
            current['originalLabels'].append(row[1])
    assert len({s['station'] for s in slots})==len(slots) and slots
    selected=[]
    for row in slots:
        S={new if x==old else x for x in re.split('[、,，]',''.join(row['originalLabels'])) if x}
        if S&matched and row['statistics']['registered_voters']>0:
            assert S<=matched
            st=row['statistics']
            assert sum(row['votes'].values())==st['valid_votes'] and st['valid_votes']+st['invalid_votes']==st['ballots_cast']<=st['registered_voters']
            selected.append(row)
    assert selected==r['originalStations']
    focus=next(s for s in selected if s['station']==station)
    assert old in ''.join(focus['originalLabels'])
    assert {k:sum(s['votes'][k] for s in selected) for k in tv_votes}==tv_votes
    directory=next(v for v in json.loads(load(f'dir-{c}.json'))['depts'] if v['deptName']==town)
    codes={v['liName']:v['liCode'] for v in directory['lis'] if v['liName'] in matched}
    assert set(codes)==matched
    precincts=set(s['station'] for s in selected)
    if station=='0605':precincts.add('0604')
    entries=sorted([{'name':li['liName'],'code':li['liCode'],'station':v['tboxNo'],
               'scope':re.sub(r'<[^>]+>','',v['ScopeLiName']), 'neighbor':re.sub(r'<[^>]+>','',v['neighbor'])}
              for dep in json.loads(load(f'tbox-{ballot}-{c}.json'))['depts'] for li in dep['lis'] for v in li['tboxs']
              if v['tboxNo'] in precincts],key=lambda x:(x['station'],x['code'],x['scope'],x['neighbor']))
    hold=station=='0605'
    if hold:
        assert {x['name'] for x in entries if x['station']=='0604'}=={new}
        assert not any(x['station']=='0605' for x in entries)
    else:
        assert {x['name'] for x in entries if x['station']==station}==matched
        assert any(x['name']==new and '異動至本所' in x['scope'] for x in entries if x['station']==station)
    results.append(dict(countyCode=c,ballot=ballot,district=d,town=town,focusStation=station,officialWorkbookOldLabel=old,
        directoryLabel=new,taiwanVotesRows=r['taiwanVotesRows'],taiwanVotesOriginalLabels=r['taiwanVotesOriginalLabels'],
        directoryCodes=codes,cecBallotScopeRows=entries,originalStations=selected,matchedVotes=tv_votes,
        validVotes=sum(tv_votes.values()),additionalVotes=0,cast= sum(x['statistics']['ballots_cast'] for x in selected),
        status='votes_match_geographic_assignment_still_conflicting' if hold else 'scoped_variant_and_report_reconciled',
        legalBoundaryVerified=False))
assert [r['validVotes'] for r in results]==[1,4,7,20,4] and not any(r['additionalVotes'] for r in results)
out=''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in results)
p=here/'scoped-variants.ndjson'
if '--generate' in sys.argv:p.write_text(out)
else: assert p.read_text()==out
print('5 ballot vectors reproduce (36 existing valid votes); 4 scoped variants closed (16 votes); 1 geographic conflict kept (20 votes)')
