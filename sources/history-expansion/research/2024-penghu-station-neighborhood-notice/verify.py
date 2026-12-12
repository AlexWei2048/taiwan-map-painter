"""python verify.py chronicle.pdf pr682_csv_dir output_csv"""
import csv, re, sys, subprocess, hashlib
from collections import Counter, defaultdict
from pathlib import Path
pdf, csvdir, out=sys.argv[1:]
assert hashlib.sha256(Path(pdf).read_bytes()).hexdigest()=='3d8262937b287cd47b266842ae8c9cba2be491824df7f7139bedaad0f5021f4f'
def pages(a,b):
    return subprocess.check_output(['pdftotext','-layout','-f',str(a),'-l',str(b),pdf,'-'],text=True).split('\f')
assert '1123150160' in pages(43,43)[0]
def expand(s):
    out=[]
    for token in re.split('[、及]',s):
        pair=[int(x) for x in token.replace('鄰','').split('-')]
        assert len(pair) in (1,2) and 1<=pair[0]<=pair[-1]
        out.extend(range(pair[0],pair[-1]+1))
    assert len(out)==len(set(out))
    return out
rows={}; seen=defaultdict(dict)
for page,txt in enumerate(pages(44,47),44):
    lines=txt.splitlines()
    for i,line in enumerate(lines):
        m=re.match(r'^\s*(\S+[市鄉])\s+(\d+)\s+(\S+[村里])\s+(.*)',line)
        if not m: continue
        town,num,vill,rest=m.groups()
        s=num.zfill(4)
        if s in {'0010','0012','0035'}:
            neigh=lines[i-1].strip()+lines[i+1].strip()
            venue=rest
        else:
            neigh,*parts=rest.split(maxsplit=1)
            venue=parts[0] if parts else ""
            assert venue or s in {"0022","0023"},(s,rest)
        if s in {'0022','0023'}:
            assert lines[i-1].strip()=='西衛社區暨農漁民活動中心'
            venue=lines[i-1].strip()+lines[i+1].strip()
        change=venue.endswith('變更')
        if change: venue=venue.removesuffix('變更').strip()
        vals=expand(neigh)
        for j in vals:
            assert j not in seen[town,vill],(town,vill,j,s)
            seen[town,vill][j]=s
        assert s not in rows
        rows[s]=dict(election_date='2024-01-13',county_code='10016',station=s,historical_town=town,
            nominal_village_original=vill,neighborhoods_original=neigh,neighborhoods_expanded=';'.join(map(str,vals)),
            venue_original=venue,notice_remark='變更' if change else '',
            notice_doc_id='澎選一字第1123150160號',notice_pdf_page=page,scope_kind='nominal_published_precinct_not_ballot_specific')
assert sorted(rows)==[f'{i:04}' for i in range(1,121)]
assert len(seen)==96
gaps={k:sorted(set(range(1,max(v)+1))-v.keys()) for k,v in seen.items() if set(range(1,max(v)+1))-v.keys()}
assert not gaps,gaps
print('nominal precincts by town',Counter(r['historical_town'] for r in rows.values()))
combined={}; exceptions=[]
for ballot in ('president','regional','party','plains','mountain'):
    fp=Path(csvdir)/(ballot+'.csv')
    if not fp.exists(): fp=Path(csvdir)/(ballot+'-precincts.csv')
    with fp.open(encoding='utf-8') as f:
        prior=list(csv.DictReader(f))
    assert len(prior)==120 and {r['station'] for r in prior}==set(rows)
    k=0
    for r in prior:
        a=rows[r['station']]
        assert a['historical_town']==r['historical_town']
        if r['scope_type']=='combined_do_not_split':
            assert ballot in ('plains','mountain')
            if a['nominal_village_original'] not in r['reported_scope'].split('、'):
                exceptions.append((ballot,r,a))
            k+=1
        else:
            if a['nominal_village_original']!=r['reported_scope']:
                assert ballot in ('plains','mountain'),(ballot,r,a)
                exceptions.append((ballot,r,a))
    combined[ballot]=k
assert combined=={'president':0,'regional':0,'party':0,'plains':8,'mountain':8}
with open(out,'w',encoding='utf-8',newline='') as f:
    w=csv.DictWriter(f,fieldnames=list(rows['0001']),lineterminator='\n'); w.writeheader();w.writerows(rows[k] for k in sorted(rows))
print('PASS',len(rows),'announced precincts',len(seen),'villages',sum(map(len,seen.values())),'explicit neighborhood labels',combined)

with open(Path(out).with_name('scope-differences.csv'),'w',encoding='utf-8',newline='') as f:
    fields=['election_date','county_code','ballot','station','historical_town','nominal_village_original','ballot_reported_scope','notice_pdf_page','ballot_pdf_pages','adjudication']
    w=csv.DictWriter(f,fieldnames=fields,lineterminator='\n'); w.writeheader()
    for b,r,a in exceptions:
        w.writerow({**{x:r[x] for x in fields[:5]},'nominal_village_original':a['nominal_village_original'],
            'ballot_reported_scope':r['reported_scope'],'notice_pdf_page':a['notice_pdf_page'],
            'ballot_pdf_pages':r['pdf_physical_pages'],'adjudication':'keep_both_scopes_no_neighborhood_transfer'})
assert {(b,r['station'],a['nominal_village_original'],r['reported_scope']) for b,r,a in exceptions}=={
    ('plains','0105','東安村','水垵村'),('mountain','0105','東安村','水垵村')}
assert re.search(r'七美鄉\s+6\s+114-120', pages(113,113)[0])
assert rows['0114']['historical_town']=='望安鄉' and rows['0115']['historical_town']=='七美鄉'
print('Differences',[(b,r['station'],a['nominal_village_original'],r['reported_scope'],r['ballots_cast']) for b,r,a in exceptions])
