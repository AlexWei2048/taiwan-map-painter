"""Replay 2020 CEC original village returns and split towns against the printed legal schedule."""
import csv,json,sys,collections
from pathlib import Path
root=Path(sys.argv[1]); read=lambda n:json.loads((root/n).read_text())
P=read('assets/history-legislative-2020.json'); Q=read('assets/history-legislative-turnout-2020.json')['ballots']['regional']
T={i['id']:i['name'] for i in read('assets/map-base.json')['towns']}
W=lambda s:set(s.split())
county={'68000':('桃园市',None,None,[
 '芦竹区 龟山区 桃园区','大园区 观音区 新屋区 杨梅区','中坜区','桃园区','平镇区 龙潭区','八德区 大溪区 复兴区 中坜区'],None)}
splits={
 '010':('桃园区',{'01':W('汴洲里 春日里 會稽里 大有里 寶山里 大興里 大業里 忠義里 福元里 三元里 青溪里 三民里 萬壽里'),
    '04':W('中路里 同安里 福安里 中寧里 成功里 信光里 福林里 中德里 自強里 南門里 龍山里 大林里 大樹里 中興里 西門里 南埔里 龍安里 文中里 西埔里 南華里 龍岡里 大豐里 文化里 西湖里 建國里 龍祥里 中山里 文昌里 龍鳳里 中平里 文明里 泰山里 豐林里 中正里 北門里 東山里 莊敬里 中成里 北埔里 東門里 朝陽里 寶慶里 中和里 民生里 東埔里 雲林里 中信里 永安里 武陵里 慈文里 中原里 永興里 長安里 新埔里 中埔里 玉山里 長美里 中泰里 光興里 長德里 同德里 明德里 瑞慶里 寶安里 中聖里 龍壽里')}),
 '020':('中坜区',{'03':W('石頭里 青埔里 華愛里 龍昌里 三民里 光明里 信義里 新明里 龍東里 山東里 仁義里 成功里 後寮里 新街里 龍德里 仁福里 自立里 洽溪里 新興里 龍興里 中央里 自治里 振興里 過嶺里 舊明里 內定里 健行里 福德里 中建里 內厝里 至善里 莊敬里 德義里 中原里 內壢里 和平里 復華里 文化里 幸福里 復興里 中榮里 月眉里 忠孝里 普仁里 興和里 中壢里 水尾里 忠義里 普忠里 興南里 五福里 正義里 忠福里 普強里 興國里 五權里 永光里 明德里 普義里 龍平里 永福里 東興里 普慶里 仁美里 永興里 芝芭里 龍岡里 中興里 興平里 龍慈里 自信里 林森里 金華里'),
   '06':W('興仁里 自強里 中正里 中山里 篤行里 仁愛里 仁和里 仁祥里 華勛里 仁德里 中堅里 龍安里')})}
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
