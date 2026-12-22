import collections,json,pathlib
p=json.load(open('preflight.json'));H=json.load(open('/tmp/isl1271/main/assets/history-local-2010.json'))
# NCCU 2010 five city summary indexed at the explicit historical election URL.
url='https://vote.nccu.edu.tw/cec/vote411_e.asp?pass1=M%3A89888888888888iii'
n={'台北市':[2039527,1441006,1418335,22671,103,62],'高雄市':[2158007,1566701,1537889,28812,134,66],'新北市':[2999163,2138091,2092437,45654,142,66],'台中市':[1970019,1442237,1411570,30667,137,63],'台南市':[1462844,1039888,1021723,18165,130,57]}
results={}
for c,nums in n.items():
 x=[0]*6
 for d in p.values():
  if d['city']==c:
   for v in d['rows'].values():x[:4]=[a+b for a,b in zip(x[:4],v['stats'])]
 ids={r['contest_id'] for r in H['contests'] if r['election_id']=='2010-council' and r['county_name']==c}
 cs=[r for r in H['candidacies'] if r['contest_id'] in ids];x[4]=len(cs);x[5]=sum(r['elected_official'] for r in cs)
 assert x==nums,(c,x,nums)
 results[c]={'indexed':nums,'reconstructed':x,'exact':True}
 print(c,x)
pathlib.Path('nccu-city-check.json').write_text(json.dumps({'url':url,'fields':['registered_voters','ballots_cast','valid_votes','invalid_votes','candidates','elected'],'cities':results,'scope':'city_all_three_ballots_not_village'},ensure_ascii=False,indent=2))
