from pathlib import Path
import zipfile,csv,re,io,json,hashlib,sys
repo=Path(sys.argv[1]).resolve()
BASE=repo/'assets/historical-by-election-returns'
zpath=Path(sys.argv[2]).resolve()
hs=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert hs(zpath)=='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a'
z=zipfile.ZipFile(zpath)
def decode(f):
 b=z.read(f)
 for enc in ('utf-8-sig','cp950','big5hkscs'):
  try:return list(csv.reader(io.StringIO(b.decode(enc))))
  except UnicodeDecodeError:pass
 raise Exception(f)
spec=[
 ('南投縣1','2009-nantou-d1',[326],['魚池鄉']),
 ('2015苗栗縣2','2015-miaoli-d2',[243],['卓蘭鎮']),
 ('2015屏東縣3','2015-pingtung-d3',[63,64,153,160,161,162],['來義鄉','來義鄉','春日鄉','獅子鄉','牡丹鄉','牡丹鄉']),
 ('花蓮縣','2010-hualien',[22,23,29],['花蓮市','花蓮市','花蓮市'])
]
allCases={}
for label,slug,exp,expectedTowns in spec:
 formPath=BASE/(slug+'-legislative.json'); villagePath=BASE/(slug+'-village-results.json')
 form=json.loads(formPath.read_text());village=json.loads(villagePath.read_text())
 parentFolder=next(x.rsplit('/',1)[0] for x in z.namelist() if '立委補選/'+label+'/elbase.csv' in x)
 members=[parentFolder+'/'+f+'.csv' for f in ('elbase','elctks','elprof','elcand')]
 base,ct,profiles,cand=map(decode,members)
 fm={int(r['station']):r for r in form['rows']}
 labels={tuple(r[:5]):r[5].strip() for r in base};assert len(labels)==len(base)
 assert [(int(r[5]),r[6].strip()) for r in sorted(cand,key=lambda r:int(r[5]))]==[(b['number'],b['name']) for b in village['ballotOrder']]
 fields=['valid','invalid','ballots','electorate']; result=[];seen=set()
 for key,name in labels.items():
  if not int(key[4]) or not re.search(r'\s|、|各[里村]',name):continue
  town=labels[(*key[:4],'0000')]
  this=[r for r in profiles if tuple(r[:5])==key]
  sub=[r for r in this if int(r[5])==0];assert len(sub)==1 and len(this)>1
  ids=[int(r[5]) for r in this if int(r[5])]
  candRows=sorted((int(r[6]),int(r[7])) for r in ct if tuple(r[:5])==key and int(r[5])==0)
  assert [a for a,b in candRows]==[b['number'] for b in village['ballotOrder']]
  votes=[b for a,b in candRows];t=dict(zip(fields,map(int,sub[0][6:10])))
  sourced=[fm[i] for i in ids];assert not seen.intersection(ids)
  assert all(town==f['townAsPrinted'] for f in sourced)
  assert [sum(f['ballotVotes'][i] for f in sourced) for i in range(len(votes))]==votes
  assert all(val==sum(f[k] for f in sourced) for k,val in t.items())
  seen.update(ids)
  result.append({'town':town,'printedGroup':name,'sourceKey':list(key),'stations':[r['station'] for r in sourced],'ballotVotes':votes,'turnout':t})
 result.sort(key=lambda r:int(r['stations'][0]));assert sorted(seen)==exp
 assert [r['town'] for r in result]==expectedTowns
 officialScope=next(c for c in json.loads((repo/'assets/history-by-elections.json').read_text())['contests'] if c['id']==village['contestId'])
 actualScope={r['name'] for r in officialScope['town_results']}
 assert set(expectedTowns)<=actualScope
 used={int(ref['id']) for u in village['units'] for ref in u['originalRowReferences']}
 assert not seen.intersection(used)
 allCases[village['contestId']]={'date':village['date'],'office':'legislative','ballot':'regional','nature':'by-election','scope':'official-combined-villages-no-allocation','form8':form['source']['url'],'form8SHA256':form['source']['sha256'],'archive':formPath.name,'archiveSHA256':hs(formPath),'members':[{'file':m,'sha256':hashlib.sha256(z.read(m)).hexdigest()} for m in members],'ballotOrder':village['ballotOrder'],'groups':result}
print([(i,len(d['groups']),len(d['ballotOrder'])) for i,d in allCases.items()])
Path(sys.argv[3]).write_text(json.dumps({'schemaVersion':1,'catalog':'https://data.gov.tw/dataset/13119','archiveSHA256':hs(zpath),'cases':allCases},ensure_ascii=False,separators=(',',':'))+'\n')
