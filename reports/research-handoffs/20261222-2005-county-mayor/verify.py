import json,csv,collections as C
from pathlib import Path
from opencc import OpenCC
conv=OpenCC("t2s")
root=Path('/tmp/islnext/main');H=json.load(open(root/'assets/history-local-2005.json'))
def read(f):return [[x.strip("'") for x in r] for r in csv.reader(open(f,encoding='utf-8-sig')) if r]
base={(r[0]+r[1],r[3],r[4]):r[5] for r in read('elbase.csv')};at={};ap={}
for r in read('elctks.csv'):
 if r[5] not in ('0','0000') or r[4]=='0000':continue
 k=(r[0]+r[1],r[3],r[4],str(int(r[6])));assert k not in at;at[k]=int(r[7])
for r in read('elprof.csv'):
 if r[5] not in ('0','0000') or r[4]=='0000':continue
 k=(r[0]+r[1],r[3],r[4]);assert k not in ap;ap[k]=[int(r[i]) for i in [9,8,6,7]]
oldCities={r[5]:r[0]+r[1] for r in read('elbase.csv') if r[3]=='000' and r[4]=='0000' and r[0]+r[1]!='00000'}
newCities={r['prv_code']+r['city_code']:r['area_name'] for arr in json.load(open('city-profiles.json')).values() for r in arr}
cc={r['prv_code']+r['city_code']:(r['prv_code']+r['city_code'],conv.convert(r['area_name'])) for arr in json.load(open('city-profiles.json')).values() for r in arr};out={}
for c,(rc,city) in cc.items():
 if not Path(c+'-tickets-L.json').exists() or not Path(c+'-profiles-L.json').exists() or not Path(c+'-profiles-D.json').exists():print('missing',c);continue
 old=oldCities[newCities[c]]
 oldtowns={r[5]:r[3] for r in read('elbase.csv') if r[0]+r[1]==old and r[3]!='000' and r[4]=='0000'}
 directtowns={r['dept_code']:r['area_name'] for arr in json.load(open(c+'-profiles-D.json')).values() for r in arr}
 assert len(set(directtowns.values()))==len(directtowns) and set(directtowns.values())==set(oldtowns),(c,set(directtowns.values())-set(oldtowns),set(oldtowns)-set(directtowns.values()))
 oldDept={v:k for k,v in oldtowns.items()};directDept={v:k for k,v in directtowns.items()}
 townname={name:('乌丘乡' if c=='09020' and name=='烏坵鄉' else conv.convert(name)) for name in directtowns.values()}
 p=next(x for x in H['contests'] if x['election_id']=='2005-mayor' and x['county_name']==city);ca={str(int(x['ballot_number'])):x for x in H['candidacies'] if x['contest_id']==p['contest_id']};prior={x['town']:x for x in H['townProfiles'] if x['office']=='mayor' and x['county']==city};tvotes=C.defaultdict(dict)
 for r in H['rows']:
  if r['type']=='mayor' and r['county']==city and r['level']=='town':tvotes[r['town']][str(int(r['number']))]=r['votes']
 tt=json.load(open(c+'-tickets-L.json'));pp=json.load(open(c+'-profiles-L.json'));rows={};dt={};dp={};issues=[];nameissues=[];risissues=[];zeroDeptOverride={}
 for arr in pp.values():
  for u in arr:
   if u['tbox_no']!='0000' or u['li_code']=='0000':continue
   k=(c,u['dept_code'],u['li_code']);assert k not in rows
   if u['dept_code']=='000':
    m=[(o,name) for (oc,o,li),name in base.items() if oc==old and li==u['li_code'] and name==u['area_name']]
    assert len(m)==1,(c,k,m);ocode=m[0][0];town=oldDept[ocode];zeroDeptOverride[(ocode,u['li_code'])]='000'
   else:town=directtowns[u['dept_code']];ocode=oldtowns[town]
   code=u['ris_prv_code']+u['ris_city_code']+u['ris_dept_code'];dp[k]=[u[v] for v in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
   rows[k]={'townOfficial':town,'town':townname[town],'risTownCode':code,'originalTownCode':c+u['dept_code'],'sourceReportingCode':u['li_code'],'nameOfficial':u['area_name'],'archiveName':base.get((old,ocode,u['li_code'])),'archiveCityCode':old,'archiveTownCode':ocode,'stats':dp[k],'votes':{},'names':{}}
   if code[5:]=='000':risissues.append([k,town,code])
 for arr in tt.values():
  for u in arr:
   if u['tbox_no']!='0000' or u['li_code']=='0000':continue
   k=(c,u['dept_code'],u['li_code']);n=str(u['cand_no']);assert (*k,n) not in dt;dt[(*k,n)]=u['ticket_num'];rows[k]['votes'][n]=u['ticket_num'];rows[k]['names'][n]=u['cand_name']
 av={(c,zeroDeptOverride.get((k[1],k[2]),directDept[oldDept[k[1]]]),k[2],k[3]):v for k,v in at.items() if k[0]==old};aps={(c,zeroDeptOverride.get((k[1],k[2]),directDept[oldDept[k[1]]]),k[2]):v for k,v in ap.items() if k[0]==old}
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
 out[rc]={'oldCode':old,'directCode':c,'city':city,'units':len(rows),'votes':len(dt),'statistics':4*len(rows),'formalChecks':checks,'archiveVoteDiff':vd,'archiveStatsDiff':sd,'archiveNameDiff':nd,'archiveExtraVotes':len(set(av)-set(dt)),'archiveExtraStats':len(set(aps)-set(dp)),'nameIssues':list({tuple(x) for x in nameissues}),'risIssues':risissues,'issues':issues,'rows':{':'.join(k):v for k,v in rows.items()}}
 print(rc,len(rows),len(dt),checks,len(vd),len(sd),len(nd),len(nameissues),len(risissues),len(issues),str(issues[:2])[:400])
Path('preflight.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
