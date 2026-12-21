"""Replay 2020 CEC original village returns and split towns against the printed legal schedule."""
import csv,json,sys,collections
from pathlib import Path
root=Path(sys.argv[1]); read=lambda n:json.loads((root/n).read_text())
P=read('assets/history-legislative-2020.json'); Q=read('assets/history-legislative-turnout-2020.json')['ballots']['regional']
T={i['id']:i['name'] for i in read('assets/map-base.json')['towns']}
W=lambda s:set(s.split())
county={'64000':('高雄市','苓雅区','080',[
 '桃源区 那玛夏区 甲仙区 六龟区 杉林区 内门区 旗山区 美浓区 茂林区 阿莲区 田寮区 燕巢区 大树区 大社区','茄萣区 湖内区 路竹区 永安区 冈山区 弥陀区 梓官区 桥头区','楠梓区 左营区','仁武区 鸟松区 大寮区 林园区','三民区 苓雅区','鼓山区 盐埕区 前金区 新兴区 苓雅区','凤山区','旗津区 前镇区 小港区'],{
 '05':W('安祥里 五權里 民主里 五福里 正心里 正道里 文昌里 建軍里'),
 '06':W('博仁里 苓洲里 苓昇里 苓中里 苓雅里 苓東里 城北里 城西里 城東里 意誠里 鼓中里 田西里 人和里 仁政里 廣澤里 美田里 華堂里 日中里 普照里 和煦里 晴朗里 普天里 林富里 林圍里 林安里 光華里 林興里 林華里 林西里 林中里 林泉里 林南里 中正里 尚義里 同慶里 凱旋里 奏捷里 福壽里 福南里 林德里 林貴里 林榮里 英明里 林靖里 朝陽里 福隆里 福祥里 福海里 福康里 福人里 福地里 福居里 福東里 福西里 永康里 正文里 正言里 正大里 正義里 正仁里 衛武里')}),
 '10004':('新竹县','竹北市','010',['新丰乡 湖口乡 新埔镇 芎林乡 关西镇 尖石乡 竹北市','竹东镇 横山乡 宝山乡 北埔乡 峨眉乡 五峰乡 竹北市'],{
 '01':W('尚義里 崇義里 大義里 大眉里 新港里 白地里 麻園里 聯興里 新庄里 溪州里 新國里 新社里'),
 '02':W('泰和里 竹北里 竹義里 新崙里 福德里 竹仁里 文化里 北崙里 興安里 北興里 十興里 中崙里 斗崙里 鹿場里 東興里 東海里 中興里 隘口里 東平里')})}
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
   if tc==splitCode: assert loc in splitDistricts[d];split[d].add(loc)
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
