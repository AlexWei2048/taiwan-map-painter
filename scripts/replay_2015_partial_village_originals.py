# Run at project root with two independent CEC PDFs downloaded as miaoli-return.pdf and pingtung-return.pdf.
# Source URLs and fixed hashes are in the release receipt JSON. Requires pdftotext.
from pathlib import Path
import json,re,hashlib,sys,subprocess
root=Path(sys.argv[1])
for prefix,slug in [('miaoli','miaoli-d2'),('pingtung','pingtung-d3')]:
 formal=Path('assets/historical-by-election-returns/2015-'+slug+'-legislative.json')
 a=json.loads(formal.read_text()); pp=a['source']['physicalPages']; nc=len(a['ballotOrder'])
 source=root/(prefix+'-return.pdf')
 assert hashlib.sha256(source.read_bytes()).hexdigest()==a['source']['sha256']
 pages=subprocess.check_output(['pdftotext','-layout',str(source),'-'],text=True).split(chr(12)); matches={}
 for i in range(pp[0],pp[-1]+1):
  for ln in pages[i-1].splitlines():
   m=re.match(r'^\s*(?:\S+\s+)?(\S+)\s+(\d{3})\s+((?:[\d,]+\s+){'+str(nc+7)+r'})[\d.]+%\s*$',ln)
   if not m:continue
   name, sid, raw=m.groups()
   vals=[int(v.replace(',','')) for v in raw.split()]
   assert sid not in matches, (sid,ln)
   matches[sid]=(name,i,vals[:nc],*[vals[nc+j] for j in (0,1,2,6)])
 differences=[]
 for r in a['rows']:
  expected=(r['villageLabelAsPrinted'],r['pdfPage'],r['ballotVotes'],r['valid'],r['invalid'],r['ballots'],r['electorate'])
  actual=matches.get(r['station'])
  if actual!=expected:differences.append((r['station'],expected,actual))
 print(prefix,'rows',len(matches), 'voteCells',len(matches)*nc,'statisticsFields',4*len(matches),'diff',len(differences), differences[:12])
 assert len(matches)==len(a['rows']) and not differences
