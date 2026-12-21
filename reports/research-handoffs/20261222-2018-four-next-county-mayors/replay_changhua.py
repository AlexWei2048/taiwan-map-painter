from pathlib import Path
import csv,json,hashlib,re,pdfplumber,unicodedata
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert h('Changhua-roster.pdf')=='827d4b1ce1bea61c8f6ad1a1973d4095744a19498d1dbc5696eba028284e3805'
def data(f):
 with open(f+'.csv',encoding='utf-8-sig') as fd:
  return [r for rr in csv.reader(fd) if (r:=[x.lstrip("'") for x in rr])[:3]==['10','007','00']]
N={tuple(r[:5]):r[5] for r in data('elbase')}
V={int(r[5]):[N[tuple(r[:4]+['0000'])],N[tuple(r[:5])]] for r in data('elprof') if r[5]!='0'}
result={}
with pdfplumber.open('Changhua-roster.pdf') as pdf:
 table=pdf.pages[1].extract_table()
 for tt,st,ll in [(0,1,3),(4,5,8),(9,10,13),(14,15,17),(19,20,22)]:
  town=None
  for row in table[2:]:
   if row[st] is None or not re.fullmatch('[0-9]{1,4}',row[st].strip()): continue
   if row[tt]: town=''.join(row[tt].split())
   n=int(row[st]);assert n not in result
   scope=unicodedata.normalize('NFKC',row[ll] or '')
   labels=[]
   for line in scope.splitlines():
    line=re.sub('全[里村]$','',line.strip())
    if (m:=re.match(r'^([\u3400-\u9fff]+[里村])(?=$|[0-9\s、])',line)): labels.append(m[1])
   result[n]={'page':2,'printedTown':town,'printedLabels':list(dict.fromkeys(labels)),'scopeAsPrinted':scope,'structuredScope':V.get(n)}
same={n for n,v in result.items() if v['structuredScope'] and [v['printedTown'],*v['printedLabels']]==v['structuredScope']}
diff={n:v for n,v in result.items() if n not in same}
assert list(diff)==[741] and diff[741]['scopeAsPrinted']=='埤' and diff[741]['structuredScope']==['埔心鄉','埤脚村']
diff[741]['visuallyConfirmedPrintedScope']='埤腳村';diff[741]['review']='PDF p2 row 741, region x=885..1188, y=1166..1215 at ×3; extraction lost 腳村; compare explicit scope only, retain two exact spellings.'
print('parsed',len(result),'expected',len(V),'exact',len(same),'missing',sorted(set(V)-set(result)),'extra',sorted(set(result)-set(V)),'diff',diff)
out={'notice':'https://bulletin.cec.gov.tw/index2.php?dir=01選舉公報/04縣市長/107年/09彰化縣','pdf':'https://bulletin.cec.gov.tw/01選舉公報/04縣市長/107年/09彰化縣/彰化縣縣長.PDF','fileSha256':h('Changhua-roster.pdf'),'officialScopeColumn':'所轄村里或鄰名稱','expectedStations':len(V),'parsedStations':len(result),'matchingStations':len(same),'distinctExactVillages':len({tuple(V[n]) for n in same}),'missingStationNumbers':sorted(set(V)-set(result)),'additionalStationNumbers':sorted(set(result)-set(V)),'differentLabels':diff}
Path('changhua-roster-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
