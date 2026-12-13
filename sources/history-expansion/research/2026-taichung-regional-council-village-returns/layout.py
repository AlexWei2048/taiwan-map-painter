import json,gzip
from pathlib import Path
T=['大甲區 大安區 外埔區','清水區 沙鹿區 梧棲區','龍井區 大肚區 烏日區','后里區 豐原區','神岡區 大雅區 潭子區','西屯區','南屯區','北屯區','北區','中區 西區','東區 南區','太平區','大里區 霧峰區','東勢區 石岡區 新社區 和平區']
def j(f):
 b=Path(f).read_bytes()
 return json.loads(gzip.decompress(b) if f.endswith('.gz') else b)
townCode={r['town']:r['townCecId'] for r in j('raw/scope.json.gz')}
D={i:[townCode[n] for n in z.split()] for i,z in enumerate(T,1)}
if __name__=='__main__':
 for d,ts in D.items():
  for t in ['000']+ts:
   for k in ('T1','ST'):print(f'{k}/66000{d:02}{t}0000000.html')
