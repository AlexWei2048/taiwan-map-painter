import json,gzip,re,hashlib,unicodedata as U
from collections import Counter,defaultdict
from pathlib import Path
import xlrd
H='8470e1739da64e77b00e308355d1f55ac88cfa09e67e8e2da9275e17bc70c350'
p=Path('kh-official-stations.xls'); b=p.read_bytes(); assert hashlib.sha256(b).hexdigest()==H
def j(x):return json.loads(gzip.decompress(Path(x+'.json.gz').read_bytes()))
import sys
parent=json.load(open(sys.argv[1]))
n=lambda x:int(str(x).strip().replace(',',''))
norm=lambda x:U.normalize('NFC',x).strip()
rows=j('original-village-units'); ss=j('station-ballot-statistics')
station_index={(s['contestId'],s['station']):s for s in ss}
k=('registered_voters','ballots_cast','valid_votes','invalid_votes')
out=[]; evidence=[]
for d in range(12,16):
 cid=f'council:64000:{d}'
 sh=xlrd.open_workbook(file_contents=b).sheet_by_name(f'第{d}選舉區')
 assert sh.cell_value(0,0)==f'115年高雄市議會議員選舉第{d}選舉區候選人在各投開票所得票數一覽表'
 assert sh.row_values(1)[:3]==['行政區別','村里別','投開票所別']
 first=next(i for i,x in enumerate(sh.row_values(1)) if '有效票數' in str(x))
 r={x['ballot_number']:x for x in parent['candidacies'] if x['contest_id']==cid}
 def ident(s):return re.sub(r'\s+','',norm(s))
 order=[]
 for hdr in sh.row_values(2)[3:first]:
  no,name,party=hdr.split('\n')
  cand=r[no]; assert ident(name)==ident(cand['candidate_name_official']),(name,cand['candidate_name_official'])
  order.append(cand['candidacy_id'])
 assert len(order)==len(r)
 index={};cur=None;last=None
 for i in range(5,sh.nrows):
  town,village,station,*v=sh.row_values(i)
  if not any([town,village,station,*v]):continue
  if town:
   cur=town;last=None
   assert not village and not station; continue
  if not station and not any(v) and village and last is not None:
   index[last]['raw'].append(village); index[last]['xlsxRows'].append(i+1); continue
  assert station and village and cur and station.isdecimal(),(i,town,village,station)
  sid=station.zfill(4); assert sid not in index
  votes=dict(zip(order,map(n,v[:len(order)])))
  vals=list(map(n,v[len(order):len(order)+7]))
  assert sum(votes.values())==vals[0] and vals[0]+vals[1]==vals[2]
  stats=dict(zip(k,[vals[6],vals[2],vals[0],vals[1]]))
  s=station_index[(cid,sid)]
  assert s['town']==cur and stats==s['statistics'],(cid,sid,cur,s['town'])
  index[sid]={'town':cur,'raw':[village],'xlsxRows':[i+1],'candidateVotes':votes,'statistics':stats}
  last=sid
 assert len(index)==sum(key[0]==cid for key in station_index)
 for cand in r.values():assert sum(x['candidateVotes'][cand['candidacy_id']] for x in index.values())==cand['votes']
 pool=[x for x in rows if x['contestId']==cid and x['fullyMappedStatistics'] is not None]
 conflicts=[]; group_ok=[]
 for u in pool:
  stations=u['mappedStationNumbers']; source=[index[x] for x in stations]
  assert all(x['town']==u['town'] for x in source)
  counts={z:sum(s['candidateVotes'][z] for s in source) for z in order}
  # Keep the same official ballot and exact geographic source scope. NFC is encoding only.
  raw=[v for s in source for v in s['raw']]
  labels={norm(part) for f in raw for part in re.split(r'[、，,/\n]+',f) if part.strip()}
  members={norm(y) for y in u['memberVillages']}
  if counts!=u['candidateVotes'] or labels!=members:
   conflicts.append(dict(town=u['town'],unit=u['rawVillageLabel'],stationIds=stations,workbookLabel=sorted(labels),expectedLabel=sorted(members),votesMatch=counts==u['candidateVotes'],valid=u['sourceValidVotes']))
   continue
  group_ok.append(u)
  evidence.append(dict(contestId=cid,town=u['town'],members=u['memberVillages'],stations={x:index[x]['xlsxRows'] for x in stations},candidateVotes=counts,statistics=u['fullyMappedStatistics'],candidateSource=u['candidateSource']))
 out.append(dict(contestId=cid,officialStations=len(index),verifiedGroups=len(group_ok),verifiedCombined=sum(x['unit']=='combined_villages' for x in group_ok),candidateCells=sum(len(x['candidateVotes']) for x in group_ok),statisticsFields=4*len(group_ok),acceptedVotes=sum(x['sourceValidVotes'] for x in group_ok),officialValid=sum(x['statistics']['valid_votes'] for x in index.values()),excludedGroups=conflicts))
print(json.dumps(out,ensure_ascii=False,indent=2))
Path('workbook-803-positive.json').write_text(json.dumps(evidence,ensure_ascii=False,separators=(',',':'))+'\n')
