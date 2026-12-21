"""Transcribe 2020 CEC district membership; join district IDs, never geometry."""
import collections, hashlib, json, pathlib, re, subprocess, sys
if len(sys.argv)!=4:raise SystemExit("usage: replay-2020-national-scope.py CEC_PDF SITE_MAP OUTPUT")
p,m,o=map(pathlib.Path,sys.argv[1:])
fp=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
sourceSha='64ca7a6aeef4887d23385009a45285dbaa7a9f24b8b1b9a6442c07a95a0c888f'
shapeSha='b77815d7d1d12dfd8406e2e42cc7ce539236dae0711b4cc4cc36dcb55a4fb7f1'
assert fp(p)==sourceSha and fp(m)==shapeSha
text=subprocess.check_output(['pdftotext','-layout',str(p),'-'],text=True,encoding='utf8')
countyNames=dict(zip("臺北市 新北市 桃園市 臺中市 臺南市 高雄市 新竹縣 苗栗縣 彰化縣 南投縣 雲林縣 嘉義縣 屏東縣 宜蘭縣 花蓮縣 臺東縣 澎湖縣 基隆市 新竹市 嘉義市 金門縣 連江縣".split(),"台北市 新北市 桃园市 台中市 台南市 高雄市 新竹县 苗栗县 彰化县 南投县 云林县 嘉义县 屏东县 宜兰县 花莲县 台东县 澎湖县 基隆市 新竹市 嘉义市 金门县 连江县".split()))
expected=dict(zip(countyNames,[8,12,6,8,6,8,2,2,4,2,2,2,2]+[1]*9))
regions=json.loads(m.read_text())['legislative']
shapeId={(f['county'],int(f['number'])):f['id'] for f in regions}
assert len(shapeId)==len(regions)==73
records=[]; pending=None; county=None; started=False; ended=False
def flush():
 global pending
 if pending is None:return
 co,n,b,pages=pending
 main,sep,tail=b.partition('－');whole=[];cut=None
 if sep:
  a=main.split('、'); whole=a[:-1]; parent=a[-1]
  matches=re.fullmatch(r'(.+)等([0-9]+)里。',tail)
  assert matches,(co,n,b)
  units=matches[1].split('、')
  assert len(set(units))==len(units)==int(matches[2]),(co,n,matches[2],len(units))
  assert all(x.endswith('里') for x in units)
  assert re.fullmatch(r'[\u3400-\u9fff]{1,8}[區市鄉鎮]',parent)
  cut={'parent':parent,'villages':units,'countAsPrinted':int(matches[2])}
 elif expected[co]==1:
  assert b==co
 else: whole=b.rstrip('。').split('、')
 assert all(re.fullmatch(r'[\u3400-\u9fff]{1,10}[區市鄉鎮]',x) for x in whole),(co,n,whole)
 k=(countyNames[co],n)
 records.append(dict(countyOfficial=co,countySite=k[0],district=n,seats=1,siteDistrictId=shapeId[k],printedPages=sorted(set(pages)),printedText=b,wholeMunicipalities=whole,splitMunicipality=cut,wholeCounty=expected[co]==1))
 pending=None
for pageno,page in enumerate(text.split('\f'),1):
 if ended:break
 for line in page.splitlines():
  s=re.sub(r'\s+','',line)
  if not started:
   if s.startswith('（一）區域選出立法委員73人'): started=True
   continue
  if s.startswith('（二）原住民選出立法委員'):
   flush();ended=True;break
  if not s or s.isdigit() or s.startswith('選舉區名額') or s=='人':continue
  heading=re.fullmatch(r'([\u3400-\u9fff]{3})計(\d+)人?',s)
  if heading:
   flush();county=heading[1];assert int(heading[2])==expected[county];continue
  one=re.fullmatch(r'([\u3400-\u9fff]{3})選舉區：([\u3400-\u9fff]{3})1',s)
  if one:
   flush();assert one[1]==one[2] and expected[one[1]]==1
   pending=(one[1],1,one[2],[pageno]);flush();continue
  multi=re.fullmatch(r'第(\d+)選舉區：1人?',s)
  if multi:
   flush();pending=(county,int(multi[1]),'',[pageno]);continue
  assert pending is not None,(pageno,s)
  co,n,b,pages=pending;pending=(co,n,b+s,pages+[pageno])
assert started and ended and len(records)==73
assert collections.Counter(x['countyOfficial'] for x in records)==expected
assert len({x['siteDistrictId'] for x in records})==73
splits=[x for x in records if x['splitMunicipality']]
byParent=collections.defaultdict(set)
for x in splits:
 s=x['splitMunicipality'];key=(x['countyOfficial'],s['parent'])
 assert not (byParent[key]&set(s['villages'])),key
 byParent[key].update(s['villages'])
metrics=dict(regionalDistricts=len(records),counties=len(expected),wholeCountyDistricts=sum(x['wholeCounty'] for x in records),splitDistricts=len(splits),distinctSplitMunicipalities=len(byParent),listedVillages=sum(s['splitMunicipality']['countAsPrinted'] for s in splits))
assert len(splits)==24 and len(byParent)==12
out=dict(schemaVersion=1,electionDate='2020-01-11',ballot='regional',notice='1083150480',sourceURL='https://web.cec.gov.tw/api/file/7cd04cb7-f961-48b3-a62d-44241fec9b38.pdf',sourceSha256=sourceSha,siteDistrictKeySourceSha256=shapeSha,geometryVerified=False,metrics=metrics,districts=records)
o.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print(metrics)
