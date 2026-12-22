import csv,json,collections as C,glob,re
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda s:cc.convert(s).replace('臺','台').strip()
root=Path('/tmp/islnext/main/assets')
key=lambda x:tuple(x[f] for f in ['prv_code','city_code','area_code','dept_code','li_code'])
ps=lambda x:[x[a] for a in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
district=lambda n:re.search(r'第(\d+)选',n).group(1).zfill(2) if re.search(r'第(\d+)选',n) else '01'
def rows(y,k):return ([v.strip().lstrip("'") for v in x] for x in csv.reader(open(f'{y}-{k}.csv',encoding='utf-8-sig')))
def direct(y,k,l):return [x for f in glob.glob(f'{y}-*-{k}-{l}.json') for rr in json.load(open(f)).values() for x in rr]
for y in (1995,):
 names={tuple(x[:5]):x[5] for x in rows(y,'elbase')};name=lambda k:names.get(k) or names[k[:2]+('00',)+k[3:]]
 p={tuple(x[:5]):[int(x[i]) for i in (9,8,6,7)] for x in rows(y,'elprof') if x[5]=='0'}
 v=C.defaultdict(dict)
 for x in rows(y,'elctks'):
  if x[5]=='0':
   k=tuple(x[:5]);assert x[6] not in v[k];v[k][x[6]]=int(x[7])
 raw={k:x for k,x in p.items() if k[3]!='000' and k[4]!='0000'}
 dp={};dv=C.defaultdict(dict);dt={};dvt=C.defaultdict(dict);dup=set()
 for x in direct(y,'profiles','L'):
  k=key(x)
  if k in dp:dup.add(k)
  dp[k]=x
 for x in direct(y,'tickets','L'):
  k=key(x);n=str(x['cand_no']);
  if n in dv[k]:dup.add(k)
  dv[k][n]=x
 for x in direct(y,'profiles','D'):dt[key(x)[:4]]=x
 for x in direct(y,'tickets','D'):
  k=key(x)[:4];n=str(x['cand_no'])
  if n in dvt[k]:dup.add(k)
  dvt[k][n]=x['ticket_num']
 form=json.load(open(root/f'history-legislative-{y}.json'));turn=json.load(open(root/f'history-legislative-turnout-{y}.json'))['ballots']['regional']
 contests={ (r['county_name'],district(r['district_name'])):r for r in form['contests'] if r['electorate']=='regional'}
 roster=C.defaultdict(dict)
 for c in form['candidacies']:
  if ':regional:' in c['contest_id']:roster[c['contest_id']][c['ballot_number']]=c
 formal=C.defaultdict(dict)
 for r in form['rows']:
  if r['electorate']=='regional' and r['level']=='town':formal[(r['county'],district(r['district']),r['town'])][str(int(r['number']))]=r['votes']
 gr=C.defaultdict(list)
 for k in raw:gr[k[:4]].append(k)
 tv=C.defaultdict(dict)
 for f in glob.glob(f'區域立委_{y}_*.csv'):
  for r in csv.DictReader(open(f,encoding='utf-8-sig')):
   k=(norm(r['縣市']),district(norm(r['選區'])),norm(r['鄉鎮市區']),norm(r['村里']))
   n=str(int(r['號次']));tv[k][n]=tv[k].get(n,0)+int(r['得票數'])
 nccu=json.load(open(f'{y}-preflight.json'));nccuIndex={}
 for r in nccu['good'].values():nccuIndex[(r['county'],district(r['district']),r['town'])]=r
 good=[];bad={};nccuConflict=[];tvConflict=[];counts=C.Counter()
 for k,kk in gr.items():
  coO=name(k[:2]+('00','000','0000'));tO=name(k+('0000',));c=norm(coO);t=norm(tO);co=contests.get((c,k[2]));badKey=':'.join(k);r=dt.get(k);reason=[]
  if not co:bad[badKey]=['contest',c,t];continue
  cs=roster[co['contest_id']];par=p[k+('0000',)];pv=v[k+('0000',)]
  if not r or not dvt.get(k):reason.append(['missing_direct_town'])
  elif ps(r)!=par or dvt[k]!=pv:reason.append(['direct_parent_mismatch'])
  if par!=turn['town'].get(c,{}).get(t) or pv!=formal.get((c,k[2],t)):reason.append(['formal_parent_mismatch',c,t])
  if any(k2 in dup or not dp.get(k2) or not dv.get(k2) for k2 in kk):reason.append(['missing_direct_village'])
  if not reason:
   directkeys={x for x in dp if x[:4]==k}
   if directkeys!=set(kk):reason.append(['direct_scope_mismatch'])
  if not reason:
   sums=[sum(p[x][i] for x in kk) for i in range(4)]
   if any(set(v[x])!=set(cs) for x in kk) or sums!=par or {n:sum(v[x][n] for x in kk) for n in cs}!=pv:reason.append(['town_rollup_mismatch'])
  if not reason:
   for x in kk:
    vs={n:z['ticket_num'] for n,z in dv[x].items()}
    ss=p[x]
    if ps(dp[x])!=ss or vs!=v[x] or dp[x]['area_name']!=name(x):reason.append(['direct_village_mismatch',name(x)]);break
    if sum(vs.values())!=ss[2] or ss[2]+ss[3]!=ss[1] or ss[1]>ss[0]:reason.append(['original_arithmetic_conflict',name(x)]);break
    for n,z in dv[x].items():
     n0=re.sub(r'\s+','',norm(z['cand_name']))
     if n0!=re.sub(r'\s+','',cs[n]['candidate_name']) and re.sub(r'\s+','',z['cand_name'])!=re.sub(r'\s+','',cs[n]['candidate_name']):reason.append(['name_conflict',n,z['cand_name'],cs[n]['candidate_name']]);break
    if reason:break
  if reason:bad[badKey]={'county':c,'town':t,'n':len(kk),'reason':reason};continue
  # Cross-check all named target rows. If source has multiple original same-names, compare whole printed name aggregation; keep units distinct.
  nameVotes=C.defaultdict(lambda:C.Counter())
  for x in kk:nameVotes[norm(name(x))].update(v[x])
  tvissues=[n for n,vv in nameVotes.items() if dict(vv)!=tv.get((c,k[2],t,n))]
  if tvissues:tvConflict.append([c,t,tvissues, len(kk)])
  nr=nccuIndex.get((c,k[2],t));nissues=[]
  if nr:
   for n,vv in nameVotes.items():
    keys=[z for z in nr['votes'] if norm(z)==n]
    if len(keys)!=1 or dict(vv)!=nr['votes'][keys[0]]:nissues.append(n)
   if nissues:nccuConflict.append([c,t,nissues,len(kk)])
  counts['units']+=len(kk);counts['votes']+=sum(len(v[x]) for x in kk);counts['stats']+=len(kk)*4
  counts['tvExactTowns']+=not tvissues;counts['nccuExactTowns']+=bool(nr and not nissues)
  counts['threeTownFamiliesExact']+=bool(nr and not nissues and not tvissues)
  good.append({'key':k,'county':c,'countyOfficial':coO,'town':t,'townOfficial':tO,'code':r['ris_prv_code']+r['ris_city_code'],'townCode':r['ris_prv_code']+r['ris_city_code']+r['ris_dept_code'],'contest':co['contest_id'],'tvConflict':tvissues,'nccuConflict':nissues,'nccuAvailable':bool(nr),'units':[{ 'key':x,'nameOfficial':name(x),'stats':p[x],'votes':v[x]} for x in kk]})
 print(y,'direct rows',len(dp),len(dv),'town',len(dt),len(dvt),'accepted',len(good),counts,'held',len(bad),C.Counter(x['reason'][0][0] for x in bad.values()),'tv conflict',len(tvConflict),'nccu conflict',len(nccuConflict),flush=True)
 json.dump({'good':good,'bad':bad,'counts':counts,'tvConflict':tvConflict,'nccuConflict':nccuConflict},open(f'{y}-official-preflight.json','w'),ensure_ascii=False,separators=(',',':'))
