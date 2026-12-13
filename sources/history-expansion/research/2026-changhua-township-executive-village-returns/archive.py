"""Archive the new township originals. Shared scope inputs are pinned to research PR #779."""
import gzip,tarfile,io
from pathlib import Path
raw=Path('raw');out=Path('out')
files=sorted(raw.glob('TD_*.html'))+sorted(raw.glob('SD_*.html'))
assert len(files)==1140,len(files)
batches=[files[i:i+125] for i in range(0,len(files),125)]
batches[-1].append(raw/'tv-town.csv')
for i,group in enumerate(batches,1):
 with (out/f'raw-{i:02d}.tar.gz').open('wb') as target:
  with gzip.GzipFile(fileobj=target,filename='',mode='wb',mtime=0) as gz:
   with tarfile.open(fileobj=gz,mode='w') as tar:
    for p in group:
     data=p.read_bytes();ti=tarfile.TarInfo(str(p));ti.mode=0o644;ti.size=len(data)
     tar.addfile(ti,io.BytesIO(data))
