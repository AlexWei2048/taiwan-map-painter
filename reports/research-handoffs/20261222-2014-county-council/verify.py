import json,csv,collections as C,re
from pathlib import Path
import os
root=Path(os.environ['ISLAND_ROOT']);H=json.load(open(root/'assets/history-local-2014.json'));T=json.load(open(root/'assets/history-council-town-2014.json'));parents={(x['county_name'],x['electorate'],str(x['district_number']).zfill(2)):x for x in H['contests'] if x['election_id']=='2014-council'};pcids={v['contest_id'] for v in parents.values()};Cands=C.defaultdict(dict)
for x in H['candidacies']:
 if x['contest_id'] in pcids:Cands[x['contest_id']][str(int(x['ballot_number']))]=x
towns={x['contest_id']:{(r['town_official'],str(int(r['ballot_number']))):r['votes'] for r in x['rows']} for x in T['contests']}
cc={'10002':'宜兰县','10004':'新竹县','10005':'苗栗县','10007':'彰化县','10008':'南投县','10009':'云林县','10010':'嘉义县','10013':'屏东县','10014':'台东县','10015':'花莲县','10016':'澎湖县','10017':'基隆市','10018':'新竹市','10020':'嘉义市','09020':'金门县','09007':'连江县'}
def read(f):return [[x.strip("'") for x in r] for r in csv.reader(open(f,encoding='utf-8-sig')) if r]
out={}
for ballot in ['regional','plains','mountain']:
 base={(r[0]+r[1],r[2],r[3],r[4]):r[5] for r in read(ballot+'-elbase.csv')};at={};ap={}
 for r in read(ballot+'-elctks.csv'):
  if r[5] not in ('0','0000') or r[4]=='0000':continue
  k=(r[0]+r[1],r[2],r[3],r[4],str(int(r[6])));assert k not in at;at[k]=int(r[7])
 for r in read(ballot+'-elprof.csv'):
  if r[5] not in ('0','0000') or r[4]=='0000':continue
  k=(r[0]+r[1],r[2],r[3],r[4]);assert k not in ap;ap[k]=[int(r[i]) for i in [9,8,6,7]]
 for c,city in cc.items():
  if not Path(c+'-'+ballot+'-tickets.json').exists():continue
  rows={};dt={};dp={};issues=[];tt=json.load(open(c+'-'+ballot+'-tickets.json'));pp=json.load(open(c+'-'+ballot+'-profiles.json'))
  for arr in pp.values():
   for u in arr:
    if u['tbox_no']!='0000' or u['li_code']=='0000':continue
    k=(c,u['area_code'],u['dept_code'],u['li_code']);assert k not in rows;town=base[c,u['area_code'],u['dept_code'],'0000'];p=parents.get((city,ballot,u['area_code']));dp[k]=[u[v] for v in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
    rows[k]={'townOfficial':town,'contestId':p['contest_id'] if p else None,'townCode':c+u['dept_code'],'sourceCode':c+u['dept_code']+u['li_code'],'nameOfficial':u['area_name'],'archiveName':base.get(k),'districtCode':u['area_code'],'stats':dp[k],'votes':{},'rosterNames':{}}
  for arr in tt.values():
   for u in arr:
    if u['tbox_no']!='0000' or u['li_code']=='0000':continue
    k=(c,u['area_code'],u['dept_code'],u['li_code']);n=str(u['cand_no']);assert (*k,n) not in dt;dt[(*k,n)]=u['ticket_num'];rows[k]['votes'][n]=u['ticket_num'];rows[k]['rosterNames'][n]=u['cand_name']
  av={k:v for k,v in at.items() if k[0]==c};aps={k:v for k,v in ap.items() if k[0]==c}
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
