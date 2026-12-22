import json,csv,collections as C
from pathlib import Path
root=Path('/tmp/isl1271/main');H=json.load(open(root/'assets/history-local-2010.json'))
def read(f):return [[x.strip("'") for x in r] for r in csv.reader(open(f,encoding='utf-8-sig')) if r]
base={(r[0]+r[1],r[3],r[4]):r[5] for r in read('elbase.csv')};at={};ap={}
for r in read('elctks.csv'):
 if r[5] not in ('0','0000') or r[4]=='0000':continue
 k=(r[0]+r[1],r[3],r[4],str(int(r[6])));assert k not in at;at[k]=int(r[7])
for r in read('elprof.csv'):
 if r[5] not in ('0','0000') or r[4]=='0000':continue
 k=(r[0]+r[1],r[3],r[4]);assert k not in ap;ap[k]=[int(r[i]) for i in [9,8,6,7]]
cc={'01000':('63000','台北市'),'02000':('65000','新北市'),'03000':('66000','台中市'),'04000':('67000','台南市'),'05000':('64000','高雄市')};out={}
for c,(rc,city) in cc.items():
 mayor=json.load(open(root/f'assets/village-elections/2014-mayor-regional/{rc}.json'));townname={u['townOfficial']:u['town'] for u in mayor['units']}
 p=next(x for x in H['contests'] if x['election_id']=='2010-mayor' and x['county_name']==city);ca={str(int(x['ballot_number'])):x for x in H['candidacies'] if x['contest_id']==p['contest_id']};prior={x['town']:x for x in H['townProfiles'] if x['office']=='mayor' and x['county']==city};tvotes=C.defaultdict(dict)
 for r in H['rows']:
  if r['type']=='mayor' and r['county']==city and r['level']=='town':tvotes[r['town']][str(int(r['number']))]=r['votes']
 tt=json.load(open(c+'-tickets.json'));pp=json.load(open(c+'-profiles.json'));rows={};dt={};dp={};issues=[];nameissues=[];risissues=[]
 for arr in pp.values():
  for u in arr:
   if u['tbox_no']!='0000' or u['li_code']=='0000':continue
   k=(c,u['dept_code'],u['li_code']);assert k not in rows;town=base[c,u['dept_code'],'0000'];code=u['ris_prv_code']+u['ris_city_code']+u['ris_dept_code'];dp[k]=[u[v] for v in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
   rows[k]={'townOfficial':town,'town':townname[town],'risTownCode':code,'originalTownCode':c+u['dept_code'],'sourceReportingCode':u['li_code'],'nameOfficial':u['area_name'],'archiveName':base.get(k),'stats':dp[k],'votes':{},'names':{}}
   if code[5:]=='000':risissues.append([k,town,code])
 for arr in tt.values():
  for u in arr:
   if u['tbox_no']!='0000' or u['li_code']=='0000':continue
   k=(c,u['dept_code'],u['li_code']);n=str(u['cand_no']);assert (*k,n) not in dt;dt[(*k,n)]=u['ticket_num'];rows[k]['votes'][n]=u['ticket_num'];rows[k]['names'][n]=u['cand_name']
 av={k:v for k,v in at.items() if k[0]==c};aps={k:v for k,v in ap.items() if k[0]==c}
 vd=[(k,v,av.get(k)) for k,v in dt.items() if av.get(k)!=v];sd=[(k,v,aps.get(k)) for k,v in dp.items() if aps.get(k)!=v];nd=[(k,r['nameOfficial'],r['archiveName']) for k,r in rows.items() if r['nameOfficial']!=r['archiveName']]
 agg=C.defaultdict(C.Counter);stats=C.defaultdict(lambda:[0]*4)
 for k,r in rows.items():
  vs=r['votes'];s=r['stats'];agg[r['town']].update(vs);stats[r['town']]=[a+b for a,b in zip(stats[r['town']],s)]
  if set(vs)!=set(ca) or sum(vs.values())!=s[2] or s[2]+s[3]!=s[1] or s[1]>s[0]:issues.append(('unit',k))
  for n,v in r['names'].items():
   if v!=ca[n]['candidate_name_official']:nameissues.append([n,v,ca[n]['candidate_name_official']])
 checks=0;tvcheck=0
 for t,n in prior.items():
  a=stats[t];b=[n[k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
  if a!=b:issues.append(('townstat',t,a,b))
  else:checks+=4
  if tvotes[t]!=dict(agg[t]):issues.append(('townvote',t,tvotes[t],dict(agg[t])))
  else:checks+=len(ca);tvcheck+=len(ca)
 a=[sum(x[i] for x in stats.values()) for i in range(4)];b=[p[k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
 if a!=b:issues.append(('county',a,b))
 else:checks+=4
 cv=C.Counter()
 for v in agg.values():cv.update(v)
 if dict(cv)!={n:x['votes'] for n,x in ca.items()}:issues.append(('countyvote',dict(cv),{n:x['votes'] for n,x in ca.items()}))
 else:checks+=len(ca)
 out[rc]={'oldCode':c,'city':city,'units':len(rows),'votes':len(dt),'statistics':4*len(rows),'formalChecks':checks,'archiveVoteDiff':vd,'archiveStatsDiff':sd,'archiveNameDiff':nd,'archiveExtraVotes':len(set(av)-set(dt)),'archiveExtraStats':len(set(aps)-set(dp)),'nameIssues':list({tuple(x) for x in nameissues}),'risIssues':risissues,'issues':issues,'rows':{':'.join(k):v for k,v in rows.items()}}
 print(rc,len(rows),len(dt),checks,len(vd),len(sd),len(nd),len(nameissues),len(risissues),len(issues),str(issues[:2])[:400])
Path('preflight.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
