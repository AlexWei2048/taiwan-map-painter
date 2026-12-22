from pathlib import Path
import tarfile,gzip,io,hashlib,json
src=Path(__file__).parent;root=Path('/tmp/isl2008/main');target=root/'sources/history-expansion/research/2008-national-originals';target.mkdir(parents=True,exist_ok=True)
groups={}
for t in ['president','regional','party','plains','mountain']:
 groups[t+'-official-direct']=sorted(src.glob(t+'-*-tickets-L.json'))+sorted(src.glob(t+'-*-profiles-L.json'))+sorted(src.glob(t+'-*-profiles-D.json'))
 groups[t+'-archive-csv']=sorted(src.glob(t+'-el*.csv'))
 groups[t+'-taiwanvotes']=sorted(src.glob(t+'-tv-*.csv'))
groups['cec-and-nccu-printed']=[src/'cec-2008-president-station-original.bin']+sorted(src.glob('nccu-*.pdf'))
groups['official-registry']=[src/'ELC_P0.json',src/'ELC_L0.json']
index={}
for k,files in groups.items():
 buffer=io.BytesIO()
 with gzip.GzipFile(fileobj=buffer,mode='wb',mtime=0) as gz:
  with tarfile.open(fileobj=gz,mode='w|') as tar:
   for f in files:
    b=f.read_bytes();i=tarfile.TarInfo(f.name);i.size=len(b);tar.addfile(i,io.BytesIO(b))
 b=buffer.getvalue();parts=[]
 for i in range(0,len(b),850000):
  f=target/(k+'.tar.gz'+(f'.part{i//850000:02}' if len(b)>850000 else ''));v=b[i:i+850000];f.write_bytes(v);parts.append({'file':str(f.relative_to(root)),'bytes':len(v),'sha256':hashlib.sha256(v).hexdigest()})
 index[k]={'archiveSHA256':hashlib.sha256(b).hexdigest(),'parts':parts,'members':[{'file':f.name,'bytes':f.stat().st_size,'sha256':hashlib.sha256(f.read_bytes()).hexdigest()} for f in files]}
(target/'archive-index.json').write_text(json.dumps(index,ensure_ascii=False,indent=2)+'\n')
print('groups',len(index),'raw files',sum(len(x['members']) for x in index.values()),'archive parts',sum(len(x['parts']) for x in index.values()),'bytes',sum(p['bytes'] for x in index.values() for p in x['parts']))
