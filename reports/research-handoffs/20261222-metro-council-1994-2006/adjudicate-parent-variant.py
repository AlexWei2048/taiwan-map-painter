import csv,json,collections as C,re,unicodedata as U
from pathlib import Path
P=Path('/tmp/isl1288/main'); norm=lambda x:re.sub(r'\s+','',U.normalize('NFKC',x or '')).replace('臺','台');cn=['','一','二','三','四','五','六','七','八','九','十','十一','十二','十三','十四','十五','十六','十七','十八']; aliases={'恒安里':'恆安里','糖廍里':'糖部里','廍北里':'部北里','廍南里':'部南里'}; accepted=[];held=[];summary={};parentAdjudications=[]
for y,cycle in [(1994,'1994'),(1998,'1997-98'),(2002,'2001-02'),(2006,'2005-06')]:
 raw=lambda k:list(csv.reader(open(f'{y}-區域-{k}.csv',encoding='utf-8-sig')));base={tuple(x[:5]):x[5]for x in raw('elbase')};st={tuple(x[:5]):[int(x[i])for i in (9,8,6,7)]for x in raw('elprof')if x[5]=='0'};vv=C.defaultdict(dict)
 for x in raw('elctks'):
  if x[5]=='0':vv[tuple(x[:5])][int(x[6])]=int(x[7])
 h=json.load(open(P/f'assets/history-local-{y}.json')); contests={(x['county_name'],x['district_number']):x for x in h['contests'] if x['election_id']==f'{y}-council' and x['county_name']in ['台北市','高雄市'] and x['electorate']=='regional'}; css=C.defaultdict(dict)
 for x in h['candidacies']:css[x['contest_id']][int(x['ballot_number'])]=x
 for city,tc,p,co in [('台北','臺北','01','63000'),('高雄','高雄','02','64000')]:
  ncv=C.defaultdict(dict);ncs={};tv=C.defaultdict(dict); info=C.Counter();cityrows=[];bad=[]
  for x in csv.DictReader(open(f'{y}-{city}-nccu-votes.csv',encoding='utf-8-sig')):
   if x['地區別']=='區域' and x['里_得票數'].strip().isdigit():ncv[norm(x['里'])][int(x['號次'])]=int(x['里_得票數'])
  for x in csv.DictReader(open(f'{y}-{city}-nccu-stats.csv',encoding='utf-8-sig')):
   if x['選舉別']!='區域':continue
   try:ncs[norm(x['里'])]=[int(x[k])for k in ['里_選舉人數','里_投票數','里_有效票數','里_無效票數']]
   except:pass
  for x in csv.DictReader(open(f'縣市議員_{cycle}_{tc}市.csv',encoding='utf-8-sig')):
   if not x['村里'].strip() or not x['得票數'].strip().isdigit():continue
   m=re.search(r'第(\d+)選區',x['選區']);
   if m:tv[int(m[1]),norm(x['鄉鎮市區']),norm(x['村里'])][int(x['號次'])]=int(x['得票數'])
  mayor={};mayor_path=P/f'assets/village-elections/{y}-mayor-regional/{co}.json';mapver=None
  if mayor_path.exists():
   jm=json.load(open(mayor_path));m=jm.get('historicalReferenceScope',{});mapver=m.get('version');mayor={(norm(u['townOfficial']),norm(u['nameOfficial'])):(u,m.get('unitCodes',{}).get(u['id']))for u in jm['units']if u['unitType']=='village'}
  for k,name in base.items():
   if k[0]!=p or k[4]=='0000':continue
   d=int(k[2]);t=base[k[:4]+('0000',)];ct=contests[city+'市',d];ro=css[ct['contest_id']];v=vv[k];s=st[k];nk=norm(city+'市第'+cn[d]+'選區'+t+name);a=ncv.get(nk);b=ncs.get(nk);z=tv.get((d,norm(t),norm(name)));decision='triple_exact';alias=None
   if y==2006 and name in aliases and a is None:
    alias=aliases[name];alt=norm(city+'市第'+cn[d]+'選區'+t+alias);a=ncv.get(alt);b=ncs.get(alt);decision='nccu_name_variant'
   candidates=set(ro);good=False
   if v==a==z and s==b:good=True
   elif a==z and a is not None and set(a)==candidates and all(a.get(n)==val for n,val in v.items()) and s==b and set(v)<set(a):v=a;decision='cec_missing_candidate_rows_nccu_tv_parent';good=True
   elif a==z and a is not None and set(a)==candidates and set(v)==set(a) and all(v[n]==2*a[n]for n in v) and s==b:v=a;decision='cec_double_votes_nccu_tv_parent';good=True
   elif a==z==v and b is not None and s!=b:s=b;decision='cec_swapped_statistics_nccu_parent';good=True
   if not(good and set(v)==candidates and s[0]>=s[1] and s[1]==s[2]+s[3] and sum(v.values())==s[2]):bad.append((k,name,'conflict_or_unclosed',decision));continue
   mrow,code=mayor.get((norm(t),norm(name)),(None,None));
   # Election-day mayor roster as explicit independent name and scope corroboration; no assumed exact boundary.
   if mrow and mrow['statistics'].get('registered_voters')!=s[0]:code=None
   row={'year':y,'county':city+'市','countyCode':co,'key':k,'district':d,'contest':ct['contest_id'],'town':t,'name':name,'stats':s,'votes':v,'decision':decision,'nccuNameVariant':alias,'mayorTownCode':mrow.get('townCode') if mrow else None,'mayorMapCode':code,'mayorMapVersion':mapver if code else None};cityrows.append(row)
  # Verify each fully accepted township and district to official CEC parents; failed whole district is isolated unless partial known.
  badkeys={tuple(x[0][:3])for x in bad};byd=C.defaultdict(list)
  for row in cityrows:byd[tuple(row['key'][:3])].append(row)
  retained=[]
  for dk,rows in byd.items():
   if dk in badkeys:held.extend([{'key':x['key'],'reason':'district contains unresolved row'}for x in rows]);continue
   ct=contests[city+'市',int(dk[2])];ro=css[ct['contest_id']];vsum={n:sum(x['votes'].get(n,0)for x in rows)for n in ro};ss=[sum(x['stats'][i]for x in rows)for i in range(4)];pv=vv[dk+('000','0000')];ps=st[dk+('000','0000')];formv={n:int(x['votes'])for n,x in ro.items()};forms=[ct[k]for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')];
   if vsum!=pv or vsum!=formv or ss!=ps or ss!=forms:
    held.extend([{'key':x['key'],'reason':'district parent failed','sumStats':ss,'parent':ps,'formal':forms,'voteMismatch':[n for n in pv if pv[n]!=vsum.get(n)]}for x in rows]);continue
   # Town subtotal constraints, independent raw and sums.
   byt=C.defaultdict(list)
   for x in rows:byt[tuple(x['key'][:4])].append(x)
   for tk,rs in byt.items():
    tsv={n:sum(x['votes'].get(n,0)for x in rs)for n in ro};tss=[sum(x['stats'][i]for x in rs)for i in range(4)];
    if tsv!=vv[tk+('0000',)] or tss!=st[tk+('0000',)]:
     if (y,city,tk) not in {(1994,'高雄',('02','000','04','007')),(2002,'高雄',('02','000','03','006')),(2002,'高雄',('02','000','05','011'))}:held.extend([{'key':x['key'],'reason':'town subtotal failed'}for x in rs]);continue
     pref=city+'市第'+cn[int(tk[2])]+'選區'+base[tk+('0000',)];nv=C.defaultdict(set);ns=set()
     for q in csv.DictReader(open(f'{y}-{city}-nccu-votes.csv',encoding='utf-8-sig')):
      if q['地區別']=='區域' and norm(q['鄉鎮區'])==norm(pref):nv[int(q['號次'])].add(int(q['鄉鎮區_得票數']))
     for q in csv.DictReader(open(f'{y}-{city}-nccu-stats.csv',encoding='utf-8-sig')):
      if q['選舉別']=='區域' and norm(q['鄉鎮'])==norm(pref):ns.add(tuple(int(q[k])for k in ['鄉鎮_選舉人數','鄉鎮_投票數','鄉鎮_有效票數','鄉鎮_無效票數']))
     assert set(nv)==set(tsv) and all(nv[n]=={tsv[n]}for n in tsv) and ns=={tuple(tss)},(y,tk,nv,ns)
     parentAdjudications.append({'year':y,'county':city+'市','town':base[tk+('0000',)],'key':tk,'rows':len(rs),'cecOriginalStats':st[tk+('0000',)],'cecOriginalVotes':vv[tk+('0000',)],'nccuPrintedTownStats':tss,'nccuPrintedTownVotes':tsv,'formalDistrictTotalsVerified':True,'decision':'CEC村里原件、政大/TaiwanVotes村里及政大明确乡统计，与正式选区闭合；CEC乡父项错值保留不用于总票。'})
    retained.extend(rs)
  for r in retained:info[r['decision']]+=1;info['groups']+=1;info['voteCells']+=len(r['votes']);info['statistics']+=4;info['mapLinks']+=bool(r['mayorMapCode'])
  accepted.extend(retained);held.extend([{'year':y,'county':city,'key':list(k),'name':n,'reason':reason,'decision':d}for k,n,reason,d in bad]);summary[f'{y}-{city}']=dict(info);print(y,city,dict(info),'held',len(cityrows)+len(bad)-len(retained),flush=True)
json.dump({'summary':summary,'accepted':accepted,'held':held,'parentAdjudications':parentAdjudications},open('adjudication-resolved.json','w'),ensure_ascii=False,indent=2)
print('total',len(accepted),sum(len(x['votes'])for x in accepted),len(held),sum(bool(x['mayorMapCode'])for x in accepted))
