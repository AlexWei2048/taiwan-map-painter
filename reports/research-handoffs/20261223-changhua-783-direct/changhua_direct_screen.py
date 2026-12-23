import json,gzip,glob,collections as C,xlrd,re
from lxml import html
W=xlrd.open_workbook('changhua-workbook.xls')
def integer(x):return int(str(x).replace(',',''))
def norm(v):return html.fromstring('<div>'+v+'</div>').text_content() if '<' in v else v
from lxml import etree
import zipfile
NS={'t':'urn:oasis:names:tc:opendocument:xmlns:table:1.0','text':'urn:oasis:names:tc:opendocument:xmlns:text:1.0'}
OD=etree.fromstring(zipfile.ZipFile('changhua-notice.ods').read('content.xml'))
notice={'plains':C.defaultdict(list),'mountain':C.defaultdict(list)}
for tab in OD.xpath('//t:table',namespaces=NS):
 name=tab.attrib.get('{'+NS['t']+'}name');station=None
 for rn,row in enumerate(tab.xpath('./t:table-row',namespaces=NS),1):
  cells=[]
  for cell in row:
   val=''.join(cell.xpath('.//text:p//text()',namespaces=NS)).strip();rep=int(cell.attrib.get('{'+NS['t']+'}number-columns-repeated','1'));cells.extend([val]*min(rep,max(0,7-len(cells))))
   if len(cells)>=7:break
  if len(cells)<7:continue
  m=re.search(r'第([0-9]{4})投開票所',cells[0])
  if m:station=m.group(1)
  if not station:continue
  raw,note=cells[5:7]
  for b,token in [('plains','平地原住民'),('mountain','山地原住民')]:
   if token not in note or not raw:continue
   for v in re.split('[、，,\s]+',raw):
    if v:notice[b][station].append({'name':v,'scope':v,'sheet':name,'xmlRow':rn,'rawVillage':raw,'ballotNote':note})
out=[];held=[]
for b,dix,file in [('plains',9,'783-original-village-units.json.gz'),('mountain',10,'783-original-village-units.json.gz')]:
 cid='council:10007:'+str(dix).zfill(2);f=json.load(open('10007-'+b+'.json'));formal={(u['townOfficial'],tuple(u.get('printedVillageLabels',u['nameOfficial'].split('、')))):u for u in f['units']if u['contestId']==cid}
 archive=C.defaultdict(dict);direct_source=[r for r in json.load(gzip.open(file)) if r['electorate']==b];s=W.sheet_by_name(f'第{dix}選舉區')
 sources=[]
 for p in glob.glob('2026-council-reporting-10007-'+b+'*.json'):
  for u in json.load(open(p))['units']:
   if u['contestId']==cid:
    k=(u['townOfficial'],tuple(sorted(u['originalMembers'])));a=u.get('reportingKey') or str([(x.get('station'),x.get('rows'))for x in u['stationEvidence']])
    archive[k][a]=u
 n=len([x for x in f['candidates']if x['contestId']==cid]);roster={str(x['number']):x['id']for x in f['candidates']if x['contestId']==cid}
 ids=[roster[s.cell_value(2,3+j).split('\n')[0].strip()]for j in range(n)]
 rows=[]; town=None; prev=None
 for i in range(5,s.nrows):
  row=s.row_values(i);t,m,station=row[:3]
  if t.strip():town=t.strip()
  if str(station).strip().isdigit():
   st=str(station).zfill(4);prev={'town':town,'station':st,'members':[m.rstrip('、')],'votes':{ids[j]:integer(row[3+j])for j in range(n)},'statistics':dict(zip(['valid_votes','invalid_votes','ballots_cast','registered_voters'],[integer(row[j])for j in [3+n,4+n,5+n,9+n]])),'rows':[i+1]};rows.append(prev)
  elif not t and m and not any(row[3:]) and prev:prev['members'].append(m.rstrip('、'));prev['rows'].append(i+1)
 scope=notice[b]
 for r in direct_source:
  name=r['rawVillageLabel'];members=tuple(sorted(r['memberVillages']));key=(r['town'],members);votes=r['candidateVotes']
  if key in formal and dict(formal[key]['votes'])==votes:continue
  if len(members)!=1:held.append([b,dix,key,'combined_not_split']);continue
  hits=[x for x in rows if x['town']==r['town'] and set(x['members'])&set(members)]
  if not hits or any(tuple(sorted(x['members']))!=members for x in hits):held.append([b,dix,key,'missing_or_larger_workbook_scope']);continue
  vv=C.Counter();ss=C.Counter()
  for x in hits:
   vv.update(x['votes']);ss.update(x['statistics'])
  if dict(vv)!=votes:held.append([b,dix,key,'original_vote_difference',dict(vv),votes]);continue
  if any(sum(x['votes'].values())!=x['statistics']['valid_votes'] or x['statistics']['valid_votes']+x['statistics']['invalid_votes']!=x['statistics']['ballots_cast'] or x['statistics']['ballots_cast']>x['statistics']['registered_voters']for x in hits):held.append([b,dix,key,'arithmetic']);continue
  bad=[x['station']for x in hits if x['statistics']['registered_voters']>0 and (set(t['name']for t in scope[x['station']])!=set(members) or any(t['scope']!=t['name'] for t in scope[x['station']]))]
  if bad:held.append([b,dix,key,'positive_scope_unresolved_or_relocated',bad]);continue
  stids={x['station']for x in hits};ar=list(archive[key].values());same=[x for x in ar if x['candidateVotesControlOnly']==votes and x['statisticsAfter']==dict(ss) and {z['station']for z in x['stationEvidence']}==stids]
  conflicts=[]
  for k,v in archive.items():
   if k==key:continue
   for x in v.values():
    if stids&{z['station']for z in x['stationEvidence']}:conflicts.append([k,x.get('reportingKey')])
  for k,u in formal.items():
   if k!=key and (stids&set(u.get('stationIds',[]))or (k[0]==key[0] and members[0] in k[1])):conflicts.append([k,u['id']])
  if conflicts:held.append([b,dix,key,'overlap',conflicts]);continue
  out.append({'ballot':b,'district':dix,'town':r['town'],'name':name,'votes':votes,'stats':dict(ss),'stations':hits,'scopeEvidence':{x['station']:scope[x['station']]for x in hits if x['statistics']['registered_voters']>0},'archiveExactKeys':[x.get('reportingKey')for x in same],'archiveOtherKeys':[x.get('reportingKey')for x in ar if x not in same],'referenceMapIds':r['referenceMapIds']})
print('direct valid',len(out), 'by ballot',dict(C.Counter(x['ballot']for x in out)),'votes',sum(len(x['votes'])for x in out),'stats',4*len(out),'archive exact',sum(bool(x['archiveExactKeys'])for x in out),'existing stats differ',sum(bool(x['archiveOtherKeys'])for x in out))
print('held',len(held),C.Counter(x[3]for x in held));print('sample',[(x['ballot'],x['town'],x['name'],x['stats']['registered_voters'])for x in out[:20]])
json.dump({'candidate':out,'held':held},open('changhua-direct-screen.json','w'),ensure_ascii=False,indent=1)
