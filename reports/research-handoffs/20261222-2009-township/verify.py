import json,csv,collections as C
from pathlib import Path
import os
root=Path(os.environ['ISLAND_ROOT']);H=json.load(open(root/'assets/history-local-2009.json'))
def read(f):return [[x.strip("'") for x in r] for r in csv.reader(open(f,encoding='utf-8-sig')) if r]
base={(r[0]+r[1],r[3],r[4]):r[5] for r in read('elbase.csv')};at={};ap={}
for r in read('elctks.csv'):
 if r[5] not in ('0','0000') or r[4]=='0000':continue
 k=(r[0]+r[1],r[3],r[4],str(int(r[6])));assert k not in at;at[k]=int(r[7])
for r in read('elprof.csv'):
 if r[5] not in ('0','0000') or r[4]=='0000':continue
 k=(r[0]+r[1],r[3],r[4]);assert k not in ap;ap[k]=[int(r[i]) for i in [9,8,6,7]]
cc={'10002':'宜兰县','10003':'桃园县','10004':'新竹县','10005':'苗栗县','10007':'彰化县','10008':'南投县','10009':'云林县','10010':'嘉义县','10013':'屏东县','10014':'台东县','10015':'花莲县','10016':'澎湖县','09020':'金门县','09007':'连江县'}
parents={(x['county_name'],x['district_name_official']):x for x in H['contests'] if x['election_id']=='2009-township' and x['electorate']=='regional'}
cands=C.defaultdict(dict)
for x in H['candidacies']:
 if x['contest_id'] in {v['contest_id'] for v in parents.values()}:cands[x['contest_id']][str(int(x['ballot_number']))]=x
oldCities={r[5]:r[0]+r[1] for r in read('elbase.csv') if r[3]=='000' and r[4]=='0000' and r[0]+r[1]!='00000'}
newCities={r['prv_code']+r['city_code']:r['area_name'] for arr in json.load(open('../2009-county-mayor/city-profiles.json')).values() for r in arr}
out={}
for c,city in cc.items():
 old=oldCities[newCities[c]];oldtowns={r[5]:r[3] for r in read('elbase.csv') if r[0]+r[1]==old and r[3]!='000' and r[4]=='0000'}
 directtowns={r['dept_code']:r['area_name'] for arr in json.load(open(c+'-town-profiles.json')).values() for r in arr if r['dept_code']!='000'}
 assert len(set(directtowns.values()))==len(directtowns) and set(directtowns.values())==set(oldtowns),(c,set(directtowns.values())-set(oldtowns),set(oldtowns)-set(directtowns.values()))
 oldDept={v:k for k,v in oldtowns.items()};directDept={v:k for k,v in directtowns.items()}
 rows={};dt={};dp={};issues=[];tt=json.load(open(c+'-tickets.json'));pp=json.load(open(c+'-profiles.json'))
 for arr in pp.values():
  for u in arr:
   if u['tbox_no']!='0000' or u['li_code']=='0000':continue
   k=(c,u['dept_code'],u['li_code']);assert k not in rows;town=directtowns[u['dept_code']];ocode=oldtowns[town];p=parents.get((city,town));dp[k]=[u[v] for v in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
   rows[k]={'townOfficial':town,'town':p['district_name'] if p else None,'contestId':p['contest_id'] if p else None,'townCode':c+u['dept_code'],'sourceCode':None,'originalReportingKey':':'.join(k),'archiveReportingKey':':'.join([old,ocode,u['li_code']]),'nameOfficial':u['area_name'],'archiveName':base.get((old,ocode,u['li_code'])),'stats':dp[k],'votes':{},'rosterNames':{}}
 for arr in tt.values():
  for u in arr:
   if u['tbox_no']!='0000' or u['li_code']=='0000':continue
   k=(c,u['dept_code'],u['li_code']);n=str(u['cand_no']);assert (*k,n) not in dt;dt[(*k,n)]=u['ticket_num'];rows[k]['votes'][n]=u['ticket_num'];rows[k]['rosterNames'][n]=u['cand_name']
 av={(c,directDept[oldDept[k[1]]],k[2],k[3]):v for k,v in at.items() if k[0]==old};aps={(c,directDept[oldDept[k[1]]],k[2]):v for k,v in ap.items() if k[0]==old}
 vd=[(k,v,av.get(k)) for k,v in dt.items() if av.get(k)!=v];sd=[(k,v,aps.get(k)) for k,v in dp.items() if aps.get(k)!=v]
 names=[(k,r['nameOfficial'],r['archiveName']) for k,r in rows.items() if r['nameOfficial']!=r['archiveName']]
 tv={(r['鄉鎮市區'],r['村里'],r['號次']):(int(r['得票數']),r['候選人']) for r in csv.DictReader(open(c+'-tv.csv',encoding='utf-8-sig'))}
 tvd={(r['townOfficial'],r['nameOfficial'],n):(v,r['rosterNames'][n]) for r in rows.values() for n,v in r['votes'].items()}
 dif=[(k,v,tv.get(k)) for k,v in tvd.items() if tv.get(k)!=v];extra=[(k,v) for k,v in tv.items() if k not in tvd]
 agg=C.defaultdict(C.Counter);stats=C.defaultdict(lambda:[0]*4);actualRows=C.defaultdict(list);rosterDiff=set()
 for k,r in rows.items():
  p=r['contestId'];vs=r['votes'];s=r['stats'];actualRows[p].append(r);agg[p].update(vs);stats[p]=[a+b for a,b in zip(stats[p],s)]
  if not p or set(vs)!=set(cands[p]) or sum(vs.values())!=s[2] or s[2]+s[3]!=s[1] or s[1]>s[0]:issues.append(('row',k,p))
  for n,v in r['rosterNames'].items():
   n2=cands[p].get(n,{}).get('candidate_name_official')
   if v!=n2:rosterDiff.add((p,n,v,n2))
 checks=0
 for (cnt,town),p in parents.items():
  if cnt!=city:continue
  i=p['contest_id'];v={n:z['votes'] for n,z in cands[i].items()};s=[p[k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
  if dict(agg[i])!=v or stats[i]!=s:issues.append(('parent',i,dict(agg[i]),v,stats[i],s))
  else:checks+=len(v)+4
 out[c]={'city':city,'units':len(rows),'votes':len(dt),'statistics':4*len(dp),'formalChecks':checks,'towns':len(actualRows),'archiveVotesExact':len(dt)-len(vd),'archiveStatsExact':len(dp)-len(sd),'archiveMissingVotes':len(set(dt)-set(av)),'archiveExtraVotes':len(set(av)-set(dt)),'archiveMissingStats':len(set(dp)-set(aps)),'archiveExtraStats':len(set(aps)-set(dp)),'archiveVoteDiff':vd,'archiveStatsDiff':sd,'archiveNameDiff':names,'tvExact':len(tvd)-len(dif),'tvDiff':dif,'tvExtra':extra,'rosterDiff':sorted(rosterDiff,key=str),'issues':issues,'rows':{':'.join(k):v for k,v in rows.items()}}
 print(c,len(rows),len(dt),checks,len(actualRows),'archive',len(vd),len(sd),len(names),'tv',len(dif),len(extra),'roster',len(rosterDiff),'issues',len(issues),issues[:2],list(rosterDiff)[:2])
Path('preflight.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
