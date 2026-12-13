"""Record nonexclusive pre-election scope hints for only the stations without a final dedicated mapping."""
import re,json,subprocess,sys,gzip
from pathlib import Path
from hashlib import sha256
p=Path(sys.argv[1]);fingerprint=sha256(p.read_bytes()).hexdigest()
assert fingerprint=='49201ddeabda48be810ceab628fa94587f6f9e8eaff427cf9fd48c41ff5653e4'
pages=subprocess.check_output(['pdftotext','-layout',str(p),'-']).decode().split('\f')
st=json.loads(gzip.decompress(Path('unresolved-scope.json.gz').read_bytes()))
h={}
for page,txt in enumerate(pages,1):
 rows=txt.splitlines();pos=[(i,m[1]) for i,r in enumerate(rows) if (m:=re.search(r'第(\d{4})投開票所',r))]
 for z,(i,s) in enumerate(pos):
  if s not in {r['station'] for r in st}:continue
  end=pos[z+1][0] if z+1<len(pos) else len(rows)
  extra=[]
  for ln in rows[i:end]:
   for k,name in re.findall(r'(平地/山地原住民|平地原住民|山地原住民)\s+(\S+)',ln):
    if name not in ('所屬村里','身分別'):extra.append({'printedElectorType':k,'printedScope':name})
  h[s]={'physicalPage':page,'nonexclusivePrintedIndigenousHints':extra}
assert len(h)==15
data=[{'contestId':r['contestId'],'station':r['station'],'validVotes':r['statistics']['valid_votes'],'registeredVoters':r['statistics']['registered_voters'],**h[r['station']]} for r in st]
print(json.dumps({'url':'https://web.cec.gov.tw/api/file/4306a6df-bc62-440e-be04-71c39f51aad6.pdf','sha256':fingerprint,'policy':'Original set-up notice text, not exclusive allocation from final counting. Do not transfer to a village or infer shares.','rows':data},ensure_ascii=False,indent=2))
