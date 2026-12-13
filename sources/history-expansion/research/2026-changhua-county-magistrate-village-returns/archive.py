"""Archive exact input files in reproducible, separately extractable batches."""
import gzip,tarfile,io
from pathlib import Path
raw=Path('raw')
out=Path('out')
files=sorted(raw.glob('TC_*.html'))+sorted(raw.glob('SC_*.html'))
assert len(files)==1141,len(files)
batches=[files[i:i+110] for i in range(0,len(files),110)]
batches.append([raw/'notice.ods',raw/'tv.csv',raw/'scope/10007_deptLi.json'])
for i,group in enumerate(batches,1):
 with (out/f'raw-{i:02d}.tar.gz').open('wb') as target:
  with gzip.GzipFile(fileobj=target,filename='',mode='wb',mtime=0) as gz:
   with tarfile.open(fileobj=gz,mode='w') as tar:
    for p in group:
     data=p.read_bytes()
     ti=tarfile.TarInfo(str(p))
     ti.mode=0o644
     ti.size=len(data)
     tar.addfile(ti,io.BytesIO(data))
