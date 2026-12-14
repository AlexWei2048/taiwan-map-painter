"""Verify candidate regional rows through pinned production reader; do not write data."""
import ast,csv,hashlib,io,sys,tarfile,json
from pathlib import Path
from collections import defaultdict
p,b=map(Path,sys.argv[1:])
src=p.read_bytes()
assert hashlib.sha256(src).hexdigest()=='4c81f637d648ab5ce6e149c499c05cfb23b52dda54a343b2feab0accf6e249c4'
with tarfile.open(b) as ar:
    data={n:list(csv.DictReader(io.TextIOWrapper(ar.extractfile(n)))) for n in ar.getnames()}
f=next(x for x in ast.parse(src).body if isinstance(x,ast.FunctionDef) and x.name=='web_rows')
scope={'records':lambda a,n:data[n.removesuffix('.gz')],'defaultdict':defaultdict,'DATE':'2026-11-28'}
exec(compile(ast.Module(body=[f],type_ignores=[]),str(p),'exec'),scope)
rows=list(scope['web_rows'](0,0,'66000','council'))
assert len(rows)==len({r[0][0] for r in rows})==1820
assert len({r[4]['unit_id'] for r in rows})==571
assert sum(len(r[5]) for r in rows)==13058
stats=data['station-voting-statistics.csv']
assert len(stats)==5780 and len(data['station-candidate-votes.csv'])==23758
assert all(not r['unit_id'] for r in stats if r['ballot']!='regional')
D4='council:66000:04'
assert all(r['district_id']!=D4 for n in ('station-voting-statistics.csv','station-candidate-votes.csv') for r in data[n])
d4=data['held-d4-opening-only/station-voting-statistics.csv']
cells=data['held-d4-opening-only/station-candidate-votes.csv']
assert len(d4)==160 and len(cells)==1440
assert {r['district_id'] for r in d4+cells}=={D4}
assert [sum(int(r[k]) for r in d4) for k in ('valid_votes','invalid_votes','ballots_cast')]==[116834,1790,118624]
print('main regional reader: 1,820 stations, 571 village IDs, 13,058 cells; district 4 opening-only: 160 stations and 1,440 cells held separately')
