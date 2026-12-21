#!/usr/bin/env python3
"""Apply the tested next candidate to an isolated checkout; never publishes."""
import json,sys,hashlib,re
from pathlib import Path
root=Path(sys.argv[1]);src=Path(sys.argv[2]);folder=Path(__file__).resolve().parent
versions='20261222-miaoli-nantou-regional-candidate1'
def read(p):return p.read_text()
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
mfile=root/'assets/village-elections/manifest.json'
m=json.loads(read(mfile))
d=next(v for v in m['datasets'] if v['id']=='2020-legislative-regional')
assert d['unitCount']==551 and d['candidateVoteCells']==3157 and len(d['counties'])==5, '2020 base drift; restage'
pending={}
pins={'10005':'c8618a676e6fd99b8bcf8ca38ebc03fffc14c3083c86a5da31f667f52bfe577c','10008':'4b8439e21df0b456dbef6dfbe98ec7d0fb1e8b35d663db7eac9e562e97e8b353'}
for code,fp in pins.items():
 p=src/(code+'.proposed.json');file='assets/village-elections/2020-legislative-regional/'+code+'.json'
 assert digest(p)==fp and not (root/file).exists()
 s=json.loads(read(p));n=len(s['units'])
 d['counties'].append(dict(code=code,name=s['county'],file=file,units=n,villages=n-1,towns=len({x['townCode'] for x in s['units']}),expectedVillageCount=None))
 d['unitCount']+=n;d['candidateVoteCells']+=sum(len(x['votes']) for x in s['units']);pending[file]=read(p)
assert d['unitCount']==1090 and d['candidateVoteCells']==5765
vf='history-village-core.js';j=read(root/vf);f=read(folder/'map-functions.js.txt')
for a,b in [
 ('function shardGeometrySelection(registry,s){',f+'function shardGeometrySelection(registry,s){\n if(s?.historicalReferenceScope)return central2020Plan(registry,s);'),
 ('function shardReferenceMatches(s,features){','function shardReferenceMatches(s,features){\n if(s?.historicalReferenceScope)return central2020Matches(s,features);'),
 ('function shardCombinedReferences(s,features){','function shardCombinedReferences(s,features){if(s?.historicalReferenceScope)return new Map();')]:
 assert j.count(a)==1 and 'function central2020Plan' not in read(root/vf), 'core drift; inspect changes'
 j=j.replace(a,b)
pending[vf]=j
for p in ['history-villages.js','history-loader.js','tests/yunlin-village-assets-version.test.cjs']:
 v=read(root/p);needle='20261222-last-four-2018-mayor-v1'
 assert v.count(needle)==1,(p,'expected 2018 batch must be verified first')
 pending[p]=v.replace(needle,versions)
p='history-loader.js';pending[p]=pending[p].replace("'history-village-core.js':'20261222-taitung-pair-reference1'","'history-village-core.js':'"+versions+"'")
p='tests/yunlin-village-assets-version.test.cjs';pending[p]=pending[p].replace("'20261222-taitung-pair-reference1'","'"+versions+"'")
for p in ['index.html','map-v60.html']:
 v=read(root/p)
 new,count=re.subn(r'(?<=history-loader[.]js[?]v=)20\d{6}-[a-z0-9-]+',versions,v)
 assert count>=1,p
 pending[p]=new
p='tests/central-2020-legislative-village-map-browser.mjs';pending[p]=read(folder/Path(p).name)
pending[str(mfile.relative_to(root))]=json.dumps(m,ensure_ascii=False,separators=(',',':'))+'\n'
for p,v in pending.items():(root/p).write_text(v)
print('Candidate only:',sorted(pending))
