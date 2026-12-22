import json,csv,collections as C,re,os
from pathlib import Path
from opencc import OpenCC
conv=OpenCC('t2s');root=Path(os.environ['ISLAND_ROOT'])
H=json.load(open(root/'assets/history-local-2009.json'));T=json.load(open(root/'assets/history-council-town-2009.json'))
parents={(x['county_name'],x['electorate'],str(x['district_number']).zfill(2)):x for x in H['contests'] if x['election_id']=='2009-council'}
pcids={x['contest_id'] for x in parents.values()};Cands=C.defaultdict(dict)
for x in H['candidacies']:
 if x['contest_id'] in pcids:Cands[x['contest_id']][str(int(x['ballot_number']))]=x
towns={x['contest_id']:{(r['town_official'],str(int(r['ballot_number']))):r['votes'] for r in x['rows']} for x in T['contests']}
newCities={r['prv_code']+r['city_code']:r['area_name'] for arr in json.load(open('../2009-county-mayor/city-profiles.json')).values() for r in arr}
def read(f):return [[x.strip("'") for x in r] for r in csv.reader(open(f,encoding='utf-8-sig')) if r]
out={}
for ballot in ['regional','plains','mountain']:
 br=read(ballot+'/elbase.csv');base={(r[0]+r[1],r[2],r[3],r[4]):r[5] for r in br};oldCities={r[5]:r[0]+r[1] for r in br if r[2]=='00' and r[3]=='000' and r[4]=='0000' and r[0]+r[1]!='00000'}
 at={};ap={}
 for r in read(ballot+'/elctks.csv'):
  if r[5] not in ('0','0000') or r[4]=='0000':continue
  k=(r[0]+r[1],r[2],r[3],r[4],str(int(r[6])));assert k not in at;at[k]=int(r[7])
 for r in read(ballot+'/elprof.csv'):
  if r[5] not in ('0','0000') or r[4]=='0000':continue
  k=(r[0]+r[1],r[2],r[3],r[4]);assert k not in ap;ap[k]=[int(r[i]) for i in [9,8,6,7]]
 for c,nm in newCities.items():
  if not Path(c+'-'+ballot+'-tv.csv').exists():continue
  city=conv.convert(nm);old=oldCities.get(nm)
  if not old:print('archive missing city',c,nm,ballot);continue
  if not Path(c+'-'+ballot+'-town-profiles.json').exists():print('direct town missing',c,ballot);continue
  town_direct={(r['area_code'],r['dept_code']):r['area_name'] for arr in json.load(open(c+'-'+ballot+'-town-profiles.json')).values() for r in arr if r['dept_code']!='000'}
  originalTownLabels=dict(town_direct)
  if c=='10007' and ballot=='plains':
   assert town_direct.get(('09','060'))=='褔興鄉';town_direct[('09','060')]='福興鄉'
  oldtowns={(r[2],r[5]):r[3] for r in br if r[0]+r[1]==old and r[3]!='000' and r[4]=='0000'}
  oldToDirect={(area,oldtowns[(area,name)]):tc for (area,tc),name in town_direct.items() if (area,name) in oldtowns}
  if len(oldToDirect)!=len(town_direct):print('town scope hold',c,ballot,[(area,tc,n) for (area,tc),n in town_direct.items() if (area,n) not in oldtowns]);continue
  rows={};dt={};dp={};issues=[];tt=json.load(open(c+'-'+ballot+'-tickets.json'));pp=json.load(open(c+'-'+ballot+'-profiles.json'))
  for arr in pp.values():
   for u in arr:
    if u['tbox_no']!='0000' or u['li_code']=='0000':continue
    k=(c,u['area_code'],u['dept_code'],u['li_code']);assert k not in rows;town=town_direct[u['area_code'],u['dept_code']];otc=oldtowns[u['area_code'],town];p=parents.get((city,ballot,u['area_code']));dp[k]=[u[v] for v in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
    rows[k]={'townOfficial':town,'sourceTownOfficial':originalTownLabels[u['area_code'],u['dept_code']],'contestId':p['contest_id'] if p else None,'townCode':u['ris_prv_code']+u['ris_city_code']+u['ris_dept_code'],'sourceCode':None,'originalReportingCode':u['li_code'],'originalReportingKey':':'.join(k),'archiveReportingKey':':'.join([old,u['area_code'],otc,u['li_code']]),'nameOfficial':u['area_name'],'archiveName':base.get((old,u['area_code'],otc,u['li_code'])),'districtCode':u['area_code'],'stats':dp[k],'votes':{},'rosterNames':{}}
  for arr in tt.values():
   for u in arr:
    if u['tbox_no']!='0000' or u['li_code']=='0000':continue
    k=(c,u['area_code'],u['dept_code'],u['li_code']);n=str(u['cand_no']);assert (*k,n) not in dt;dt[(*k,n)]=u['ticket_num'];rows[k]['votes'][n]=u['ticket_num'];rows[k]['rosterNames'][n]=u['cand_name']
  missing_scope=[k for k in ap if k[0]==old and (k[1],k[2]) not in oldToDirect]
  if missing_scope:print('old scope missing',c,ballot,missing_scope[:3]);continue
  av={(c,k[1],oldToDirect[k[1],k[2]],k[3],k[4]):v for k,v in at.items() if k[0]==old};aps={(c,k[1],oldToDirect[k[1],k[2]],k[3]):v for k,v in ap.items() if k[0]==old}
  vd=[(k,v,av.get(k)) for k,v in dt.items() if av.get(k)!=v];sd=[(k,v,aps.get(k)) for k,v in dp.items() if aps.get(k)!=v];nd=[(k,r['nameOfficial'],r['archiveName']) for k,r in rows.items() if r['nameOfficial']!=r['archiveName']]
  tv={(r['鄉鎮市區'],r['村里'],re.search(r'第(\d+)選區',r['選區'])[1].zfill(2),str(int(r['號次']))):(int(r['得票數']),r['候選人']) for r in csv.DictReader(open(c+'-'+ballot+'-tv.csv',encoding='utf-8-sig'))}
  tvd={(r['townOfficial'],r['nameOfficial'],r['districtCode'],n):(v,r['rosterNames'][n]) for r in rows.values() for n,v in r['votes'].items()}
  dif=[(k,v,tv.get(k)) for k,v in tvd.items() if tv.get(k)!=v];extra=[(k,v) for k,v in tv.items() if k not in tvd]
  agg=C.defaultdict(C.Counter);stats=C.defaultdict(lambda:[0]*4);townagg=C.defaultdict(C.Counter);rosterDiff=set();pchecks=0;tchecks=0
  for k,r in rows.items():
   i=r['contestId'];vs=r['votes'];s=r['stats'];agg[i].update(vs);stats[i]=[a+b for a,b in zip(stats[i],s)];townagg[i].update({(r['townOfficial'],n):v for n,v in vs.items()})
   if not i or set(vs)!=set(Cands[i]) or sum(vs.values())!=s[2] or s[2]+s[3]!=s[1] or s[1]>s[0]:issues.append(('row',k,i))
   for n,v in r['rosterNames'].items():
    n2=Cands[i].get(n,{}).get('candidate_name_official')
    if v!=n2:rosterDiff.add((i,n,v,n2))
  for (cnt,b,dist),p in parents.items():
   if cnt!=city or b!=ballot:continue
   i=p['contest_id'];v={n:z['votes'] for n,z in Cands[i].items()};s=[p[k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']]
   if dict(agg[i])!=v or stats[i]!=s:issues.append(('parent',i,dict(agg[i]),v,stats[i],s))
   else:pchecks+=len(v)+4
   tvp=towns.get(i)
   if tvp:
    tdiff=[(k,x,tvp.get(k)) for k,x in townagg[i].items() if tvp.get(k)!=x];textra=[(k,x) for k,x in tvp.items() if k not in townagg[i]]
    if tdiff or textra:issues.append(('townparent',i,tdiff,textra))
    else:tchecks+=len(tvp)
  out[c+'-'+ballot]={'city':city,'ballot':ballot,'units':len(rows),'votes':len(dt),'statistics':4*len(dp),'formalChecks':pchecks,'townChecks':tchecks,'archiveVotesExact':len(dt)-len(vd),'archiveStatsExact':len(dp)-len(sd),'archiveMissingVotes':len(set(dt)-set(av)),'archiveExtraVotes':len(set(av)-set(dt)),'archiveMissingStats':len(set(dp)-set(aps)),'archiveExtraStats':len(set(aps)-set(dp)),'archiveVoteDiff':vd,'archiveStatsDiff':sd,'archiveNameDiff':nd,'tvExact':len(tvd)-len(dif),'tvDiff':dif,'tvExtra':extra,'rosterDiff':sorted(rosterDiff,key=str),'issues':issues,'rows':{':'.join(k):v for k,v in rows.items()}}
  print(c,ballot,len(rows),len(dt),pchecks,tchecks,'archive',len(vd),len(sd),len(nd),'tv',len(dif),len(extra),'roster',len(rosterDiff),'issues',len(issues),str(issues[:1])[:250],flush=True)
Path('preflight.json').write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
