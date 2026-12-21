import collections,concurrent.futures,hashlib,json,pathlib,subprocess
idx=json.load(open('/tmp/ntpc-10709-index.json'));d=json.load(open('../65000.proposed.json'))
rows={f['townCode']+'-'+f['sourceCode'][-3:]:f for f in d['units']}
assert len(rows)==len(idx)==1032 and rows.keys()==idx.keys()
by=collections.defaultdict(list); mis=[]
for k in sorted(rows):
 u=rows[k];v=idx[k]
 by[u['townCode']].append(k)
 if u['nameOfficial']!=v['data']['VILLAGE']: mis.append(k)
keys=sorted(set(mis+[vs[0] for vs in by.values()]))
base='https://raw.githubusercontent.com/ronnywang/segis-village/b16f8539f984b7bfe6447f9793e062fad5af2504/output_geojsons/'
def fetch(k):
 v=idx[k]; n=v['geoid']; p=pathlib.Path(f'{n}.json')
 if not p.exists():subprocess.run(['curl','-fsSL','--retry','1','--max-time','20',f'{base}{n}.json','-o',str(p)],check=True)
 raw=p.read_bytes(); g=json.loads(raw)
 return {'type':'Feature','properties':dict(id=k,geoid=n,epoch=v['time'],archiveName=v['data']['VILLAGE'],officialPrintedName=rows[k]['nameOfficial'],sha256=hashlib.sha256(raw).hexdigest()),'geometry':g}
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool: ff=list(pool.map(fetch,keys))
pathlib.Path('sample-internal.geojson').write_text(json.dumps({'type':'FeatureCollection','features':ff}))
pathlib.Path('sample-index.json').write_text(json.dumps({'sampleCount':len(ff),'matchedIndexCount':len(rows),'dimension':'29 town strata plus all archival name differences','remaining':'Not full topology or license clearance','features':[f['properties'] for f in ff]},ensure_ascii=False,indent=2)+'\n')
print(len(keys),len(mis),len(by))
