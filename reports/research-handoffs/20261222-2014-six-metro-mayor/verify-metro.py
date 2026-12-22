import json,csv,collections as C
from pathlib import Path
H=json.load(open('/tmp/isl1253/main/assets/history-local-2014.json'))
def read(f):
 return [[x.strip("'") for x in r] for r in csv.reader(open(f,encoding='utf-8-sig')) if r]
base={(r[0]+r[1],r[3],r[4]):r[5] for r in read('metro-elbase.csv')};at={};ap={}
for r in read('metro-elctks.csv'):
 if r[5] not in ('0','0000') or r[4]=='0000':continue
 key=(r[0]+r[1],r[3],r[4],r[6]);assert key not in at;at[key]=int(r[7])
for r in read('metro-elprof.csv'):
 if r[5] not in ('0','0000') or r[4]=='0000':continue
 key=(r[0]+r[1],r[3],r[4]);assert key not in ap;ap[key]=[int(r[i]) for i in [9,8,6,7]]
cc={'63000':'台北市','65000':'新北市','68000':'桃园市','66000':'台中市','67000':'台南市','64000':'高雄市'};out={}
for c,city in cc.items():
 tickets=json.load(open(c+'-tickets.json'));profiles=json.load(open(c+'-profiles.json'));tv={};issues=[];rows={};dt={};dp={}
 for arr in profiles.values():
  for u in arr:
   if u['tbox_no']=='0000' and u['li_code']!='0000':
    k=(c,u['dept_code'],u['li_code']);dp[k]=[u[y] for y in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']];rows[k]={'townOfficial':base[c,u['dept_code'],'0000'],'nameOfficial':u['area_name'],'archiveName':base.get(k),'stats':dp[k],'votes':{}}
 for arr in tickets.values():
  for u in arr:
   if u['tbox_no']=='0000' and u['li_code']!='0000':
    k=(c,u['dept_code'],u['li_code']);n=str(u['cand_no']);dt[(*k,n)]=u['ticket_num'];rows[k]['votes'][n]=u['ticket_num']
 av={k:v for k,v in at.items() if k[0]==c};aps={k:v for k,v in ap.items() if k[0]==c}
 dif=[(k,v,av.get(k)) for k,v in dt.items() if av.get(k)!=v];sdif=[(k,v,aps.get(k)) for k,v in dp.items() if aps.get(k)!=v]
 label=[(k,r['nameOfficial'],r['archiveName']) for k,r in rows.items() if r['nameOfficial']!=r['archiveName']]
 for r in csv.DictReader(open(c+'-tv.csv',encoding='utf-8-sig')):
  k=(r['鄉鎮市區'],r['村里'],r['號次']);assert k not in tv;tv[k]=int(r['得票數'])
 tvd={(v['townOfficial'],v['nameOfficial'],n):x for k,v in rows.items() for n,x in v['votes'].items()}
 tvdiff=[(k,v,tv.get(k)) for k,v in tvd.items() if tv.get(k)!=v]
 # exact party/candidate and vote numbers per town, with all unmatched labels kept separate.
 wantTown=C.defaultdict(C.Counter);townstats=C.defaultdict(lambda:[0]*4)
 for k,v in rows.items():
  wantTown[v['townOfficial']].update(v['votes']);townstats[v['townOfficial']]=[a+b for a,b in zip(townstats[v['townOfficial']],v['stats'])]
 townFormal={r['town']:r for r in H['townProfiles'] if r['office']=='mayor' and r['county']==city}
 # Map official town label to exact project name using archived identity from main 2014 town rows (simplified names may differ).
 # Do not infer by votes; use OpenCC s2t? official town code names remain from elbase.
 out[c]=dict(votes=len(dt),statistics=4*len(dp),archiveVotesExact=len(dt)-len(dif),archiveStatsRowsExact=len(dp)-len(sdif),archiveMissingVotes=len(set(dt)-set(av)),archiveExtraVotes=len(set(av)-set(dt)),archiveMissingStats=len(set(dp)-set(aps)),archiveExtraStats=len(set(aps)-set(dp)),voteDifferences=dif,statDifferences=sdif,nameDifferences=label,tvExact=len(tvd)-len(tvdiff),tvDifferences=tvdiff,tvExtra=[(k,v) for k,v in tv.items() if k not in tvd],townStats=townstats,townVotes=wantTown,townFormalNames=list(townFormal),rows={':'.join(k):v for k,v in rows.items()})
 print(c,len(dt),len(dp),len(dif),len(sdif),len(label),len(tvdiff),len(out[c]['tvExtra']),len(townstats))
Path('metro-exact-archive-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
