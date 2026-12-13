from lxml import html
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
import subprocess,json
base='https://vote.cec.gov.tw/2026-local/zh-TW/'
def path(k,t,s='0000'):return f'{k}/1000700{t}000{s}.html'
def fetch(p):
 out=Path('raw')/p.replace('/','_')
 if out.exists():return out
 r=subprocess.run(['curl','-fsSL','--max-time','20','--retry','2',base+p,'-o',str(out)+'.tmp'],capture_output=True)
 if r.returncode:raise ValueError(p,r.stderr)
 Path(str(out)+'.tmp').rename(out)
 return out
ts=[x['deptCode'] for x in json.load(open('raw/scope/10007_deptLi.json'))['depts']]
with ThreadPoolExecutor(16) as ex:
 fs=list(ex.map(fetch,[path('SD',t) for t in ts]+[path('TD',t) for t in ts]))
 ps=[]
 for t,f in zip(ts,fs):
  rows=html.fromstring(f.read_text(encoding='utf-8-sig')).xpath('//tbody/tr/td[1]/text()')
  sn=[s.strip() for s in rows if s.strip().isdigit()]
  assert sn,(t,rows)
  ps.extend(path('TD',t,s.zfill(4)) for s in sn)
 print('expected precincts',len(ps),flush=True)
 for x in ex.map(fetch,ps):pass
