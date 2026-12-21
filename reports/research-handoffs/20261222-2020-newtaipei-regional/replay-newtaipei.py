"""Replay 2020 CEC original village returns and split towns against the printed legal schedule."""
import csv,json,sys,collections
from pathlib import Path
root=Path(sys.argv[1]); read=lambda n:json.loads((root/n).read_text())
P=read('assets/history-legislative-2020.json'); Q=read('assets/history-legislative-turnout-2020.json')['ballots']['regional']
T={i['id']:i['name'] for i in read('assets/map-base.json')['towns']}
W=lambda s:set(s.split())
county={'65000':('新北市',None,None,[
 '石门区 三芝区 淡水区 八里区 林口区 泰山区','五股区 芦洲区 三重区','三重区','新庄区','树林区 莺歌区 新庄区','板桥区','板桥区','中和区','永和区 中和区','土城区 三峡区','新店区 深坑区 石碇区 坪林区 乌来区','金山区 万里区 汐止区 平溪区 瑞芳区 双溪区 贡寮区'],None)}
splits={
'020':('三重区',{'02':W('富貴里 碧華里 仁華里 永清里 永順里 富福里 慈化里 慈惠里 慈愛里 永福里 慈生里 慈福里 慈祐里 富華里 五華里 五福里'), '03':W('二重里 三民里 三安里 大同里 大安里 大有里 大園里 大德里 中山里 中央里 中正里 中民里 中興里 五谷里 五常里 五順里 仁忠里 仁義里 仁德里 介壽里 六合里 六福里 文化里 平和里 正安里 正義里 正德里 民生里 永吉里 永安里 永春里 永盛里 永發里 永德里 永興里 永豐里 永煇里 田中里 田心里 田安里 立德里 光正里 光田里 光明里 光華里 光陽里 光榮里 光輝里 吉利里 同安里 同慶里 安慶里 成功里 自強里 秀江里 谷王里 尚德里 幸福里 忠孝里 承德里 長元里 長生里 長安里 長江里 長泰里 長福里 信安里 厚德里 奕壽里 重明里 重陽里 重新里 國隆里 培德里 崇德里 清和里 頂崁里 博愛里 菜寮里 開元里 順德里 溪美里 瑞德里 萬壽里 過田里 福民里 福田里 福安里 福利里 福星里 福祉里 福隆里 福德里 福樂里 維德里 德厚里 錦田里 錦安里 錦江里 錦通里 龍門里 龍濱里 雙園里')}),
'050':('新庄区',{'04':W('中平里 中全里 中宏里 中和里 中信里 中美里 中原里 中泰里 中港里 中華里 中隆里 中誠里 丹鳳里 仁愛里 仁義里 化成里 文明里 文聖里 文德里 文衡里 民全里 立人里 立功里 立廷里 立志里 立言里 立泰里 立基里 立德里 昌明里 全安里 全泰里 合鳳里 自立里 自信里 自強里 和平里 幸福里 忠孝里 昌平里 昌信里 昌隆里 信義里 建安里 建福里 後港里 後德里 思源里 思賢里 恆安里 泰豐里 海山里 國泰里 祥鳳里 富民里 富國里 萬安里 裕民里 榮和里 福基里 福興里 福營里 興漢里 頭前里 龍安里 龍福里 龍鳳里 營盤里 豐年里 雙鳳里 瓊林里 四維里 成德里 八德里 南港里'),'05':W('民安里 民有里 民本里 光明里 光正里 光榮里 光和里 光華里 西盛里')}),
'010':('板桥区',{'06':W('中正里 仁翠里 介壽里 公館里 文化里 文聖里 文翠里 文德里 民安里 民權里 永安里 光華里 光榮里 吉翠里 江翠里 百壽里 自立里 自強里 宏翠里 赤松里 幸福里 忠誠里 忠翠里 明翠里 松柏里 松翠里 社後里 金華里 青翠里 建國里 柏翠里 流芳里 香社里 香雅里 留侯里 純翠里 國光里 埤墘里 莒光里 莊敬里 嵐翠里 朝陽里 港尾里 港嘴里 港德里 華江里 華翠里 陽明里 黃石里 新民里 新生里 新埔里 新海里 新翠里 新興里 漢生里 滿翠里 福翠里 德翠里 龍翠里 聯翠里 懷翠里 挹秀里 湳興里 溪頭里'),
 '07':W('九如里 大安里 大豐里 大觀里 中山里 五權里 仁愛里 正泰里 民生里 民族里 玉光里 光仁里 光復里 成和里 西安里 和平里 居仁里 東丘里 東安里 長安里 長壽里 信義里 後埔里 重慶里 香丘里 埔墘里 振興里 振義里 海山里 浮洲里 國泰里 堂春里 崑崙里 深丘里 富貴里 復興里 景星里 華中里 華東里 華貴里 華福里 華德里 華興里 鄉雲里 溪北里 溪洲里 溪福里 僑中里 福丘里 福安里 福星里 福祿里 福壽里 福德里 聚安里 廣新里 廣福里 廣德里 龍安里 雙玉里 歡園里')}),
'030':('中和区',{'08':W('力行里 中山里 中正里 中原里 中興里 仁和里 內南里 文元里 外南里 平河里 正行里 正南里 民生里 民安里 民有里 民享里 瓦磘里 吉興里 安穗里 灰磘里 自強里 佳和里 和興里 忠孝里 明德里 明穗里 枋寮里 東南里 信和里 冠穗里 南山里 建和里 員山里 員富里 國光里 國華里 崇南里 清穗里 連和里 連城里 頂南里 復興里 景文里 景平里 景本里 景安里 景南里 景新里 景福里 華南里 華新里 新南里 瑞穗里 嘉新里 嘉慶里 嘉穗里 壽南里 壽德里 漳和里 碧河里 福和里 福南里 福美里 福真里 福祥里 福善里 廟美里 德行里 德穗里 橫路里 積穗里 興南里 錦中里 錦和里 錦昌里 錦盛里'),
 '09':W('泰安里 安平里 中安里 安樂里 宜安里 安順里 安和里 秀明里 秀仁里 秀山里 秀福里 秀義里 秀景里 秀水里 秀士里 秀成里 秀峰里')})}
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
   if tc in splits:
    n=loc
    if (d,tc,vc,loc)==('06','010','0021','公舘里'):n='公館里'
    assert n in splits[tc][1][d],(k,owner,loc)
    split[tc,d].add(n)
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
