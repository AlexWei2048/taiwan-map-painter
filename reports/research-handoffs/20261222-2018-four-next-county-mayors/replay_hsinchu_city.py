from pathlib import Path
import csv,json,hashlib,re,pdfplumber,unicodedata
h=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert h('HsinchuCity-roster.pdf')=='11c0cc54e0261d478e1dff1ad540f2e7b9503fb01341fcf394c318134ae95d9a'
def data(f):
 with open(f+'.csv',encoding='utf-8-sig') as fd:
  return [r for rr in csv.reader(fd) if (r:=[x.lstrip("'") for x in rr])[:3]==['10','018','00']]
N={tuple(r[:5]):r[5] for r in data('elbase')}
V={int(r[5]):[N[tuple(r[:4]+['0000'])],N[tuple(r[:5])]] for r in data('elprof') if r[5]!='0'}
result={}
town=None
with pdfplumber.open('HsinchuCity-roster.pdf') as pdf:
 for page,p in enumerate(pdf.pages,1):
  for t in p.extract_tables():
   for row in t:
    if len(row)!=6 or not row[1]: continue
    scope=unicodedata.normalize('NFKC',row[4] or '')
    if not re.fullmatch(r'[0-9]{3}',row[1].strip()): continue
    if row[0]:town=''.join(row[0].split())
    assert town in ('東區','北區','香山區')
    n=int(row[1]);assert n not in result
    labels=[x for x in re.findall(r'([\u3400-\u9fff]+?里)(?=全里|[0-9]|\s|$)',scope) if x!='全里']
    result[n]={'page':page,'town':town,'printedLabels':labels,'structuredScope':V.get(n)}
same={n for n,v in result.items() if v['structuredScope'] and [v['town'],*v['printedLabels']]==v['structuredScope']}
diff={n:v for n,v in result.items() if n not in same}
print('parsed',len(result),'expected',len(V),'exact',len(same),'missing',sorted(set(V)-set(result)),'extra',sorted(set(result)-set(V)),'diff',diff)
out={'notice':'https://web.cec.gov.tw/hcec/article/25206','pdf':'https://web.cec.gov.tw/api/file/07d0932c-309f-44df-a865-32aee803efe2.pdf','fileSha256':h('HsinchuCity-roster.pdf'),'officialScopeColumn':'所轄里、鄰範圍','expectedStations':len(V),'parsedStations':len(result),'matchingStations':len(same),'distinctExactVillages':len({tuple(V[n]) for n in same}),'missingStationNumbers':sorted(set(V)-set(result)),'additionalStationNumbers':sorted(set(result)-set(V)),'differentLabels':diff}
Path('hsinchu-roster-review.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
