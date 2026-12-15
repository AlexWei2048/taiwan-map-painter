"""Read-only provenance preview: run with MAIN_DIR LIVE_DIR CEC_PDF GAZETTE_PDF."""
import argparse, copy, hashlib, json
from pathlib import Path
p=argparse.ArgumentParser()
for name in ('main','live','official','chronicle'):p.add_argument(name,type=Path)
a=p.parse_args()
b=Path(__file__).parent
read=lambda p:json.loads(p.read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
v=read(b/'printed-fields.json'); e=read(b/'evidence.json')
assert sha(a.official)==e['officialResult']['originalSha256']
assert sha(a.chronicle)==e['townChronicle']['originalSha256']
k=v['contestId']; proposal=[]
source_append=' 2026-12-15复取当届结果清册第1/1页，逐号核三人姓名、性别、得票、当选及1号正式推荐；2、3号原印空白。候选票合计25,468仅作与既有有效票一致性控制；清册本页不载四项投票统计。'
party_note='《重修清水镇志》PDF第307页（印303页）表4-1-9原页复核：顏秋月代表政党为中国国民党、得票11,600；当届县选委会正式结果清册2号推荐栏原印空白。保留代表政党资料，不算当届正式推荐。'
assert e['source_append']==source_append and e['party_note']==party_note
for f,target in [('history-by-election-gazette-returns.json','sources'),('history-by-elections.json','assets')]:
 assert sha(a.main/f)==sha(a.live/f)
 doc=read(a.main/f); after=copy.deepcopy(doc)
 if 'contests' in doc:
  idxs=[i for i,x in enumerate(doc['contests']) if x['id']==k];assert len(idxs)==1
  idx=idxs[0];prefix=f'/contests/{idx}'; orig=doc['contests'][idx]; rec=after['contests'][idx]
 else:
  prefix='/'+k;orig=doc[k];rec=after[k];assert orig['catalog']['id']==k
 assert orig.get('date',orig.get('catalog',{}).get('date'))==v['actualVoteDate']
 assert orig['result_source']==v['source']['url']
 assert orig['result_source_status']=='secondary-primary-pending' and orig['status']=='district-results'
 assert len(orig['candidates'])==3
 obs={c['number']:(i,c) for i,c in enumerate(orig['candidates'])}
 assert len(obs)==3
 for x in v['verifiedOfficialFields']:
  i,c=obs[x['ballotNumber']]
  assert all(x[s]==c[t] for s,t in zip(('ballotNumber','nameAsPrinted','genderAsPrinted','votesAsPrinted','electedAsPrinted'),('number','name','gender','votes','elected')))
  if x['partyRecommendationAsPrinted'] is not None:
   assert x['partyRecommendationAsPrinted']==c['party']
  else:
   assert x['partyReview']=='printedBlankNotNoParty' # do not compare against representative party
 votes=sum(c['votes'] for _,c in obs.values())
 assert votes==orig['turnout']['valid']==25468
 assert orig['turnout']=={'electorate':62935,'ballots':25774,'valid':25468,'invalid':306}
 assert obs[2][1]['party']=='中國國民黨' and obs[3][1]['party']=='政党资料缺失'
 idx=obs[2][0]
 for row,suffix,field,new,evidence in (
   (rec,'','source_notes',orig['source_notes']+source_append,['official-page1']),
   (rec['candidates'][idx],f'/candidates/{idx}','party_source_note',party_note,['official-page1','town-p307'])):
  old=row[field]; assert old!=new and isinstance(old,str)
  row[field]=new
  proposal.append({'file':f'{target}/{f}','pointer':prefix+suffix+'/'+field,'expected':old,'value':new,'evidenceIds':evidence})
 rec['source_notes']=orig['source_notes'];rec['candidates'][idx]['party_source_note']=orig['candidates'][idx]['party_source_note']
 assert after==doc
print(json.dumps({'kind':'specialized-provenance-only','contestId':k,'logicalChanges':2,'mirroredPointers':proposal,'numericChanges':0,'blankPartyBallots':[2,3],'retainStatus':'secondary-primary-pending','remaining':[k+'#primary-source',k+'#party']},ensure_ascii=False,indent=2))
