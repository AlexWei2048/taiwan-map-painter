"""Aggregate only the published sanitized neighborhood headers; do not download raw address tables."""
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen
import json,sys
cached=Path(sys.argv[1]) if len(sys.argv)>1 else None
checks=dict(s.split('\t') for s in Path('related-checksums.tsv').read_text().splitlines())
rows=json.loads(Path('crosswalk.json').read_text())
for n,url in [s.split('\t') for s in Path('related-sources.tsv').read_text().splitlines()]:
 if cached: data=(cached/f'scope-{n}.json').read_bytes()
 else:
  with urlopen(url,timeout=30) as r: data=r.read()
 assert sha256(data).hexdigest()==checks[n], n
 rows+=json.loads(data)
old=defaultdict(set)
for r in rows:
 a=r['oldVillage'],r['oldNeighborhood']; b=r['newVillage'],r['newNeighborhood']
 assert b not in old[a] and r['oldTown']==r['newTown']=='左營區'
 assert not r['canTransferHistoricalVotes']
 old[a].add(b)
assert len(rows)==82 and len(old)==78 and len(set.union(*old.values()))==79
not_seen=sorted(set(range(1,81))-{n for v,n in old if v=='福山里'})
print('82 relations / 78 old units / 79 new units; not observed from old Fushan 1–80:',not_seen)
for a,b in sorted(old.items()):
 if len(b)>1: print(a,sorted(b))
