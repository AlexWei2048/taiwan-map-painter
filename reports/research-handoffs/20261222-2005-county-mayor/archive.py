import tarfile,io,gzip,hashlib,json,glob
from pathlib import Path
root=Path('/tmp/islnext/main');base=root/'sources/history-expansion/research/2005-county-mayor-originals';base.mkdir(parents=True,exist_ok=True)
groups={'official-direct':sorted(glob.glob('*-profiles-L.json')+glob.glob('*-profiles-D.json')+glob.glob('*-tickets-L.json'))+['city-profiles.json','city-tickets.json','ELC_C2.json'],'original-electronic':sorted(glob.glob('el*.csv')),'taiwanvotes':sorted(glob.glob('*-tv.csv')),'nccu':['F200500E.PDF','F2005005.PDF']}
assert [len(x) for x in groups.values()]==[72,5,23,2]
out={}
for k,fs in groups.items():
 buf=io.BytesIO()
 with tarfile.open(fileobj=buf,mode='w') as z:
  for f in fs:
   b=Path(f).read_bytes();t=tarfile.TarInfo(f);t.size=len(b);t.mtime=0;z.addfile(t,io.BytesIO(b))
 b=gzip.compress(buf.getvalue(),mtime=0);ps=[]
 for i in range(0,len(b),2000000):
  q=b[i:i+2000000];p=base/(k+'.tar.gz'+(f'.part{i//2000000:02d}' if len(b)>2000000 else ''));p.write_bytes(q);ps.append(dict(file=str(p.relative_to(root)),bytes=len(q),sha256=hashlib.sha256(q).hexdigest()))
 out[k]={'archiveSHA256':hashlib.sha256(b).hexdigest(),'parts':ps,'members':[dict(file=f,bytes=Path(f).stat().st_size,sha256=hashlib.sha256(Path(f).read_bytes()).hexdigest()) for f in fs]}
(base/'archive-index.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('archive',sum(len(x['members']) for x in out.values()),sum(len(x['parts']) for x in out.values()))
