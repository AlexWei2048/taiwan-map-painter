from pathlib import Path
from zipfile import ZipFile
import xlrd,json,hashlib,collections,re,os
root=Path(os.environ['ISLAND_REPO']).resolve()
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('official-results.zip')=='29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
assert sha('stations.pdf')=='bb039cbd624cb4ae108eda7adde0fb4c7a13378860c85b5aaadb345fc25bf610'
assert sha('voters.pdf')=='f11a38d59d551b48e9b0a148c51c7f7465f0b75a7c8c5ba1ea9605e0a4346a9a'
raw=Path('stations.txt').read_text().split('\f')
B=[('美農村','卑南鄉','10014040007','美农村',6,[120,121,122],['1-6','7-17','18-26'],8),('北源村','東河鄉','10014070001','北源村',8,[169,170,171],['1-16','17-27,29','28,30-47'],11)]
voter_notice={'source':'https://web.cec.gov.tw/ttec/article/66217','sha256':sha('voters.pdf'),'grain':'county and township, not village; not used to infer village counts'}
p=Path('taitung-final.xls');s=xlrd.open_workbook(p)
out={'date':'2026-11-28','stationNotice':{'article':'https://web.cec.gov.tw/ttec/article/63966','attachment':'https://web.cec.gov.tw/api/file/3b6c9596-ff9a-4d9f-8167-39b17f5b2e8d.pdf','sha256':sha('stations.pdf')},'lateVoterNotice':voter_notice,'resultWorkbook':{'sha256':sha(p),'archiveSha256':sha('official-results.zip'),'archive':'https://vote.cec.gov.tw/home/assets/all.zip'},'scopeOnlyMap':True,'ballots':{}}
for b in ('plains','mountain'):
 h=json.loads((root/f'assets/village-elections/2026-council-{b}/10014.json').read_bytes())
 rec=[]
 for name,town,id,label,pg,stations,ranges,d in B:
  L=raw[pg-1].splitlines()
  for k,n in zip(stations,ranges):
   rows=[l for l in L if town+f'第{k:04}' in l]; assert len(rows)==1
   assert re.split(r'\s{2,}',rows[0].strip())[-2:]==[name,n]
  note='7-26' if d==8 else '17-47';assert any('含'+name+note+'鄰' in t for t in L)
  d=d if b=='plains' else 12
  sh=s.sheet_by_name(f'第{d}選舉區'); fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
  matches=[];t=None; sums=None
  for y in range(5,sh.nrows):
   rr=sh.row_values(y);t=rr[0].strip() or t
   n=rr[2].strip()
   if t!=town or rr[1].strip()!=name:continue
   assert n.isdecimal() and int(n) in stations,(b,name,t,rr)
   cells=[int(str(n).replace(',','').strip()) for n in rr[3:-1]]
   nv=len(cells)-7
   votes=cells[:nv];val,inv,cast,unused,_,_,elect=cells[nv:]
   assert sum(votes)==val and val+inv==cast
   matches.append({'row':y+1,'station':n.zfill(4),'votes':votes,'stats':dict(zip(fields,[elect,cast,val,inv]))})
  assert [int(z['station']) for z in matches]==stations
  u=next(v for v in h['units'] if v['nameOfficial']==name and v['townOfficial']==town and int(v['districtCode'])==d)
  assert u['unitType']=='village' and u['sourceCode'] is None
  mapno={c['id']:int(c['number']) for c in h['candidates']}; assert [vv for _,vv in sorted(u['votes'],key=lambda q:mapno[q[0]])]==list(map(sum,zip(*(z['votes'] for z in matches))))
  assert u['statistics']=={f:sum(z['stats'][f] for z in matches) for f in fields}
  if b=='mountain':
   assert matches[-1]['stats']['registered_voters']==0 and not any(matches[-1]['votes'])
   if name=='美農村':assert matches[1]['stats']['registered_voters']==0
  rec.append({'unitId':u['id'],'code':id,'displayName':label,'noticePage':pg,'onlyOneVillage':True,'generalNeighborhoods':ranges,'mountainStationNoteByVillageOnly':note,'district':d,'rows':matches})
 out['ballots'][b]=rec
out['geometry']=json.loads(Path('geometry-screen.json').read_bytes())
assert all(not x['rawPositiveAreaNeighbors'] and not x['sameCountyPixelPositiveAreaNeighbors'] for x in out['geometry']['geometries'].values())
Path('receipt.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print({b:[(r['code'],[x['stats']['registered_voters'] for x in r['rows']]) for r in rs] for b,rs in out['ballots'].items()})
