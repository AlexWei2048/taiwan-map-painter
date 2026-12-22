import urllib.request as U, re, concurrent.futures as C,hashlib,json,zipfile,io
from pathlib import Path
s=Path('ris-history.html').read_text();jobs=[]
for year in ['93年1月','94年1月','94年4月','94年6月','94年9月','94年12月','95年3月','95年6月','95年12月','96年12月','97年3月','97年6月','97年12月']:
 i=s.index(year+'</div>'); z=s[i:s.index('</div>',i+len(year)+6)]
 a=re.findall(r'href="([^"]+)"[^>]*title="[^"]*BIG5[^"]*"',z);assert len(a)==1,(year,a)
 jobs.append((year,'https://www.ris.gov.tw'+a[0]))
def get(x):
 y,u=x
 try:
  b=U.urlopen(U.Request(u,headers={'User-Agent':'Mozilla/5.0','Referer':'https://www.ris.gov.tw/'}),timeout=25).read();z=zipfile.ZipFile(io.BytesIO(b));name='ris-'+y.replace('年','-').replace('月','')+'.zip';Path(name).write_bytes(b)
  return [y,u,name,hashlib.sha256(b).hexdigest(),len(b),z.namelist()]
 except Exception as e:return [y,u,str(e),0]
with C.ThreadPoolExecutor(max_workers=6) as ex:r=list(ex.map(get,jobs))
Path('ris-pins.json').write_text(json.dumps(r,ensure_ascii=False,indent=2));print(r,flush=True)
