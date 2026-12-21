"""Replay 2020 CEC original village returns and split towns against the printed legal schedule."""
import csv,json,sys,collections
from pathlib import Path
root=Path(sys.argv[1]); read=lambda n:json.loads((root/n).read_text())
P=read('assets/history-legislative-2020.json'); Q=read('assets/history-legislative-turnout-2020.json')['ballots']['regional']
T={i['id']:i['name'] for i in read('assets/map-base.json')['towns']}
W=lambda s:set(s.split())
county={'63000':('台北市',None,None,[
 '北投区 士林区','大同区 士林区','中山区 松山区','内湖区 南港区','万华区 中正区','大安区','信义区 松山区','文山区 中正区'],None)}
splits={
 '110':('士林区',{'01':W('天母里 三玉里 天福里 天祿里 天壽里 天山里 天和里 天玉里 德行里 德華里 忠誠里 蘭雅里 蘭興里'), '02':W('仁勇里 義信里 福林里 福德里 福志里 舊佳里 福佳里 後港里 福中里 前港里 百齡里 承德里 福華里 明勝里 福順里 富光里 葫蘆里 葫東里 社子里 社新里 社園里 永倫里 福安里 富洲里 岩山里 名山里 聖山里 芝山里 東山里 永福里 公館里 新安里 陽明里 菁山里 平等里 溪山里 翠山里 臨溪里')}),
 '010':('松山区',{'03':W('精忠里 東光里 龍田里 東昌里 東勢里 中華里 民有里 民福里 松基里 莊敬里 東榮里 新益里 新東里 介壽里 三民里 富錦里 富泰里 自強里 鵬程里 安平里'),'07':W('慈祐里 吉祥里 新聚里 復盛里 中正里 中崙里 美仁里 吉仁里 敦化里 復源里 復建里 復勢里 福成里')}),
 '050':('中正区',{'05':W('南門里 新營里 龍福里 南福里 愛國里 廈安里 忠勤里 永功里 永昌里 龍興里 龍光里 黎明里 光復里 建國里 東門里 幸福里 梅花里 幸市里 文北里 文祥里 三愛里'),'08':W('水源里 富水里 文盛里 林興里 河堤里 螢圃里 網溪里 板溪里 頂東里 螢雪里')})}
def csvfile(n):return csv.reader(open(n+'.csv',encoding='utf-8-sig'))
names={tuple(r[:5]):r[5] for r in csvfile('elbase')}
stat={tuple(r[:6]):[int(r[i]) for i in (9,8,6,7)] for r in csvfile('elprof')}
votes=collections.defaultdict(dict)
for r in csvfile('elctks'):
 k=tuple(r[:6]); assert r[6] not in votes[k]; votes[k][r[6]]=int(r[7])
add=lambda vals:[sum(x) for x in zip(*vals)]
out={}
for code,(name,splitTown,splitCode,towns,splitDistricts) in county.items():
 ids=[f'{i+1:02}' for i in range(len(towns))]
 expected=dict(zip(ids,map(W,towns))); exact={k:v for k,v in stat.items() if k[:2]==(code[:2],code[2:]) and k[2] in ids}
 strict=[]; seen=collections.defaultdict(set); split=collections.defaultdict(set); field=0; totals=collections.defaultdict(list); ranks={}
 for k,s in exact.items():
  v=votes[k]; assert sum(v.values())==s[2] and s[2]+s[3]==s[1]<=s[0]
  allvals=lambda x:[votes[x][i] for i in sorted(votes[x],key=int)]+exact[x]
  d,tc,vc,pc=k[2:]
  if tc!='000' and vc!='0000' and pc=='0000':
   loc=names[k[:5]]; tid=code+tc; owner=T[tid]; assert owner in expected[d]
   if tc in splits: assert loc in splits[tc][1][d],(k,owner,loc);split[tc,d].add(loc)
   assert add([allvals(x) for x in exact if x[:5]==k[:5] and x[5]!='0000'])==allvals(k)
   strict.append([d,tid,loc,vc,allvals(k),sum(x[:5]==k[:5] and x[5]!='0000' for x in exact)])
  if pc==vc=='0000':
   dtitle=f'{name}第{d}选区'
   if tc=='000':
    assert s==Q['district'][name][str(int(d))]
    cand={r['ballot_number']:r['votes'] for r in P['candidacies'] if r['contest_id']==f'legislative:2020:regional:{name}:{dtitle}'}
    ranks[d]=s
    childs=[x for x in exact if x[:3]==k[:3] and x[3]!='000' and x[4:]==('0000','0000')]
   else:
    t=T[code+tc]; seen[d].add(t); totals[t].append(s)
    cand={r['number']:r['votes'] for r in P['rows'] if r['level']=='town' and r['type']=='legislative' and r['electorate']=='regional' and r['county']==name and r['district']==dtitle and r['town']==t}
    childs=[x for x in exact if x[:4]==k[:4] and x[4]!='0000' and x[5]=='0000']
   assert cand==v and add([allvals(x) for x in childs])==allvals(k),(code,k)
   field+=len(v)+4
 assert dict(seen)==expected and dict(split)=={(tc,d):n for tc,(_,ds) in splits.items() for d,n in ds.items()}
 assert add(ranks.values())==Q['county'][name]
 assert set(totals)==set(Q['town'][name])
 for t,children in totals.items(): assert add(children)==Q['town'][name][t] and len(children)==(2 if t in {n for n,_ in splits.values()} else 1)
 assert len(set((x[1],x[3]) for x in strict))==len(strict)
 out[code]=dict(county=name,villageRows=len(strict),candidateVoteCells=sum(len(x[4])-4 for x in strict),coreStatistics=4*len(strict),independentStoredParentChecks=field+4,districtStatistics=ranks,exactSplitTowns={code+tc:{'name':n,'districts':{d:sorted(vs) for d,vs in ds.items()}} for tc,(n,ds) in splits.items()},differences=[],strictRows=strict)
 print(code,len(strict),out[code]['candidateVoteCells'],field+4,{str(d):len(x) for d,x in split.items()})
Path(sys.argv[2]).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
