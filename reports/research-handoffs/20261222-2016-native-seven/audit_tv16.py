import csv,json,hashlib,collections as C,sys
from pathlib import Path
source,tab,out=map(Path,sys.argv[1:4])
p=lambda f:json.loads(f.read_text())
res=[]
for b,c,url,h in p(tab/'source.json'):
 f=tab/f'{b}-{c}.csv'; assert hashlib.sha256(f.read_bytes()).hexdigest()==h
 a=p(source/f'{b}-{c}.json');cd={q['id']:q for q in a['candidates']}
 x={}
 for u in a['units']:
  for id,v in u['votes']:
   t=cd[id];k=(u['townOfficial'],u.get('officialVoteReportingAlias',{}).get('name',u['nameOfficial']),t['number'],t['nameOfficial'])
   assert k not in x;x[k]=(v,u['returnObservation'])
 y={}
 for r in csv.DictReader(f.open(encoding='utf-8-sig')):
  assert r['屆期']=='2016' and r['縣市']==a['units'][0]['countyOfficial'] and ('平地' if b=='plains' else '山地') in r['選區']
  k=(r['鄉鎮市區'],r['村里'],r['號次'],r['候選人']);assert k not in y
  y[k]=int(r['得票數'].replace(',',''))
 both=x.keys()&y.keys();assert all(x[k][0]==y[k] for k in both)
 lm=sorted(k for k in x if k not in y and x[k][1]!='explicit_zero_old_cec_original')
 rm=sorted(y.keys()-x.keys())
 assert not lm and not rm,(b,c,lm,rm)
 print(b,c,len(both),len(lm),len(rm),[(k,x[k]) for k in lm[:2]],[(k,y[k]) for k in rm[:2]])
 res.append({'ballot':b,'code':c,'url':url,'sha256':h,'literalMatches':len(both),'unmatchedCandidatePresentNow':lm,'unmatchedTaiwanVotes':rm,'printedOldOnlyZeros':sum(v[1]=='explicit_zero_old_cec_original' for v in x.values())})
out.write_text(json.dumps(res,ensure_ascii=False,indent=2)+'\n')
