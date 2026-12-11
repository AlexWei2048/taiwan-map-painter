"""Transcribe the official XLS after checking the published layout PDF and parent totals.
Usage: pdftotext -layout scope.pdf scope.txt; python verify.py elect.xls scope.pdf scope.txt
Requires xlrd (XLS read only). Output: compact JSON, UTF-8."""
from collections import defaultdict
from hashlib import sha256
from pathlib import Path
import json, re, sys
import xlrd

PARENTS = {"烏坵鄉":[569,569,561,2,3],"烈嶼鄉":[11657,11669,11556,30,26],"金城鎮":[37715,37766,37329,126,83],"金寧鄉":[30417,30447,29945,147,134],"金沙鎮":[18826,18841,18606,78,59],"金湖鎮":[27238,27258,26672,199,165]}
COUNTY = [126422, 126550, 124669, 582, 470]
FIELDS = ["president", "legislative_party", "legislative_regional", "legislative_plains", "legislative_mountain"]
xls, pdf, layout = map(Path,sys.argv[1:])
def digest(path):
    return sha256(path.read_bytes()).hexdigest()
assert digest(xls) == "df8a1e3ce2dcec6f840508468b9bf0dbf31a35a80c0b2c62f50654acb0408967"
assert digest(pdf) == "8f8c847485f58ee424d173d0aa1b488cb58aa1a8de431f342fdcb86d61dfe0fb"
s=xlrd.open_workbook(xls).sheet_by_name("Sheet1")
assert s.nrows==100 and s.ncols==26
rows={}
cur=None
pending=""
for line in layout.read_text().splitlines():
    m=re.match(r'^\s*(?:[金城鎮寧鄉烈嶼烏坵湖沙]+\s+)?(\d{1,2})\s{2,}',line)
    if m:
        cur=int(m[1])
        rows[cur]=line[m.end():].strip() + (" "+pending if pending else "")
        pending=""
    elif cur and re.match(r'^\s*(?:[金城鎮寧鄉烈嶼烏坵湖沙]\s+)?\d+[\d,\- ]*\s*$',line):
        token=re.sub(r'^\D+','',line.strip())
        if token.endswith('-'):
            pending=token
        else:
            rows[cur]+=token
assert sorted(rows)==list(range(1,96))
def norm(z):
    return re.sub(r'[\s鄰]','',z).replace('，',',')
town=defaultdict(lambda:[0]*5)
village=defaultdict(int)
precincts=[]
neighborhoods=defaultdict(set)
indigenous={17,31,52,60,62,80}
totals=[0]*24
for i in range(1,96):
    label,scope,*values=s.row_values(i+3)
    m=re.fullmatch(r'金門縣(.+?)第\s*(\d{4})投開票所',label)
    assert m and int(m[2]) == i
    name=m[1]
    raw=norm(scope)
    pdf_matches=re.findall(r'\s([^\s]+[村里])\s+([0-9,\-]+|全村|全里)',rows[i])
    assert pdf_matches and norm(''.join(pdf_matches[-1]))==raw,(i,scope,pdf_matches)
    v,extent=pdf_matches[-1]
    if extent not in {"全村","全里"}:
        ns=set()
        for span in extent.split(","):
            a,*b=map(int,span.split("-"))
            ns.update(range(a,(b[0] if b else a)+1))
        assert not neighborhoods[name,v].intersection(ns),(name,v,i)
        neighborhoods[name,v].update(ns)
    assert all(isinstance(x,(int,float)) and int(x)==x and x>=0 for x in values)
    w=list(map(int,values))
    assert all(w[j]==w[j+1]+w[j+2] for j in range(0,24,3))
    assert w[6:9]==[w[j]+w[j+3] for j in range(3)]
    assert w[21:24]==[w[j]+w[j+3]+w[j+6] for j in range(12,15)]
    assert bool(w[15] or w[18])==(i in indigenous), i
    totals=[a+b for a,b in zip(totals,w)]
    eligible=[w[j] for j in (6,9,12,15,18)]
    town[name]=[a+b for a,b in zip(town[name],eligible)]
    village[name,v]+=eligible[2]
    precincts.append([m[2],name,v,scope,eligible, i in indigenous])
assert totals==[int(x) for x in s.row_values(99)[2:]]
assert town==PARENTS
assert [sum(z[j] for z in town.values()) for j in range(5)]==COUNTY
assert len(village)==37 and sum(village.values())==COUNTY[2]
print(json.dumps({
    "pollingDate":"2024-01-13","nature":"regular","county":"金門縣",
    "fields":FIELDS,"precinctColumns":["number","town","ordinaryScopeVillage","officialVillageNeighborhoodText","registeredVotersByBallot","townwideIndigenousPrecinct"],
    "precincts":precincts,"townRegisteredByBallot":dict(town),"countyRegisteredByBallot":COUNTY,
    "regionalVillageRegisteredColumns":["town","village","registeredVoters"],
    "regionalVillageRegistered":[[t,v,n] for (t,v),n in sorted(village.items())]
},ensure_ascii=False,separators=(",",":")))
