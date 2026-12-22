import collections,json,pathlib
p=json.load(open('preflight.json'));H=json.load(open('/tmp/isl1271/main/assets/history-local-2009.json'))
keys=['中国国民党','民主进步党','劳动党','绿党','亲民党','台湾团结联盟','台湾国民党','无党籍']
v={
'10002':[241665,110085,99549,None,None,1595,None,None,30436],
'10003':[757542,327531,212324,None,None,1054,None,208,216425],
'10004':[246913,165039,10834,4736,None,None,None,None,66304],
'10005':[285363,151176,25021,None,None,None,None,None,109166],
'10007':[634589,278560,179265,None,None,None,6958,None,169806],
'10008':[272032,102093,49545,None,None,None,None,None,120394],
'10009':[355248,92876,99079,None,None,None,6569,None,156724],
'10010':[316039,99164,136353,None,None,None,2078,None,78444],
'10013':[455906,155622,120594,None,None,None,3814,None,175876],
'10014':[107223,73176,7074,None,None,None,1715,None,25258],
'10015':[151404,109177,18198,None,None,None,None,None,24029],
'10016':[46269,23670,4506,None,843,None,None,None,17250],
'10017':[156444,104553,38473,None,None,3099,2418,None,7901],
'10018':[166792,59447,30370,None,None,None,None,None,76975],
'10020':[133399,45796,34638,None,None,None,3734,None,49231],
'09020':[38022,19332,1187,None,None,None,None,None,17503],
'09007':[5299,2789,None,None,None,None,None,None,2510]}
Cands={(x['contest_id'],x['ballot_number']):x for x in H['candidacies']}
results={}
for c,b in v.items():
 co=collections.Counter()
 for k,d in p.items():
  if not k.startswith(c+'-'):continue
  for x in d['rows'].values():
   for n,vote in x['votes'].items():co[Cands[x['contestId'],n]['party_name']]+=vote
 actual=[sum(co.values()),*[co[k] for k in keys]]
 mismatches=[(i,a,z) for i,(a,z) in enumerate(zip(actual,b)) if z is not None and a!=z]
 assert not mismatches,(c,mismatches,dict(co))
 results[c]={'indexed':b,'reconstructed':actual,'namedFieldsExact':sum(x is not None for x in b),'blankColumnsNotClaimed':sum(x is None for x in b)}
 print(c,results[c]['namedFieldsExact'])
pathlib.Path('nccu-check.json').write_text(json.dumps({'url':'https://vote.nccu.edu.tw/cec/G2009005.PDF','fields':['valid_votes',*keys],'cities':results,'scope':'named_county_fields_all_three_ballots_noncandidate_individual_village'},ensure_ascii=False,indent=2))
print('named',sum(x['namedFieldsExact'] for x in results.values()))
