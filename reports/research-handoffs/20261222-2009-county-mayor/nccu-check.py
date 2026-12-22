import json,collections,pathlib
P=json.load(open('preflight.json'));H=json.load(open('/tmp/isl1271/main/assets/history-local-2009.json'))
values={'10002':[245863,112469,133394,0,0],'10003':[758722,396237,346678,15807,0],'10004':[252424,97151,77126,0,78147],'10005':[284138,181256,95469,0,7413],'10007':[634640,348341,276897,0,9402],'10008':[269217,136951,107023,0,25243],'10009':[351790,121832,229958,0,0],'10010':[317135,128973,177333,0,10829],'10013':[455786,185384,270402,0,0],'10014':[107156,56354,50802,0,0],'10015':[151730,38603,0,0,113127],'10016':[45910,22664,22069,0,1177],'09007':[5482,5404,0,0,78],'09020':[38280,14269,0,0,24011],'10017':[156065,86001,65673,0,4391],'10018':[166563,92667,68822,0,5074],'10020':[134031,69962,61268,0,2801]}
res={}
for c,d in P.items():
 contest=next(x for x in H['contests'] if x['election_id']=='2009-mayor' and x['county_name']==d['city'])
 cand={r['ballot_number']:r for r in H['candidacies'] if r['contest_id']==contest['contest_id']};co=collections.Counter()
 for u in d['rows'].values():
  for k,v in u['votes'].items():co[cand[k]['party_name']]+=v
 a=[sum(co.values()),*[co[k] for k in ['中国国民党','民主进步党','客家党','无党籍']]];assert a==values[c];res[c]={'indexed':values[c],'reconstructed':a,'exact':True}
pathlib.Path('nccu-check.json').write_text(json.dumps({'url':'https://vote.nccu.edu.tw/engcec/F200900E.PDF','fields':['valid_votes','KMT','DPP','HKP','IND'],'cities':res,'scope':'county_party_summary_only'},ensure_ascii=False,indent=2));print('17/17 all named county fields exact')
