import json,gzip,re,hashlib,collections,xlrd
from pathlib import Path
sha=lambda p:hashlib.sha256(Path(p).read_bytes()).hexdigest()
assert sha('original.xls')=='3501be01e534a674af312f87d65c20806d9d2ca1ecb9fc673da39a245a060a03'
manifest=json.load(open('source-manifest.json'))
for f in ['0210017.json','0210017_deptLiNeighbor.json','0310017.json','0310017_deptLiNeighbor.json']:assert sha(f)==manifest[f]['sha256']
scope=json.load(gzip.open('old-scope.json.gz'));d={(x['electorate'],x['station']):x for x in scope};assert len(d)==576
work=xlrd.open_workbook('original.xls');accepted={};held={}
for b,district,num in [('plains',8,2),('mountain',9,4)]:
 form=json.load(open('formal-'+b+'.json'));u=form['units'];arc=json.load(open('archive-'+b+'.json'))['units'];rawsheet=work.sheet_by_name(f'第{district}選舉區');rows={};station=None
 cn={str(int(x['number'])):x['id'] for x in form['candidates']}
 for i in range(5,rawsheet.nrows):
  line=rawsheet.row_values(i);sid=str(line[2]).strip()
  if sid.isdigit():
   station=sid.zfill(4);assert station not in rows
   stat={k:int(line[j]) for k,j in [('valid_votes',3+num),('invalid_votes',4+num),('ballots_cast',5+num),('registered_voters',9+num)]}
   vv={cn[str(i+1)]:int(line[3+i]) for i in range(num)}
   assert stat==d[b,station]['statistics'] and vv==d[b,station]['candidateVotes']
   rows[station]={'labels':[line[1]],'rows':[i+1],'stats':stat,'votes':vv}
  elif station and line[1] and not any(str(x).strip() for x in line[2:]):rows[station]['labels'].append(line[1]);rows[station]['rows'].append(i+1)
  else:station=None
 assert len(rows)==288
 used={n for q in u for n in q['stationIds']};names={(q['townOfficial'],q['nameOfficial']) for q in u}
 accepted[b]=[];held[b]=[]
 for q in arc:
  if len(q['originalMembers'])<2:continue
  st=q['stationEvidence'][0]['station'];a=d[b,st];r=rows[st];members=set(q['originalMembers'])
  assert set(re.split('[、，,]',''.join(r['labels']).strip('、')))==members and r['stats']==q['statisticsAfter'] and r['votes']==q['candidateVotesControlOnly']
  assert a['scopeState']=='combined_villages' and set(x['name'] for x in a['members'])==members
  other=[n for n,z in rows.items() if n!=st and z['stats']['registered_voters']>0 and d[b,n]['town']==q['townOfficial'] and (members.intersection(re.split('[、，,]',''.join(z['labels']).strip('、'))) or members.intersection(x['name'] for x in d[b,n]['members']))]
  why=[]
  if st in used or any((q['townOfficial'],m) in names for m in members):why.append('formal overlap')
  if other:why.append('other positive station overlap '+','.join(other))
  if why:held[b].append([q['townOfficial'],q['originalMembers'],st,why]);continue
  accepted[b].append({'town':q['townOfficial'],'members':q['originalMembers'],'stations':[st],'sourceRows':[r['rows']],'statistics':r['stats'],'votes':r['votes'],'scope':[a],'reportingKey':q['reportingKey']})
 print(b,'accepted',len(accepted[b]),'held',held[b])
Path('scope-candidate.json').write_text(json.dumps({'candidate':accepted,'held':held,'sourceManifest':manifest},ensure_ascii=False,separators=(',',':'))+'\n')
