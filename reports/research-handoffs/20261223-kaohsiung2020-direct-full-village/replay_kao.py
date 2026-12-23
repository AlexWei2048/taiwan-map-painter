import json,re,collections as C,hashlib,pathlib
R=lambda p:json.load(open(p));sha=lambda p:hashlib.sha256(pathlib.Path(p).read_bytes()).hexdigest()
assert sha('report.pdf')=='6a9b9493ef5ab39d4af48456a75330d4054027cb98c90d8a94ce5b94098f6d81'
pages=open('report.txt').read().split('\f');r=re.compile(r'^\s*(.*?)\s+(\d{4})\s+((?:[\d,]+\s+){10})(\d{1,3}\.\d{2}|-)\s*$');q=re.compile(r'^\s*([\u3400-\u9fff]+區)\s+((?:[\d,]+\s+){10})(\d{1,3}\.\d{2}|-)\s*$')
records={};district={};town=None
for page in range(406,471):
 for line in pages[page-1].splitlines():
  if m:=q.fullmatch(line):town=m[1];district[town]=[int(x.replace(',','')) for x in m[2].split()]
  elif m:=r.fullmatch(line):
   label,n,fields=m[1],int(m[2]),[int(x.replace(',','')) for x in m[3].split()];assert n not in records and town
   x,y,z,valid,invalid,cast,unvoted,issued,unused,eligible=fields
   assert x+y+z==valid and valid+invalid==cast and cast+unvoted==issued and eligible==issued+unused
   records[n]=(page,town,label,[x,y,z,valid,invalid,cast,eligible])
assert sorted(records)==list(range(1,1824)) and len(district)==38
def rows(p):return [x for a in R(p).values()for x in a]
key=lambda x:tuple(x[k]for k in ['prv_code','city_code','area_code','dept_code','li_code','tbox_no'])
stat=lambda p:[p[k]for k in ['valid_ticket','invalid_ticket','vote_ticket','votable_population']]
P={}
for g in ['D','L','T']:
 ps={key(x):x for x in rows('profiles-'+g+'-64.json')};vs=C.defaultdict(dict)
 for x in rows('tickets-'+g+'-64.json'):
  k=key(x);no=x['cand_no'];assert no not in vs[k] and x['cand_name']==['陳其邁','吳益政','李眉蓁'][no-1];vs[k][no]=x['ticket_num']
 assert set(ps)==set(vs) and all(set(v)=={1,2,3}for v in vs.values())
 for k,p in ps.items():assert sum(vs[k].values())==p['valid_ticket'] and p['valid_ticket']+p['invalid_ticket']==p['vote_ticket']<=p['votable_population']
 P[g]=(ps,vs)
print([(g,len(v[0]))for g,v in P.items()])
D,Dv=P['D'];L,Lv=P['L'];T,Tv=P['T']
assert len(L)==891 and len(D)==38 and len(T)==1823
formal=next(x for x in R('by.json')['contests']if x['id']=='by:mayor:2020-08-15:高雄市:all')
formal_t={x['code']:x for x in formal['town_results']}
parent={k[3]:p['area_name'] for k,p in D.items()}
assert set(parent)==set(formal_t)
sta=C.defaultdict(list);diff=[]
for k,p in T.items():
 i=int(k[-1]);rp,t,n,a=records[i];v=[Tv[k][j]for j in [1,2,3]]+stat(p)
 assert v==a,(i,v,a)
 assert parent[k[3]]==t,(i,t,parent[k[3]])
 lk=(*k[:5],'0000');assert lk in L
 if n!=L[lk]['area_name']:diff.append([i,t,n,L[lk]['area_name']])
 sta[lk].append({'id':i,'pdfPage':rp,'printedName':n,'values':v})
for k,p in D.items():
 f=formal_t[k[3]];v=[Dv[k][i]for i in [1,2,3]]+stat(p)
 assert v==[x['votes']for x in f['candidates']]+[f['turnout'][i]for i in ['valid','invalid','ballots','electorate']]
 assert v==[district[p['area_name']][i] for i in [0,1,2,3,4,5,9]]
 assert v==[sum(([Lv[k2][j]for j in [1,2,3]]+stat(p2))[i]for k2,p2 in L.items()if k2[3]==k[3])for i in range(7)]
total=[sum([Lv[k][i]for i in [1,2,3]][j] if j<3 else stat(p)[j-3] for k,p in L.items())for j in range(7)]
assert total==[x['votes']for x in formal['candidates']]+[formal['turnout'][i]for i in ['valid','invalid','ballots','electorate']]
for k,p in L.items():
 v=[Lv[k][i]for i in [1,2,3]]+stat(p)
 assert v==[sum(x['values'][i]for x in sta[k])for i in range(7)],(k,v)
print('all direct-village, station PDF and district totals match', total,'lanes', len(diff),diff[:30])
old=R('base.json');bmap={u['villageOfficialCode']:u for u in old['units']};out=[];seen=set();mismatch=[]
for k,p in L.items():
 town=parent[k[3]];v=[Lv[k][i]for i in [1,2,3]]+stat(p);n=p['area_name'];prefix=p['ris_prv_code']+p['ris_city_code']+p['ris_dept_code'];gid=prefix+k[4];assert len(gid)==12 # CEC reporting_code 4 digits; not official village GIS suffix yet
 out.append({'town':town,'name':n,'sourceKey':':'.join(k[:5]),'townCode':prefix,'values':v,'stationRows':sta[k]})
json.dump({'data':out,'total':total,'stationLabelDifferences':diff},open('direct-verified.json','w'),ensure_ascii=False,separators=(',',':'))
