import csv,json,collections as C,glob,re
from opencc import OpenCC
cc=OpenCC('t2s');norm=lambda x:cc.convert(str(x)).replace('臺','台').strip()
root='/tmp/islnext/main'
H=json.load(open(root+'/assets/history-local-2005.json'));T=json.load(open(root+'/assets/history-council-town-2005.json'))
cs=C.defaultdict(dict);district={};tv=C.defaultdict(dict)
for x in H['contests']:
 if x['election_id']=='2005-council' and x['election_date']=='2005-12-03':district[(norm(x['county_name']),x['district_number'])]=x
for x in H['candidacies']:cs[x['contest_id']][str(int(x['ballot_number']))]=x
for x in T['contests']:
 for r in x['rows']:tv[(x['contest_id'],norm(r['town']))][str(int(r['ballot_number']))]=r['votes']
fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];stkeys=['votable_population','vote_ticket','valid_ticket','invalid_ticket']
def raw(f):return ([a.strip()for a in x]for x in csv.reader(open('區域-'+f+'.csv',encoding='utf-8-sig')))
key=lambda x:tuple(x[k]for k in ['prv_code','city_code','area_code','dept_code','li_code'])
stat=lambda x:[x[k]for k in stkeys]
base={};stats={};votes=C.defaultdict(dict);direct={};dv=C.defaultdict(dict);counties={}
for x in raw('elbase'):
 k=tuple(x[:5]);base[k]=x[5]
 if x[2:5]==['00','000','0000']:counties[k[:2]]=norm(x[5])
for x in raw('elprof'):
 if int(x[5])==0:stats[tuple(x[:5])]=[int(x[i])for i in (9,8,6,7)]
for x in raw('elctks'):
 if int(x[5])==0:votes[tuple(x[:5])][str(int(x[6]))]=int(x[7])
for f in glob.glob('區域-*-profiles-?.json'):
 for rr in json.load(open(f)).values():
  for x in rr:
   if x['tbox_no']=='0000':direct[key(x)]=x
for f in glob.glob('區域-*-tickets-?.json'):
 for rr in json.load(open(f)).values():
  for x in rr:
   if x['tbox_no']=='0000':dv[key(x)][str(int(x['cand_no']))]=x
CN={'一':1,'二':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10}
def num(d):
 z=re.search(r'第(.+?)选区',norm(d))
 if not z:return 1
 n=z.group(1)
 if n.isdigit():return int(n)
 if len(n)==1:return CN.get(n)
 q=n.split('十')
 if len(q)==2:return (CN.get(q[0],1) if q[0] else 1)*10+(CN.get(q[1],0) if q[1] else 0)
def find(co,d,t,n):
 co=norm(co).replace('台湾省','').replace('福建省','');q=district.get((co,num(d)))
 if not q or not t.startswith(d) or not n.startswith(t):return None
 return (q['contest_id'],norm(t[len(d):])),n[len(t):],q
np=C.defaultdict(lambda:C.defaultdict(set));nv=C.defaultdict(lambda:C.defaultdict(lambda:C.defaultdict(set)));aliases=set()
for r in csv.DictReader(open('nccu-stats.csv',encoding='utf-8-sig')):
 a=find(*[r[x].strip()for x in ['地區別','縣市選區','鄉鎮','里']])
 if not a:continue
 k,n,q=a;z=[r[x].strip()for x in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
 np[k][norm(n)].add(tuple(int(i)if i.isdigit()else None for i in z))
for r in csv.DictReader(open('nccu-votes.csv',encoding='utf-8-sig')):
 a=find(*[r[x].strip()for x in ['地區別','選區','鄉鎮區','里']])
 if not a:continue
 k,n,q=a;v=r['里_得票數'].strip();no=str(int(r['號次']))
 if v.isdigit():nv[k][norm(n)][no].add(int(v))
tvv=C.defaultdict(lambda:C.defaultdict(lambda:C.defaultdict(set)))
for f in glob.glob('縣市議員_2005-06_*.csv'):
 for r in csv.DictReader(open(f,encoding='utf-8-sig')):
  if r['選舉名稱']!='2005年縣市議員選舉' or not r['村里']:continue
  q=district.get((norm(r['縣市']),num(r['選區'])))
  if q:tvv[(q['contest_id'],norm(r['鄉鎮市區']))][norm(r['村里'])][str(int(r['號次']))].add(int(r['得票數']))
good=[];bad=[];cnt=C.Counter();parent={}
for k,townOfficial in base.items():
 if k[2]=='00' or k[3]=='000' or k[4]!='0000':continue
 co=counties.get(k[:2]);q=district.get((co,int(k[2])));town=norm(townOfficial)
 if not q or q['electorate']!='regional':continue
 id=q['contest_id'];t=(id,town);roster=cs[id];r=[]
 a=stats.get(k);v=votes.get(k);d=direct.get(k);dd=dv.get(k,{})
 # For a verified single-town constituency, the original A return and formal
 # whole constituency/town totals control the actual vote scope; preserve D differences.
 districtkey=k[:3]+('000','0000');dp=stats.get(districtkey);vv=votes.get(districtkey,{});ad=direct.get(districtkey);av=dv.get(districtkey,{})
 local=tv.get(t,{})
 if town=='乌坵乡' and co=='金门县' and not local:local=tv.get((id,'乌丘乡'),{})
 formal={n:c['votes']for n,c in roster.items()}
 if dp!=[q[x]for x in fields] or vv!=formal:r.append('formal_district')
 d_bad=not a or not v or not d or stat(d)!=a or {n:x['ticket_num']for n,x in dd.items()}!=v
 town_bad=any((v or {}).get(n,0)!=z for n,z in local.items())or any(local.get(n,0)!=z for n,z in (v or {}).items())
 single=[j for j in base if j[:3]==k[:3] and j[3]!='000'and j[4]=='0000']
 basis='official_D'
 originalD={'fixedProfile':a,'fixedVotes':v,'directProfile':stat(d)if d else None,'directVotes':{n:x['ticket_num']for n,x in dd.items()}}
 if (town_bad or d_bad) and len(single)==1 and single[0]==k and q.get('scope_names')==[town] and dp==[q[x]for x in fields]and vv==formal and local==formal and ad and stat(ad)==dp and {n:x['ticket_num']for n,x in av.items()}==vv:
  a=dp;v=vv;basis='official_A_single_town';d_bad=False;town_bad=False
 if d_bad:r.append('official_D_parent')
 if town_bad:r.append('formal_town')
 children=[j for j in base if j[:4]==k[:4]and j[4]!='0000'];rows=[]
 if not children:r.append('no_village')
 if r:bad.append([co,town,id,r,len(children)]);continue
 for j in children:
  name=base[j];z=stats.get(j);dc=direct.get(j);vt=votes.get(j,{});vt0=dv.get(j,{})
  if not z or not dc or dc['area_name']!=name or stat(dc)!=z or {n:x['ticket_num']for n,x in vt0.items()}!=vt or set(vt)!=set(roster) or min(z)<0 or z[1]!=z[2]+z[3]or z[1]>z[0]or sum(vt.values())!=z[2]:
   r.append(['village_official_or_roster',name]);break
  for n,x in vt0.items():
   c=roster[n]; official=norm(c['candidate_name_official']);original=norm(x['cand_name'])
   if official!=original:
    if x['cand_sex']==('1'if c['gender']=='男'else '2') and int(x['cand_birthyear']or 0)==c.get('birth_year',0) and ('无党籍' if x['party_code']==99 else norm(x['party_name']))==norm(c['party_name']):aliases.add((c['candidacy_id'],x['cand_name'],c['candidate_name_official']))
    else:r.append(['candidate_name_mismatch',name,n,original,official]);break
  pp=np[t].get(norm(name),set());pv=nv[t].get(norm(name),{});pt=tvv[t].get(norm(name),{})
  # Equal source rows only; blank original stats may omit, not contradict exact original CEC.
  def votecompare(p):return not any(len(s)!=1 or next(iter(s))!=vt.get(n) for n,s in p.items())and not any(n not in p and x!=0 for n,x in vt.items())
  if pp and any(any(x is not None and x!=z[i]for i,x in enumerate(z0))for z0 in pp):r.append(['nccu_stat_disagree',name,list(pp),z]);break
  if pv and not votecompare(pv):r.append(['nccu_vote_disagree',name]);break
  if pt and not votecompare(pt):r.append(['TV_vote_disagree',name]);break
  rows.append(dict(key=j,nameOfficial=name,stats=z,votes=vt,nccuStats=bool(pp),nccuVotes=bool(pv),tvVotes=bool(pt),townCode=dc['ris_prv_code']+dc['ris_city_code']+dc['ris_dept_code']))
 if not r:
  sums=[sum(u['stats'][i]for u in rows)for i in range(4)];vs={n:sum(u['votes'][n]for u in rows)for n in roster}
  if sums!=a or any(v.get(n,0)!=z for n,z in vs.items()):r.append('rollup')
 if r:bad.append([co,town,id,r,len(children)]);continue
 cs0=d['ris_prv_code']+d['ris_city_code'];tc=d['ris_prv_code']+d['ris_city_code']+d['ris_dept_code'];assert all(u['townCode']==tc for u in rows)
 good.append(dict(county=co,countyCode=cs0,town=town,townOfficial=townOfficial,townCode=tc,code=k,contestId=id,districtCode=int(k[2]),ballot='regional',units=rows));parent[id+'|'+tc]=dict(town=town,code=k,stats=a,votes=v,basis=basis,originalD=originalD)
for t in good:
 for u in t['units']:
  cnt['groups']+=1;cnt['votes']+=len(u['votes']);cnt['stats']+=4;cnt['NCCU-votes']+=u['nccuVotes'];cnt['NCCU-stats']+=u['nccuStats'];cnt['TV-votes']+=u['tvVotes']
print('good',len(good),cnt,'bad',len(bad),C.Counter(str(x[3][0])[:100]for x in bad),'aliases',len(aliases),flush=True)
json.dump(dict(good=good,bad=bad,parents=parent,aliases=sorted(aliases)),open('/tmp/isl2005single/preflight.json','w'),ensure_ascii=False,separators=(',',':'))
