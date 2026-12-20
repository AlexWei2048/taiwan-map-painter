from pathlib import Path
import hashlib, json, re, sys
root=Path(sys.argv[1])  # Directory with official PDFs/text, two RIS snapshots and the NLSC historical layer index.
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def gitsha(p):
 b=p.read_bytes();return hashlib.sha1(f'blob {len(b)}\0'.encode()+b).hexdigest()
returns=Path('assets/historical-by-election-returns/2019-taipei-d2-village-results.json')
d=json.loads(returns.read_text())
assert sha(root/'taipei.pdf')=='6ead00b8213798ff8012c4be7f1c59f409234dd88624bd2f23d651d0bd51954a'
assert sha(root/'201806.txt')=='83907ab984d341b5a651c7b36784100897bfb85583fdf6c836172371ecca7f71'
assert sha(root/'202003.txt')=='223d18a0aa3fcf2a6c91da7caac8fa944da471a43d4ca6020270ef65ca49059f'
assert d['contestId']=='by:legislative:2019-01-27:台北市:2' and len(d['units'])==63
pages=[(i,p) for i,p in enumerate((root/'taipei.txt').read_text().split('\f'),1) if '臺北市第2選舉區範圍' in p]
assert len(pages)==1
page, txt=pages[0]
section=txt.split('臺北市第2選舉區範圍')[1].split('三、選舉人投票應注意事項')[0]
assert '大同區─全區' in section
legal=set()
for ln in section.splitlines():
 lead=ln.split(chr(7))[0].strip().split('等38里')[0].split('  ')[0]
 if re.fullmatch(r'[\u3400-\u9fff、]+里、?',lead):
  legal.update(lead.rstrip('、').split('、'))
assert len(legal)==38, legal
versions=[('201806','https://www.ris.gov.tw/documents/data/5/1/d42f0138-0cce-44bb-a1ae-7dd5bf6c05ba.txt'),('202003','https://www.ris.gov.tw/documents/data/5/1/10903VillageUTF8.txt')]
def code_rows(version,t):
 return {v:(c,i) for i,line in enumerate((root/(version+'.txt')).read_text(encoding='utf-8-sig').splitlines(),1) if len(record:=line.strip().split(','))==3 for c,town,v in [record] if town==t}
prefixes={'大同區':'63000060','士林區':'63000110'}
old={town:code_rows('201806',prefix) for town,prefix in prefixes.items()}
new={town:code_rows('202003',prefix) for town,prefix in prefixes.items()}
assert set(old['大同區'])==set(new['大同區'])=={r['villageNameAsPrinted'] for r in d['units'] if r['townNameAsPrinted']=='大同區'}
assert legal=={r['villageNameAsPrinted'] for r in d['units'] if r['townNameAsPrinted']=='士林區'}
pointers={}
for f in sorted(Path('assets').glob('map-villages-[1-5].json')):
 for row in json.loads(f.read_text()):
  c=row['id']
  if c[:8] in prefixes.values():
   assert c not in pointers and row.get('d')
   pointers[c]=str(f)
rows=[]
for r in d['units']:
 t,n=r['townNameAsPrinted'],r['villageNameAsPrinted']
 c,b=old[t][n];c2,a=new[t][n]
 assert c==c2 and c[:8]==prefixes[t] and c in pointers
 rows.append({'townNameAsPrinted':t,'villageNameAsPrinted':n,'townCode':prefixes[t],'villageCode':c,'sourceLines':[b,a],'referenceGeometryAsset':pointers[c]})
assert len({r['villageCode'] for r in rows})==63
result={'schemaVersion':1,'electionDate':d['date'],'contestId':d['contestId'],'ballot':'regional','legalScopeEvidence':{'url':'https://web.cec.gov.tw/api/file/3bc24a52-0d29-49d3-bf87-959f5437c222.pdf','pdfPage':page,'sha256':sha(root/'taipei.pdf'),'datongAll':True,'shilinNamedCount':len(legal)},'returns':{'path':str(returns),'blob':gitsha(returns)},'codebookBrackets':[{'version':v,'url':u,'sha256':sha(root/(v+'.txt'))} for v,u in versions],'candidateJoin':rows,'scopeIsVerified':True,'matchingCodeCount':63,'referencePathsOnly':True,'geometryCertified':False,'mapRenderable':False,'geometryCandidate':{'catalog':'https://data.gov.tw/dataset/130549','vectorVersion':'2018-11-30','currentLink':'https://www.land.moi.gov.tw/chhtml/content/68?mcid=3224&qitem=1','note':'选前目录版；须取得真实矢量、复核2018-11-30至选举日内变更记录、验证几何、再用于着色；已有参考图形不得替代。'}}
out=Path('reports/research-handoffs/20261220-2019-taipei-d2-bracketed-map-join.json')
if (root/'layers.html').is_file():
 text=(root/'layers.html').read_text(encoding='utf-8-sig')
 relevant=['Village201810','Village201907']
 assert all(x+'_doc' in text for x in relevant)
 result['geometryCandidate']['nlscHistoricalBrowser']={
  'url':'https://maps.nlsc.gov.tw/pro/013_42_layer.html',
  'sha256':sha(root/'layers.html'),
  'datedLayerIds':relevant,
  'note':'两版夹住选举日，其公开变动摘要未列台北；摘要不等于完整的两区边界变更记录，也未取得可核验矢量。'}
out.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
print('legalPDFPage',page,'join',len(rows),'referenceAssets',sorted({r['referenceGeometryAsset'] for r in rows}),'fingerprints',[v['sha256'] for v in result['codebookBrackets']])
