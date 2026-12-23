import json,hashlib,collections as C
from pathlib import Path as P
read=lambda p:json.load(open(p));sha=lambda p:hashlib.sha256(P(p).read_bytes()).hexdigest()
root=P('candidate');old='assets/village-history/2011-01-01/10016-2008-reference.json';later='assets/village-history/2011-01-01/10016-2012-reference.json';extended='assets/village-history/2011-01-01/10016-huxi-magong-corroborated-reference.json'
a=read(root/old);b=read(root/later);assert sha(root/old)=='58755c157ca9192c3ee83743ce10ddc7f3e0a0098a5890fd63c7adf0514ebf15' and sha(root/later)=='17b00e86c15bbe231cbf367bf2a0d6cb2d32ec1bec7bd0185babd5dea77fb1c2'
by={x['id']:x for x in b};assert all(by[x['id']]['d']==x['d']for x in a)
held={'新復里','復興里','長安里','時裡里','嵵裡里'}
magong=[{**x,'townOfficial':'馬公市'}for x in b if x['townId']=='10016010' and x['nameOfficial']not in held]
huxi=[x for x in a if x['townId']=='10016020']
assert len(magong)==30 and len(huxi)==22 and not set(x['id']for x in magong)&set(x['id']for x in a)
assert all(x['d'].endswith('Z') for x in [*magong,*huxi])
def dump(p,x):p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(x,ensure_ascii=False,separators=(',',':'))+'\n')
dump(root/extended,[*a,*magong]);newhash=sha(root/extended)
m={x['nameOfficial']:x for x in magong};h={x['nameOfficial'].replace('菓葉村','果葉村'):x for x in huxi};origmag=set(m)|{'新復里','復興里','長安里','時裡里'}
result={};total=0
for p in sorted((root/'assets/village-elections').glob('*/10016.json')):
 s=read(p);date=s['electionDate'];version=s['historicalReferenceScope']['version'];maps=s['historicalReferenceScope'].get('unitCodes',{});links={};eligible={}
 for town,shape,expected in [('湖西乡',h,set(h)),('马公市',m,origmag)]:
  u=[x for x in s['units']if x['town']==town];names={x['nameOfficial'].replace('菓葉村','果葉村').replace('嵵裡里','時裡里')for x in u}
  if len(u)!=len(expected)or names!=expected or any(x['unitType']!='village'for x in u):continue
  matches=[]
  for x in u:
   k=x['nameOfficial'].replace('菓葉村','果葉村').replace('嵵裡里','時裡里')
   if k not in shape or x['id']in maps:continue
   f=shape[k];assert f['townId']==x['townCode'].removeprefix('source:');assert f['nameOfficial']==x['nameOfficial'] or (x['nameOfficial'],f['nameOfficial'])==('果葉村','菓葉村')
   links[x['id']]=[f['id'],x['nameOfficial'],x['townCode'],f['nameOfficial'],x['townOfficial']]
   matches.append(x['id'])
  if matches:eligible[town]=len(matches)
 if not links:continue
 assert len(set(z[0]for z in links.values()))==len(links) and not set(z[0]for z in links.values())&set(maps.values())
 ds=p.parent.name;result[ds]={'electionDate':date,'version':version,'scope':s.get('coverageScope'),'units':len(s['units']),'mapCount':len(links),'eligible':eligible,'links':links,'inputSHA256':sha(p),'oldMapCount':len(maps)}
 s['penghuHistoricReferenceSupplement']={'version':'penghu-201101-huxi-magong-reviewed-v1','date':'2011-01-01','unitCodes':{k:v[0]for k,v in links.items()},'sourceScope':'湖西完整22村（果葉／菓葉官方异写）及马公34个原里对应未受2010合并影响的30里；排除新復、復興、長安、時裡。历史参考非当届法定界。'};dump(p,s);total+=len(links)
proof={'schemaVersion':1,'status':'candidate_not_admitted','sourceBase':'1d3ab67879d938ef769f8fb289a163b58d6a1c1b','presidentCandidate':'3e3e77fb6ada01b4539dcd40643780072323f250','sourceEvidence':[{'url':'https://www.huxi.gov.tw/ch/home.jsp?id=15','locator':'轄區範圍，2017-06-14更新，官方22村清单作果葉村','access':'official indexed full text; direct raw HTTP503; no binary SHA claimed'},{'url':'https://www.penghu.gov.tw/phhcc/home.jsp?id=10156','locator':'文化局歷年社區營造點簡介，湖西菓葉村','access':'official indexed full text; direct raw HTTP503'},{'url':'https://www.mkcity.gov.tw/ch/home.jsp?id=150','locator':'馬公行政沿革，1981年34里，2010-02-01新復併入復興、長安','access':'official indexed full text; raw HTTP503'},{'url':'https://www.penghu.gov.tw/Tmakun/ch/home.jsp?id=142','locator':'2024-05-09行政區33里名册，嵵裡里','access':'official indexed full text'}],'geometry':{'date':'2011-01-01','old':old,'oldSHA256':sha(root/old),'source2012':later,'source2012SHA256':sha(root/later),'extended':extended,'extendedSHA256':newhash,'originalGeometriesUnchanged':63,'addedMagongGeometry':30,'exactElectionDayBoundary':False},'heldMagongNames':sorted(held),'datasets':result,'totals':{'newReferenceLinks':total,'datasets':len(result)}}
dump(root/'reports/research-handoffs/20261223-penghu-huxi-magong-reference-supplement/proof.json',proof)
print(proof['totals']);print({k:v['eligible']for k,v in result.items()})
