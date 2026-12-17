"""Replay #345 from archived CEC PDF and prepare/check a display-only proposal."""
import csv,hashlib,json,subprocess,sys
from pathlib import Path
here=Path(__file__).resolve().parent
root=Path(sys.argv[1]).resolve()
def read(p):return json.loads(p.read_text())
cfg=read(here/'source.json')
pdf=here/'original-taipei-county.pdf'
assert hashlib.sha256(pdf.read_bytes()).hexdigest()==cfg['source']['sha256']
assert root==here.parents[3] or (root/cfg['comparisonFile']).read_bytes()==(here.parents[3]/cfg['comparisonFile']).read_bytes()
subprocess.run([sys.executable,str(here/'verify.py'),str(pdf)],check=True)
with (here/'regional-rows.tsv').open(newline='') as f:
    raw={(int(r['district']),r['town']):r for r in csv.DictReader(f,delimiter='\t')}
db=read(root/cfg['comparisonFile'])
js=(root/'history-assembly-1996.js').read_text()
districts={int(d['code'].rsplit('|',1)[1]):d for d in db['districts'] if d['countyCode']=='03|001'}
fields=('registered_voters','ballots_cast','valid_votes','invalid_votes')
rows=[]
for x in cfg['electionDayNames']:
    n,name,old=x['district'],x['townAsPrinted'],x['laterMirrorName']
    d=districts[n]; t,=[r for r in d['towns'] if r['town']==old]
    assert t['code'].startswith(d['code']+'|') and t['code'] not in js,'review potential display alias before reapplying'
    rr=raw[n,name]; core={k:int(rr[k]) for k in fields}
    assert all(t[k]==v for k,v in core.items())
    rows.append({'taskId':'3cdadd7af4f1b3b900d78cca','countyCode':'03|001','districtCode':d['code'],'sourceTownCode':t['code'],
                 'currentRawAndDisplayName':old,'proposedHistoricalDisplayName':name,'retainRawSourceName':True,
                 'unchangedStatistics':core,'pdfPage':int(rr['pdf_page']),'printedPage':int(rr['printed_page']),
                 'laterRedesignationDate':x['redesignationDate'],'redesignationReference':x['source'],'evidenceId':'tp-results'})
proposal={'schemaVersion':1,'status':'display-alias-candidate-only','date':'1996-03-23','ballot':'regional',
          'officialBoundaryVerified':False,'productionWrites':0,'aliases':rows}
if len(sys.argv)>2:
    out=Path(sys.argv[2]).resolve()
    assert not out.is_relative_to(root/'assets') and not out.exists()
    out.write_text(json.dumps(proposal,ensure_ascii=False,indent=2)+'\n')
else:
    assert proposal==read(here/'historical-label-candidate.json')
print('3 display-only aliases tied to 3 historic town keys; 12 vote-statistic values unchanged')
