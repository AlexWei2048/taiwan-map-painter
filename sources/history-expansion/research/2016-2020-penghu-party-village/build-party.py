"""Build Penghu 2016/2020 village party returns from CEC village totals; do not join to any boundary."""
import collections,csv,gzip,hashlib,io,json,re,sys,urllib.parse
from pathlib import Path
D=Path(__file__).resolve().parent; FIELDS=('valid_votes','invalid_votes','ballots_cast','registered_voters')
TOWNS={'馬公市':'马公市','湖西鄉':'湖西乡','白沙鄉':'白沙乡','西嶼鄉':'西屿乡','望安鄉':'望安乡','七美鄉':'七美乡'}
SOURCE='https://raw.githubusercontent.com/kiang/db.cec.gov.tw/master/'
for y in map(int,sys.argv[1:] or ['2016','2020']):
 records={}; provenance=[]
 for n in ('elbase','elcand','elprof','elctks'):
  raw=(D/f'{y}-{n}.csv').read_bytes()
  rows=[r for r in csv.reader(io.StringIO(raw.decode('utf-8-sig'))) if n=='elcand' or r[:2]==['10','016']]
  idx=5 if n=='elbase' else 6 if n=='elprof' else 7
  records[n]={tuple(r[:idx]):r for r in rows}
  assert len(records[n])==len(rows)
  scope=f'sources/villages/raw/{y}/penghu-party/{n}.csv.gz'
  dst=D/scope; dst.parent.mkdir(parents=True,exist_ok=True)
  buf=io.StringIO(); csv.writer(buf,lineterminator='\n',quoting=csv.QUOTE_ALL).writerows(rows)
  rawscope=buf.getvalue().encode();dst.write_bytes(gzip.compress(rawscope,mtime=0))
  provenance.append(dict(file=scope,url=SOURCE+urllib.parse.quote(f'voteData/{y}總統立委/不分區政黨/{n}'+('_T4' if y==2016 else '')+'.csv'),sha256=hashlib.sha256(rawscope).hexdigest(),originalSha256=hashlib.sha256(raw).hexdigest(),selection='county 10:016, all original columns; elcand complete',access='record',delivery='county_extract_from_public_archive_of_cec_original_files'))
 base,cs,ps,vs=(records[n] for n in ('elbase','elcand','elprof','elctks'))
 c=[]; units=[]; towns=collections.defaultdict(list); diagnostics={}
 for r in sorted(cs.values(),key=lambda x:int(x[5])):
  no=r[5]; name=r[6]
  c.append(dict(id='00:000:01:'+no,number=no,name=name,party=name,nameOfficial=name,officialElected=None,listBallot=True))
 canon=lambda s:s.translate(str.maketrans(dict(zip('國黨親灣聯華進軍憲綠會無團結時樹樂邊勞眾維動醫縣臺鄉獨禮鴿愛費連線統島','国党亲湾联华进军宪绿会无团结时树乐边劳众维动医县台乡独礼鸽爱费连线统岛'))))
 count=len(c)
 assert [int(a['number']) for a in c]==list(range(1,count+1))
 def vals(k):
  r=ps[k];return [int(vs[k+(a['number'],)][7]) for a in c]+list(map(int,r[6:10]))
 def verify(w):
  assert len(w)==count+4
  assert sum(w[:count])==w[count] and w[count]+w[count+1]==w[count+2]<=w[count+3]
 def sumrows(rows):return [sum(col) for col in zip(*rows)]
 def nm(t,v):return base[t[:2]+('00',t[3],v)][5]
 witness=collections.defaultdict(list)
 for k in ps:
  if k[-1] not in {'0000','0'}:
   assert k[4]!='0000'; witness[k[:5]].append(k)
 pdf, pdfparents, diffs=(json.load(open(D/'pdfproof.json')) if y==2016 else ({},{},[]))
 assert not diffs
 for k in sorted(ps):
  if k[-1] not in {'0000','0'} or k[4]=='0000':continue
  assert k[2]=='01'
  name=nm(k,k[4]); town=nm(k,'0000'); w=vals(k); verify(w)
  sources=witness.pop(k[:5]); assert w==sumrows(vals(i) for i in sources),(y,k)
  rows=[]
  for i in sources:
   no=i[5].zfill(4)
   if y==2016:
    page,tcode,printed,digital,pv=pdf[no]
    assert tcode==k[3] and tuple(digital)==i and pv==vals(i)
    # Explicit source glyph reconciliation is audited separately; do not use it to assign a boundary.
    assert printed==name or (name,printed) in {('嵵裡里','嵵裡里'),('嵵里里','嵵裡里'),('嵵裡里','嵵里里')}, (no,name,printed)
    rows.append(dict(station=no,page=page,printedVillage=printed))
   else: rows.append(dict(station=no,cecKey=':'.join(i)))
  towncode='10016'+k[3]; sourcecode=towncode+k[4]; towns[k[3]].append(w)
  u=dict(id=':'.join(k[:5]),county='澎湖县',countyOfficial='澎湖縣',countyCode='10016',town=TOWNS[town],townOfficial=town,townCode=towncode,name=name,nameOfficial=name,sourceCode=sourcecode,districtCode='01',unitType='village',memberSourceCodes=[sourcecode],statistics=dict(zip(FIELDS,w[count:])),votes=[[a['id'],n] for a,n in zip(c,w)],verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified',sourceStationWitness=rows)
  units.append(u)
 assert len(units)==96 and len(towns)==6 and not witness
 parent=json.load(open(D/f'assets/history-legislative-turnout-{y}.json'))['ballots']['party']
 formal=lambda a:[a[2],a[3],a[1],a[0]]
 zero=next(k[-1] for k in ps if k[:5]==('10','016','00','000','0000'))
 for t, vv in towns.items():
  key=('10','016','01',t,'0000',zero); w=vals(key); verify(w); assert w==sumrows(vv); assert w[count:]==formal(parent['town']['澎湖县'][TOWNS[nm(key,'0000')]])
  if y==2016: assert w==pdfparents[t]
 w=vals(('10','016','00','000','0000',zero));verify(w);assert w==sumrows([sumrows(vv) for vv in towns.values()]);assert w[count:]==formal(parent['county']['澎湖县'])
 if y==2016:assert w==pdfparents['000']
 # Ballot records present in the site's county/town party series must agree, by ballot number.
 p=json.load(open(D/f'assets/history-legislative-{y}.json'))
 for label, ww in [(TOWNS[nm(('10','016','01',t),'0000')],sumrows(vv)) for t,vv in towns.items()]+[('',w)]:
  pr=[r for r in p['rows'] if r.get('electorate')=='party' and r.get('county')=='澎湖县' and (r.get('town') or '')==label and r.get('level')==('town' if label else 'county')]
  if pr:
   assert len(pr)==count
   got={canon(r['party']):r['votes'] for r in pr}; want={canon(a['party']):val for a,val in zip(c,ww)}
   assert got==want,(y,label,got.keys()-want.keys(),want.keys()-got.keys(),[(k,got[k],want[k]) for k in got.keys()&want.keys() if got[k]!=want[k]])
   if not label:
    for a in c: a["name"]=a["party"]=next(r["party"] for r in pr if canon(r["party"])==canon(a["party"]))
 if y==2016:
  orig=D/'party.pdf'; sha=hashlib.sha256(orig.read_bytes()).hexdigest()
  dest=D/'sources/villages/raw/2016/penghu-party/county-commission-form.pdf';dest.write_bytes(orig.read_bytes())
  provenance.append(dict(file=str(dest.relative_to(D)),url='https://web.cec.gov.tw/api/file/e2d75916-1d82-464a-8ffe-b17297a9a46b.pdf',sha256=sha,access='record',delivery='official_original',locator='PDF物理1–2页、逐所114行及六乡市与县小计'))
 verified=dict(nccu=dict(status='not_located',scope='未取得本批逐村票表，不视为确认无资料'),taiwanvotes=dict(status='access_failure',scope='下载请求403，不视为确认无资料'),cec=dict(status='record',delivery='county_pdf_and_digital' if y==2016 else 'public_archive_of_cec_original_files'),decision='采用中选会明确村里小计，逐所只核算见证；六乡市、全县与正式上级结果对账。未主张三源独立一致或当届边界已核。')
 out=dict(schemaVersion=1,year=y,electionDate={2016:'2016-01-16',2020:'2020-01-11'}[y],office='legislative',ballot='party',countyCode='10016',county='澎湖县',candidates=c,units=units,provenance=provenance,verification=verified)
 f=D/f'assets/village-elections/{y}-legislative-party/10016.json';f.parent.mkdir(parents=True,exist_ok=True);f.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
 print(y,len(units),count,96*count,96*4,len(towns)*len(w)+len(w),w)
