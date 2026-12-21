"""Replay 2020 CEC original village returns and split towns against the printed legal schedule."""
import csv,json,sys,collections
from pathlib import Path
root=Path(sys.argv[1]); read=lambda n:json.loads((root/n).read_text())
P=read('assets/history-legislative-2020.json'); Q=read('assets/history-legislative-turnout-2020.json')['ballots']['regional']
T={i['id']:i['name'] for i in read('assets/map-base.json')['towns']}
W=lambda s:set(s.split())
county={'67000':('台南市','东区','320',[
 '后壁区 白河区 北门区 学甲区 盐水区 新营区 柳营区 东山区 将军区 下营区 六甲区',
 '七股区 佳里区 麻豆区 官田区 善化区 大内区 玉井区 楠西区 西港区 安定区 山上区 左镇区 南化区',
 '安南区 北区','新市区 永康区 新化区','安平区 中西区 南区 东区','仁德区 归仁区 关庙区 龙崎区 东区'],{
 '05':W('成大里 大學里 圍下里 東門里 中西里 東安里 大同里 泉南里 龍山里 路東里 忠孝里 德光里 崇信里 大德里 崇學里 大福里'),
 '06':W('小東里 莊敬里 後甲里 東明里 東光里 崇誨里 裕農里 富強里 東聖里 南聖里 衛國里 新東里 富裕里 關聖里 自強里 文聖里 復興里 裕聖里 虎尾里 崇善里 和平里 崇德里 崇明里 崇成里 崇文里 仁和里 德高里 東智里 大智里')})}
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
   if tc==splitCode: assert loc in splitDistricts[d],(k,owner,loc);split[d].add(loc)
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
 assert dict(seen)==expected and dict(split)==splitDistricts
 assert add(ranks.values())==Q['county'][name]
 assert set(totals)==set(Q['town'][name])
 for t,children in totals.items(): assert add(children)==Q['town'][name][t] and len(children)==(2 if t==splitTown else 1)
 assert len(set((x[1],x[3]) for x in strict))==len(strict)
 out[code]=dict(county=name,villageRows=len(strict),candidateVoteCells=sum(len(x[4])-4 for x in strict),coreStatistics=4*len(strict),independentStoredParentChecks=field+4,districtStatistics=ranks,exactSplitTown={'code':code+splitCode,'name':splitTown,'districts':{d:sorted(x) for d,x in split.items()}},differences=[],strictRows=strict)
 print(code,len(strict),out[code]['candidateVoteCells'],field+4,{d:len(x) for d,x in split.items()})
Path(sys.argv[2]).write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
