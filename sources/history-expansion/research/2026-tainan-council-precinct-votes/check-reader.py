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
rows=list(scope['web_rows'](0,0,'67000','council'))
assert len(rows)==len({r[0][0] for r in rows})==1563
assert len({r[4]['unit_id'] for r in rows})==650
assert sum(len(r[5]) for r in rows)==12557
stats=data['station-voting-statistics.csv']
assert len(stats)==4689 and len(data['station-candidate-votes.csv'])==18809
assert all(not r['unit_id'] for r in stats if r['ballot']!='regional')
x,=[r for r in stats if r['ballot']=='mountain' and r['station']=='0423']
assert x['valid_votes']=='3' and set(json.loads(x['scope_members_json']))=={'中興里','興農里'}
assert x['scope_status']=='unresolved_ballot_scope'
print('main regional reader verified: 1,563 stations, 650 existing villages, 12,557 votes cells')
