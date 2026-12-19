#!/usr/bin/env python3
"""Read-only source replay: exact ballot edition and only electorate proposed."""
import hashlib,json,pathlib,re,subprocess,sys
record,primary,alternate=map(pathlib.Path,sys.argv[1:])
x=json.loads(record.read_text())
def check(path,sha):
 assert hashlib.sha256(path.read_bytes()).hexdigest()==sha
def page(path,n):
 return subprocess.check_output(['pdftotext','-layout','-f',str(n),'-l',str(n),str(path),'-'],text=True)
check(primary,x['source']['sha256'])
check(alternate,x['sameLineageCrossCheck']['sha256'])
left=page(primary,5);right=page(primary,6);second=page(alternate,6)
assert len(re.findall(r'11th\s+Plenary\s+Session\s+79\s+1\s+20\s+32,083\b',left))==1
assert len(re.findall(r'(?m)^\s*27,680\s+26,983\s+696\s+1\b',right))==1
assert '27,680' in second and '26,983' in second and re.search(r'\b696\b',second)
assert x['proposed']=={'registered_voters':32083} and x['heldEvidence']['difference']==27680-26983-696==1
assert x['electionDate']=='1990-01-20' and x['scope']=='town' and not x['closureApproved']
print('蘆竹鄉｜1990-01-20｜only registered_voters=32083; retained 1-vote discrepancy')
