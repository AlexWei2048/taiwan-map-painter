"""Recheck fixed original and explicit official yearbook text observations; no production writes."""
import argparse, hashlib, json, re, subprocess
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('repo',type=Path);p.add_argument('live',type=Path);p.add_argument('wufong_pdf',type=Path)
a=p.parse_args();here=Path(__file__).parent
doc=json.loads((here/'turnout-evidence.json').read_text())
assert hashlib.sha256(a.wufong_pdf.read_bytes()).hexdigest()==doc['wufongDirect']['sha256']
lines=subprocess.check_output(['pdftotext','-layout','-f','1','-l','1',str(a.wufong_pdf),'-'],text=True).splitlines()
row=next(x for x in lines if '42.58%' in x); assert re.findall(r'\d[\d,]*',row)==['20,115','217','20,332','1','20,333','27,413','47,746','42','58']
assert re.search(r'４林海清', '\n'.join(lines))
vote_line=next(x for x in lines if '8,071' in x);assert re.findall(r'\d[\d,]*',vote_line)==['7,450','912','3,682','8,071']
out=[]
for f in ['history-by-election-gazette-returns.json','history-by-elections.json']:
 assert (a.repo/f).read_bytes()==(a.live/f).read_bytes()
 d=json.loads((a.repo/f).read_text())
 for item in doc['cases']:
  k=item['id']; ptr='/'+k
  if f.startswith('history-by-election-gazette'):
   x=d[k]; where='sources/'
  else:
   pos,x=next((i,r) for i,r in enumerate(d['contests']) if r['id']==k);ptr=f'/contests/{pos}';where='assets/'
  v=item['turnout']; assert x['turnout']==v and sum(c['votes'] for c in x['candidates'])==v['valid']
  assert v['valid']+v['invalid']==v['ballots']<=v['electorate']
  assert len(x['candidates'])==item['candidates']
  winner=next(c for c in x['candidates'] if c['elected'])
  assert winner['name']==item['currentWinner']
  if item.get('authorizedPrimary'):
   assert {str(c['number']):c['votes'] for c in x['candidates']}==doc['wufongDirect']['candidateVotes']
   u=x['turnout_source'];assert u==doc['filedYearbookUrl']
   target=ptr+'/turnout_source';out.append({'file':where+f,'pointer':target,'expected':u,'value':doc['wufongDirect']['url'],'evidenceIds':['wufong-preliminary-p1']})
   close=doc['wufongDirect']['ballotAccounting']
   assert v['ballots']+close['issued_not_cast']==close['issued_ballots']
   assert close['issued_ballots']+close['unused_ballots']==v['electorate']
print(json.dumps({'kind':'specialized-provenance-only','changes':out,'numericChanges':0,'reconciledCases':len(doc['cases']),'logicalTurnoutFields':4*len(doc['cases'])},ensure_ascii=False,indent=2))
