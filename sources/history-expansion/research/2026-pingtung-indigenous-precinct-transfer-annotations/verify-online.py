import csv, hashlib, io, json, re, sys, zipfile
from pathlib import Path
from urllib.request import urlopen
from xml.etree import ElementTree
from collections import Counter, defaultdict

root=Path(__file__).resolve().parent
manifest=json.loads((root/'online-sources.json').read_text())
indir=Path(sys.argv[1]) if len(sys.argv)>1 else root/'inputs'
def get(f):
    a=manifest[f]
    p=indir/f
    if not p.exists():
        with urlopen(a['url'],timeout=40) as r: raw=r.read()
    else: raw=p.read_bytes()
    assert hashlib.sha256(raw).hexdigest()==a['sha256'],f
    return raw

# Only the station key and administrative note are read from the editable duplicate.
with zipfile.ZipFile(io.BytesIO(get('roster.odt'))) as z:
    odt=ElementTree.fromstring(z.read('content.xml'))
paper={}
for row in odt.iter():
    if not row.tag.endswith('}table-row') or len(row)!=9:continue
    m=re.search(r'第\s*(\d{4})\s*投開票所',''.join(row[0].itertext()))
    if m:
        st=m[1]
        note=re.sub(r'\s+','',''.join(row[8].itertext())).replace('（','(').replace('）',')')
        if note:paper[st]=note
def online(file):
    r=defaultdict(set)
    for dept in json.loads(get(file))['depts']:
        for li in dept['lis']:
            for st in li['tboxs']:
                if st.get('tboxNo'):
                    x=re.sub(r'<[^>]*>','',st.get('ScopeLiName') or '').strip()
                    r[st['tboxNo']].add((li['liName'],x,li.get('liCode',''),dept.get('deptCode','')))
    return {s:sorted(vals) for s,vals in r.items()}
sets={'mountain':online('02.json'),'plains':online('03.json')}
rows=list(csv.DictReader(io.StringIO(get('moves.tsv').decode()),delimiter='\t'))
out=[]
for x in rows:
    f,t,k,v=(x[j] for j in ('source_station','receiving_station','ballot_code_from_parentheses','village_from_note'))
    suffix=('平' if k=='plains' else '山')
    expected=f"{x['original_note_phrase']}({f}{suffix})"
    ODT_record=expected in paper.get(t,'')
    a,b=sets[k].get(f,[]),sets[k].get(t,[])
    match=[q for vn,q,_,_ in b if (vn==v or any(w.startswith(v) for w in re.split('[、，,/]',q))) and '不含' not in q]
    decision='explicit_move' if any('異動至本所' in q for q in match) else 'receiving_label_only' if match else 'receiving_label_absent'
    out.append(dict(source_station=f,receiving_station=t,ballot=k,village=v,odt_note_matches=ODT_record,paper_return_assessment=x['assessment'],online_receiving_assessment=decision,online_source_rows=json.dumps(a,ensure_ascii=False,separators=(',',':')),online_receiving_rows=json.dumps(b,ensure_ascii=False,separators=(',',':'))))
stream=io.StringIO(newline='')
t=csv.DictWriter(stream,fieldnames=list(out[0]),delimiter='\t',lineterminator='\n');t.writeheader();t.writerows(out)
if '--generate' in sys.argv:(root/'online-check.tsv').write_text(stream.getvalue())
else:assert (root/'online-check.tsv').read_text()==stream.getvalue()
print(len(out),Counter(o['online_receiving_assessment'] for o in out),Counter(o['odt_note_matches'] for o in out))
print('ODT mismatches:',[(o['receiving_station'],o['source_station'],o['village']) for o in out if not o['odt_note_matches']])
