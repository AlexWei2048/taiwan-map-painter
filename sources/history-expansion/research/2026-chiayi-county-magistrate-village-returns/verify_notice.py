import re,json
from collections import defaultdict
from pathlib import Path
import subprocess
scope=json.loads(Path('scope/0110010.json').read_text())
s2={s['tboxNo']:(l['liName'],s['neighbor']) for d in scope['depts'] for l in d['lis'] for s in l['tboxs']}
from hashlib import sha256
evidence=json.loads(Path('sources.json').read_text())['scopeNotice']
assert sha256(Path('scope/notice.pdf').read_bytes()).hexdigest()==evidence['sha256']
pages=subprocess.check_output(['pdftotext','-layout','scope/notice.pdf','-']).decode().split('\f')
found={}; mis={}
for i,page in enumerate(pages,1):
 for k,line in enumerate(page.splitlines()):
  t=re.search(r'(\d{4})投開票所',line)
  if not t:continue
  s=t[1]
  assert s not in found,s
  lines=page.splitlines()[max(0,k-1):k+2]
  v,n=s2[s]
  matches=[]
  for raw in lines:
   raw=re.sub(r'(\S[村里]) (?=[0-9,])',r'\1  ',raw)
   cols=re.split(r'\s{2,}',raw.strip())
   for c,word in enumerate(cols[:-1]):
    if word==v and re.fullmatch(r'[\d,\- ]+|全[村里]',cols[c+1]):
     matches.append(cols[c+1])
  if not matches and k>=2 and v in lines[0]:
   def nums(raw):
    return [w for w in re.split(r'\s+',raw.strip().split('投開票所')[-1]) if re.fullmatch(r'[0-9,\-]+',w)]
   start,end=nums(page.splitlines()[k-2]),nums(line)
   if start and end:matches=[start[-1]+end[-1]]
  found[s]={'page':i,'village':v,'onlineNeighborRaw':n,'noticeMatchingScopeColumns':matches}
  if not (n in matches or (n==v and set(matches)&{'全村','全里'})):
   mis[s]=(v,n,matches,lines)
assert set(found)==set(s2) and len(found)==540
assert not mis,mis
out=Path('notice-page-index.json')
out.write_text(json.dumps(found,ensure_ascii=False,sort_keys=True,separators=(',',':'))+'\n')
print('PASS: 540 distinct county notice scope columns and election-day precinct scopes; wrapped neighbor spans preserved.')
