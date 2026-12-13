from pathlib import Path
import gzip,json
S=json.load(gzip.open('raw/scope.json.gz','rt'))
codes={r['town']:r['townCecId'] for r in S}
D={i:tuple(codes[x] for x in line.split('、')) for i,line in enumerate(Path('areas.txt').read_text().splitlines(),1)}
assert sorted(t for v in D.values() for t in v)==sorted(codes.values())
