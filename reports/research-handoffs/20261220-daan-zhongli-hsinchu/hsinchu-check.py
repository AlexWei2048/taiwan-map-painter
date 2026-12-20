import zipfile,csv,io,json,collections,hashlib,sys
from pathlib import Path
z=zipfile.ZipFile(sys.argv[2])
def read(folder,f):
 path=next(n for n in z.namelist() if folder+'/'+f+'.csv' in n)
 data=z.read(path)
 return list(csv.reader(io.StringIO(data.decode('utf-8-sig')))),hashlib.sha256(data).hexdigest()
p=Path(sys.argv[1])/'assets/historical-by-election-returns'
a=json.load(open(p/'2010-hsinchu-county-legislative.json'))
prior=json.load(open(sys.argv[3]))
folder='立委補選/2010新竹縣';base,bb=read(folder,'elbase');pr,pb=read(folder,'elprof');ct,cb=read(folder,'elctks');ca,ab=read(folder,'elcand');old,ob=read('20091205-縣市長縣市議員及鄉鎮長/縣市長','elbase')
bm={tuple(r[:5]):r[-1].strip() for r in base}
old={tuple(x.strip("'") for x in r[:5]):r[-1].strip() for r in old}
label=lambda k:bm[(*k[:4],'0000')]
norm=lambda x:x.replace('臺','台')
raw={int(r['station']):r for r in a['rows']}
ballot=sorted([(int(r[5]),r[6].strip()) for r in ca]);assert ballot==[(b['number'],b['name']) for b in a['ballotOrder']]
cv=collections.defaultdict(dict)
for r in ct:
 k,s=tuple(r[:5]),int(r[5])
 assert int(r[6]) not in cv[k,s]
 cv[k,s][int(r[6])]=int(r[7])
groups={}
used=set();f=['valid','invalid','ballots','electorate']; dif=[]
for r in pr:
 k,s=tuple(r[:5]),int(r[5]);t=dict(zip(f,map(int,r[6:10])))
 if not int(k[-1]):continue
 votes=[cv[k,s].get(n) for n,_ in ballot]
 assert None not in votes,(k,s,cv[k,s])
 x=groups.setdefault(k,{"town":label(k),"labelAsDatabase":bm[k],"subtotal":None,"stations":[],"values":[0,0],"stat":dict.fromkeys(f,0)})
 if not s:
  assert x['subtotal'] is None
  x['subtotal']=(votes,t)
 else:
  assert s in raw and s not in used
  used.add(s);g=raw[s]
  assert g['ballotVotes']==votes and all(g[i]==t[i] for i in f) and norm(g['townAsPrinted'])==norm(label(k)),(s,g,r,votes,t)
  x['stations'].append((s,g['pdfPage'],g['villageLabelAsPrinted']))
  x['values']=[a+b for a,b in zip(x['values'],votes)]
  for i in f:x['stat'][i]+=t[i]
assert len(used)==len(raw)==345
for k,x in groups.items():
 assert x['subtotal']==(x['values'],x['stat'])
 name=x['labelAsDatabase']
 if re_has:=any(0xe000 <= ord(v) <= 0xf8ff for v in name):
  oldK=('03','004',*k[2:])
  assert norm(old[(*oldK[:4],'0000')])==norm(x['town'])
  name=old[oldK];assert not any(0xe000<=ord(v)<=0xf8ff for v in name)
  print('contemporaneous code',k,x['town'],name,x['stations'],x['values'],x['stat'])
 x['resolvedName']=name
 by={g[2] for g in x['stations']}
 if by!={name}:dif.append((k,x['town'],name,sorted(by)))
key=lambda t,v:(norm(t),norm(v))
held={'竹東鎮','北埔鄉'}
holder={key(d['town'],d['resolvedName']):d for d in groups.values() if d['town'] in held}
assert len(holder)==sum(d['town'] in held for d in groups.values())
oldSet={key(d['townNameAsPrinted'],d['villageNameAsPrinted']):d for d in prior['units']}
assert len(oldSet)==len(prior['units']) and not oldSet.keys()&holder.keys()
skip={( "竹東鎮","上舘里"),("竹東鎮","鷄林里"),("北埔鄉","水磜村")}
safe={k:d for k,d in holder.items() if k not in skip}
assert all({norm(s[2]) for s in d['stations']}=={norm(d['resolvedName'])} for d in safe.values())
totals={t:{**{f:sum(d['stat'][f] for d in holder.values() if d['town']==t) for f in f},'v':[sum(d['values'][i] for d in holder.values() if d['town']==t) for i in range(2)]} for t in held}
print('old safe',len(oldSet),'held official',len(holder),'strict exact ready',len(safe),'extra votes/stats',2*len(safe),4*len(safe),'isolate',skip)
print('town upper totals',totals)
print('exception labels', [d for d in dif if d[1] in held])
Path(sys.argv[4]).write_text(json.dumps({"originalFolderMembers":{"elbase":bb,"elctks":cb,"elprof":pb,"elcand":ab,"contemporaneousElbase":ob},"sources":a['source'],"villageGroups":[{"code":list(k),**x} for k,x in groups.items()],"originalLabelDifferences":dif,"summary":{"officialHeldGroups":len(holder),"prior":len(oldSet),"newProposed":len(safe),"isolated":sorted(skip),"upperTotals":totals}},ensure_ascii=False,indent=2)+'\n')
