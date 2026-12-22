import tarfile,io,gzip,hashlib,json,glob
from pathlib import Path
root=Path('/tmp/islnext/main');base=root/'sources/history-expansion/research/2004-regional-originals';base.mkdir(parents=True,exist_ok=True)
groups={
 'official-direct':sorted(glob.glob('regional-*-profiles-*.json')+glob.glob('regional-*-tickets-*.json')),
 'original-electronic':sorted(glob.glob('regional-el*.csv')),
 'taiwanvotes':sorted(glob.glob('regional-tv-*.csv')),
 'historical-ris-rosters':sorted(glob.glob('ris-*.zip'))+['ris-history.html'],
 'printed-evidence':['B2004003.PDF','B2004004.PDF','B2004005.PDF','B2004006.PDF','2004-candidate-roster.pdf','2004-taipei-county-d2-bulletin.pdf','liu-name.png','2004-leg-official-record.zip'],
 'registry':['ELC_L0.json']}
assert len(groups['official-direct'])==75 and len(groups['original-electronic'])==5 and len(groups['taiwanvotes'])==25 and len(groups['historical-ris-rosters'])==14
out={}
for k,files in groups.items():
 buf=io.BytesIO()
 with tarfile.open(fileobj=buf,mode='w') as z:
  for f in files:
   b=Path(f).read_bytes();t=tarfile.TarInfo(f);t.size=len(b);t.mtime=0;z.addfile(t,io.BytesIO(b))
 b=gzip.compress(buf.getvalue(),mtime=0);ps=[]
 for i in range(0,len(b),2000000):
  q=b[i:i+2000000];p=base/(k+'.tar.gz'+(f'.part{i//2000000:02d}' if len(b)>2000000 else ''));p.write_bytes(q);ps.append(dict(file=str(p.relative_to(root)),bytes=len(q),sha256=hashlib.sha256(q).hexdigest()))
 out[k]={'archiveSHA256':hashlib.sha256(b).hexdigest(),'parts':ps,'members':[dict(file=f,bytes=Path(f).stat().st_size,sha256=hashlib.sha256(Path(f).read_bytes()).hexdigest()) for f in files]}
(base/'archive-index.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('files',sum(len(x['members']) for x in out.values()),'parts',sum(len(x['parts']) for x in out.values()))
