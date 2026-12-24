import pathlib, json, gzip, hashlib
root=pathlib.Path('.');out=root/'candidate';pp=out/'reports/research-handoffs/20261224-2005-four-offices-roster-maps/proof.json';proof=json.load(open(pp))
sources={
'mayor':('reports/research-handoffs/20261222-2005-county-mayor/scope-index.json.gz',6),
'council':('reports/research-handoffs/20261222-2005-county-council/scope-index.json.gz',6),
'national-assembly':('reports/research-handoffs/20261222-2005-national-assembly/scope-index.json.gz',4),
'township':('reports/research-handoffs/20261222-2002-2005-township/scope-index.json.gz',5)}
data={o:json.load(gzip.open(p)) for o,(p,i) in sources.items()}
sha=lambda p:hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()
for path,x in proof['files'].items():
 d=json.load(open(out/path));o=d['office'];c=d['countyCode'];idx=sources[o][1];rows=data[o][c] if o in ('mayor','national-assembly') else (data[o]['2005'][c]['units'] if o=='township' else data[o][c]['units'])
 for uid,a in x['additions'].items():
  q=rows[uid];assert q[idx] is None and q[0]==a['nameOfficial'] and q[1]==a['townCode'];q[idx]=a['mapId']
proof['scopeIndexUpdates']={}
for o,(p,i) in sources.items():
 f=out/p;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(gzip.compress((json.dumps(data[o],ensure_ascii=False,separators=(',',':'))+'\n').encode(),mtime=0));proof['scopeIndexUpdates'][o]={'path':p,'beforeSha256':sha(p),'afterSha256':sha(f),'mapSlotIndex':i,'newMapCount':proof['summary'][o]['maps']}
pp.write_text(json.dumps(proof,ensure_ascii=False,separators=(',',':'))+'\n')
print(proof['scopeIndexUpdates'])
