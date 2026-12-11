import csv,json,sys
from pathlib import Path
from collections import defaultdict
root=Path(__file__).resolve().parent
e=json.loads((root/'evidence.json').read_text())
data=list(csv.reader((root/'station-comparison.csv').open()))
assert [int(r[0]) for r in data[1:]]==list(range(1,108))
counts=defaultdict(int); sums=defaultdict(lambda:[0,0,0]); scan={}
for s,t,v,*a in data[1:]:
    a=list(map(int,a)); assert len(a)==3 and min(a)>=0
    scan[int(s)]=a; counts[t]+=1
    for i,x in enumerate(a): sums[t][i]+=x
assert list(counts.values())==[43,22,15,12,9,6]
diff=[(t,i+1,a-e['town_printed'][t][i]) for t,vals in sums.items() for i,a in enumerate(vals) if a!=e['town_printed'][t][i]]
assert diff==[('馬公市',1,27),('湖西鄉',2,1)]
assert [sum(s[i] for s in e['town_printed'].values()) for i in range(3)]==e['county_printed']
assert sum(e['county_printed'])==44393 and e['registered_printed']==64492
assert scan[22]==[285,304,70] and scan[66][2]==21
if len(sys.argv)==3:
    prior={}
    for f in sys.argv[1:]:
        prior.update({r['station']:r['votes'] for r in json.loads(Path(f).read_text())['stations']})
    assert set(prior)==set(scan)
    prior[66][2]=21 # #615 的重读勘误
    assert [(s,i+1,prior[s][i],scan[s][i]) for s in scan for i in range(3) if scan[s][i]!=prior[s][i]]==[(22,1,258,285)]
print('OK: 107 stations / 321 cells; station 22 (+27), unresolved Huxi subtotal (+1)')
