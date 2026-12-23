import json,collections as C,hashlib,csv
from pathlib import Path
from opencc import OpenCC
cc=OpenCC('t2s');n=lambda x:cc.convert(x).replace('臺','台')
D=json.load(open('label-diagnostic-proof.json'));root=Path('../mayor');S=json.load(open(root/'screen.json'));out={}
for key,rows in D.items():
 y,co=key.split('-');c=S[key]['county'];city=n(c);H=json.load(open(root/f'{y}-formal.json'))
 formalP={x['town']:[x[k]for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes')]for x in H['townProfiles']if x['office']=='mayor'and x['county']==city}
 formalV=C.defaultdict(dict)
 for x in H['rows']:
  if x['type']=='mayor'and x['level']=='town'and x['county']==city:formalV[x['town']][x['number']]=x['votes']
 prof={n(z['area_name']):[z[k]for k in ('votable_population','vote_ticket','valid_ticket','invalid_ticket')]for ls in json.load(open(root/(key+'-profiles.json'))).values()for z in ls}
 tick=C.defaultdict(dict)
 for ls in json.load(open(root/(key+'-tickets.json'))).values():
  for z in ls:tick[n(z['area_name'])][str(z['cand_no'])]=z['ticket_num']
 seen=set();good=[];held=[]
 for t in rows:
  if t in seen:continue
  cycle=[];cur=t
  while cur in rows and cur not in cycle and cur not in seen:cycle.append(cur);cur=rows[cur]['formalWrongLabelCandidate']
  seen.update(cycle)
  if cur==t and all(rows[a]['directNCCUStatsExact']and rows[a]['directNCCUVotesExact']and rows[a]['wholeRosterExactAll13']and prof.get(a)==formalP[a]and tick.get(a)==formalV[a]for a in cycle):
   good.append(cycle)
  else:held.append(cycle)
 out[key]={'county':city,'closedAdjudicationCandidates':good,'heldCycles':held,'oldArchiveDirectSourceSHA256':[hashlib.sha256((root/(key+'-'+k+'.json')).read_bytes()).hexdigest() for k in ['profiles','tickets']]}
 print(key,good)
Path('closed-cycles.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
print('TOTAL',sum(len(c)for a in out.values()for c in a['closedAdjudicationCandidates']))
