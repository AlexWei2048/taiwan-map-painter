import json,hashlib,subprocess
from pathlib import Path
M=Path('main');L=Path('live');P=M/'sources/history-expansion/research/2026-hualien-jian-beichang-jichang-crosswalk';J=lambda p:json.loads(p.read_bytes())
src=J(P/'sources.json');E=J(P/'evidence.json');old=J(M/'reports/pr-backlog/20261224-pr882-original-notice-map-revalidation.json');sha=lambda b:hashlib.sha256(b).hexdigest()
for f in ['split-notice.pdf','before-after.pdf','election-minutes.pdf','directory.json']:assert sha((Path('original')/f).read_bytes())==src[f]['sha256']
text=lambda f,n:''.join(subprocess.check_output(['pdftotext','-layout','-f',str(n),'-l',str(n),'original/'+f,'-']).decode().split())
assert 'Pages:           1' in subprocess.check_output(['pdfinfo','original/split-notice.pdf']).decode(); print('NOTICE exact scanned prior pinned bytes; text corroborated by minutes')
assert '調整前' in text('before-after.pdf',1) and '調整後' in text('before-after.pdf',2)
minutes=text('election-minutes.pdf',4);assert all(x in minutes for x in ['鄉民代表第一選舉區增列','吉昌村','114年7月1日'])
d=next(k for k in J(Path('original/directory.json'))['depts'] if k['deptName']=='吉安鄉');assert d['deptCode']=='050';assert {x['liName']:x['liCode'] for x in d['lis'] if x['liName'] in ['北昌村','吉昌村']}=={'北昌村':'001','吉昌村':'019'}
reg=J(M/'assets/village-geography.json');event=next(e for e in reg['administrativeEvents'] if e['id']=='hualien-jian-2025-07-01-split');assert event==next(e for e in J(L/'assets/village-geography.json')['administrativeEvents'] if e['id']==event['id']);assert event['effectiveFrom']=='2025-07-01' and event['changes']==[['吉安乡',['北昌村'],['北昌村','吉昌村']]] and event['geometryStatus']=='not_certified'
rows=[]
for group in E['acceptedRows']:
 f='assets/village-elections/'+group['dataset']+'/10015.json';s=J(M/f);assert (M/f).read_bytes()==(L/f).read_bytes();selected=[]
 for h in group['originalUnits']:
  [u]=[u for u in s['units'] if u['id']==h['unitId']];assert u['nameOfficial']==h['village'] and u['townOfficial']=='吉安鄉' and u.get('stationIds',[])==h['stations'] and u['statistics']==h['statistics'] and sum(v[1] for v in u['votes'])==h['statistics']['valid_votes']
  selected.append(dict(id=u['id'],name=u['nameOfficial'],votes=u['votes'],stats=u['statistics'],stationIds=u.get('stationIds',[])))
 if s['year']==2026:assert set(x for u in selected for x in u['stationIds'])=={str(i).zfill(4) for i in range(145,153)}
 else:assert [u['name'] for u in selected]==['北昌村']
 rows.append(dict(path=f,year=s['year'],units=selected))
assert len(rows)==8 and sum(len(q['units']) for q in rows)==11
print(json.dumps(dict(event=event,records=rows,freshOfficialOriginals=4,nlscRevisionRaw='503 not newly reopened; prior exact dated reference archive preserved; no legal geometry claim'),ensure_ascii=False))
