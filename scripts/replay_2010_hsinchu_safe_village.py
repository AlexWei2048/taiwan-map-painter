import re,json,hashlib,pathlib,subprocess,sys
root=pathlib.Path(sys.argv[1])
archive=pathlib.Path('assets/historical-by-election-returns/2010-hsinchu-county-legislative.json')
a=json.loads(archive.read_text())
assert hashlib.sha256((root/'hsinchu2010.pdf').read_bytes()).hexdigest()==a['source']['sha256']
found={}
for i,p in enumerate(subprocess.check_output(['pdftotext','-layout',str(root/'hsinchu2010.pdf'),'-'],text=True).split(chr(12)),1):
 for line in p.splitlines():
  m=re.fullmatch(r'\s*(?:(?:[^\s\d]+)\s+){0,2}(\d{3})\s+((?:[\d,]+\s+){9})[\d.]+%\s*',line)
  if m:
   kind=m.group(1)
   assert kind not in found
   vals=[int(v.replace(',','')) for v in m.group(2).split()]
   names=re.split(r'\s+',line.strip())[:-(1+9+1)]
   found[kind]=(i,vals[:2],vals[2],vals[3],vals[4],vals[8],names)
assert len(found)==len(a['rows'])==345, (len(found),len(a['rows']))
hold={'竹東鎮','北埔鄉'}
keys=['electorate','ballots','valid','invalid']
groups={}
for r in a['rows']:
 f=found[r['station']]
 assert f[:6]==(r['pdfPage'],r['ballotVotes'],r['valid'],r['invalid'],r['ballots'],r['electorate']), (r,f)
 if r['townAsPrinted'] in hold:continue
 assert f[-1] and f[-1][-1]==r['villageLabelAsPrinted'] and re.fullmatch(r'[\u3400-\u9fff]+[里村]',f[-1][-1]), (r,f)
 k=(r['townAsPrinted'],r['villageLabelAsPrinted'])
 g=groups.setdefault(k,{'townNameAsPrinted':k[0],'villageNameAsPrinted':k[1],'ballotVotes':[0,0],'turnout':dict.fromkeys(keys,0),'originalRowReferences':[]})
 g['ballotVotes']=[x+y for x,y in zip(g['ballotVotes'],r['ballotVotes'])]
 for key in keys:g['turnout'][key]+=r[key]
 g['originalRowReferences'].append({'id':r['station'],'pdfPage':r['pdfPage']})
contests=json.loads(pathlib.Path('assets/history-by-elections.json').read_text())['contests']
c=next(c for c in contests if c['id']==a['contestId'])
count={}
for p in [c,*c['town_results']]:
 rr=[r for r in a['rows'] if 'name' not in p or r['townAsPrinted']==p['name']]
 assert all(sum(r[k] for r in rr)==p['turnout'][k] for k in keys)
 assert all(sum(r['ballotVotes'][i] for r in rr)==cand['votes'] for i,cand in enumerate(p['candidates']))
 if 'name' in p:count[p['name']]=sum(k[0]==p['name'] for k in groups)
assert len(groups)==153
initial=a['source']
d={'schemaVersion':1,'contestId':a['contestId'],'date':a['date'],'researchPr':320,'archive':str(archive),'source':initial,'units':list(groups.values()),'countsByTown':count,'electionFieldClearance':[],'mapRenderable':False,'candidateStatus':'proposal-only','heldTowns':sorted(hold),'heldStationCount':sum(r['townAsPrinted'] in hold for r in a['rows']),'blockingLabels':{'083-088':'原件视觉可见上捷里字形；暂未找到当届设所名册印证，保留全镇不发布','103-105':'实物首字未呈现，仅林里','310':'PDF文字层缺失，须由同届原件可见字或官方名册独立确认；不据现代村名推定'}}
pathlib.Path('reports/research-handoffs/20261220-2010-hsinchu-safe-village-batch.json').write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
print('formal district and towns + raw PDF exhibit 345/345 exact; safe distinct village rows',len(groups),'held station rows',d['heldStationCount'], 'county/town/station codes not inferred')
