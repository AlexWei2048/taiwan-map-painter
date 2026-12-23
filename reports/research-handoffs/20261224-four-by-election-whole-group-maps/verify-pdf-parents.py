import json,re,hashlib
from pathlib import Path
p=json.load(open('whole-group-reference-proof.json'));parents={x['id']:x for x in json.load(open('parent.json'))['contests']}
spec=['2009-nantou-d1','2015-miaoli-d2','2015-pingtung-d3','2010-hualien']
for (cid,v),f in zip(p.items(),spec):
 txt=Path('form8-'+f+'-legislative.txt').read_text().split('\f')
 parent=parents[cid];archive=json.load(open('archive-'+f+'.json'));allrows=archive['rows']
 expected=[x['votes'] for x in sorted(parent['candidates'],key=lambda x:int(x['number']))]+[parent['turnout'][k] for k in ('valid','invalid','ballots','electorate')]
 def values(r):return r['ballotVotes']+[r[k] for k in ('valid','invalid','ballots','electorate')]
 actual=list(map(sum,zip(*map(values,allrows))))
 assert actual==expected,(cid,actual,expected)
 v['parentTotals']=actual;v['parentAssetSHA256']=hashlib.sha256(Path('parent.json').read_bytes()).hexdigest();v['parentCandidateOrder']=[x['name'] for x in sorted(parent['candidates'],key=lambda x:int(x['number']))]
 for a in v['accepted']:
  for row in a['sourceRows']:
   page=txt[row['pdfPage']-1].splitlines();i=[i for i,l in enumerate(page) if re.search(r'(?<!\d)'+row['station']+r'(?!\d)',l)]
   expect=row['ballotVotes']+[row['valid'],row['invalid'],row['ballots']]
   def found(line):
    nums=[int(z.replace(',','')) for z in re.findall(r'\d[\d,]*',line)]
    return any(nums[k:k+len(expect)]==expect and row['electorate'] in nums[k+len(expect):] for k in range(len(nums)))
   good=[j for j in i if found(page[j]) or (j>0 and found(page[j-1])) or (j+1<len(page) and found(page[j+1]))]
   assert len(good)==1,(f,row,good)
   row['officialPDFPage']=row['pdfPage'];row['officialPDFLineNumber']=good[0]+1;row['independentPDFNumericCheck']=True
 print(cid,'parent matched',actual)
Path('whole-group-reference-proof.json').write_text(json.dumps(p,ensure_ascii=False,separators=(',',':'))+'\n')
