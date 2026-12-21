#!/usr/bin/env python3
"""Stage four additional 2020 one-district counties. Must be rebased onto verified #1246 result."""
import hashlib,json,re,sys
from pathlib import Path
root=Path(sys.argv[1]);proposed=Path(sys.argv[2]);here=Path(__file__).resolve().parent
def read(p):return p.read_text()
base_key='20261222-miaoli-nantou-regional-candidate1'
new_key='20261222-four-single-districts-2020-v1'
mfile='assets/village-elections/manifest.json'
m=json.loads(read(root/mfile));d=next(v for v in m['datasets'] if v['id']=='2020-legislative-regional')
assert len(d['counties'])==7 and d['coverage']['includedCounties']==7 and d['unitCount']==1090 and d['candidateVoteCells']==5765
pins={'10014':'46c725a1faa8e565260ad90eeb0624c734913131bcc5f66f0066311904a9bae0','10017':'597d161906944b3a5c405cd15aafb1f4f213c39bc6d1d289abfb65e5e84811cf','10018':'14a96fe48001d18a9cf312f48975b598e011386ccb873a53b9509b920a992809','10020':'b3431f90ad149e55452b97e9a7d4329c0735524cdf48bd5b871de636741f23c0'}
pending={}
for code,digest in pins.items():
 f=proposed/(code+'.proposed.json');path='assets/village-elections/2020-legislative-regional/'+code+'.json'
 assert hashlib.sha256(f.read_bytes()).hexdigest()==digest and not (root/path).exists()
 s=json.loads(read(f));n=len(s['units'])
 d['counties'].append(dict(code=code,name=s['county'],file=path,units=n,villages=sum(u['unitType']=='village' for u in s['units']),towns=len({u['townCode'] for u in s['units']}),expectedVillageCount=None))
 d['unitCount']+=n;d['candidateVoteCells']+=sum(len(u['votes']) for u in s['units']);pending[path]=read(f)
assert len(d['counties'])==11 and d['unitCount']==1598 and d['candidateVoteCells']==8373
d['coverage']['includedCounties']=11
d['coverage']['scope']='澎湖县、金门县、连江县、宜兰县、花莲县、苗栗县、南投县、台东县、基隆市、新竹市、嘉义市；票表可查，地图为历史参考'
pending[mfile]=json.dumps(m,ensure_ascii=False,separators=(',',':'))+'\n'
def put(p,a,b,n=1):
 old=pending.get(p) if p in pending else read(root/p)
 assert old.count(a)==n,(p,a)
 pending[p]=old.replace(a,b)
put('history-village-core.js',"{'10005':264,'10008':237}","{'10005':264,'10008':237,'10014':132,'10017':157,'10018':114,'10020':84}")
put('scripts/village-reconciliation.cjs',"s.electionDate==='2020-01-11'&&s.office==='legislative'&&s.ballot==='regional'&&['10005','10008'].includes(s.countyCode)","s.electionDate==='2020-01-11'&&s.office==='legislative'&&s.ballot==='regional'&&['10005','10008','10014','10017','10018','10020'].includes(s.countyCode)")
put('tests/history-dated-village-map.test.cjs',"'2020-legislative-regional':501","'2020-legislative-regional':988")
put('tests/history-dated-village-map.test.cjs',"[gains,groups],[758,23]","[gains,groups],[1245,23]")
for f,n in [('history-loader.js',2),('history-villages.js',1),('tests/yunlin-village-assets-version.test.cjs',2)]:
 put(f,base_key,new_key,n)
for f in ['index.html','map-v60.html']:
 v=read(root/f)
 updated,c=re.subn(r'(?<=history-loader[.]js[?]v=)'+base_key,new_key,v)
 assert c>=1
 pending[f]=updated
for f in ['history-2020-four-single-district-villages.test.cjs','four-single-districts-2020-legislative-village-map-browser.mjs']:
 pending['tests/'+f]=read(here/f)
for f,v in pending.items():(root/f).write_text(v)
print('Candidate files only:',sorted(pending))
