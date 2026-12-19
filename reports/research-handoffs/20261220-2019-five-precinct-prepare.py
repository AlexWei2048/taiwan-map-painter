import json
from pathlib import Path
from collections import defaultdict
base=Path('.')
def read(p):return json.loads((base/p).read_text())
formal={x['id']:x for x in read(Path('assets/history-by-elections.json'))['contests']}
march=read(Path('march/research.json'))
jan=read(Path('jan/research.json'))
for tag,slug in [('ntp','new-taipei-d3'),('ch','changhua-d1'),('tn','tainan-d2'),('km','kinmen'),('taipei','taipei-d2')]:
 j=tag=='taipei'; meta=jan['taipei'] if j else march['contests'][tag]; key=meta['contest_id']; c=formal[key]
 names=[x['name'] for x in meta['candidates']] if j else meta['candidate_order']; k=len(names)
 assert names==[x['name'] for x in sorted(c['candidates'],key=lambda a:a['number'])],(tag,names,c['candidates'])
 files=[Path('jan/taipei-stations.json')] if j else [Path('march')/x for x in meta['station_files']]; src=jan['sources']['tp'] if j else march['official_archive']; s=dict(url=src['url'],sha256=src['sha256'],document='表8')
 if j:s['physicalPages']=[243,250]
 else:s['workbookSha256']=meta['table_8_sha256']
 if tag=='km':s['registrationSource']=march['kinmen_registration']
 rows=[]; groups=defaultdict(lambda:[0]*(k+4))
 for file in files:
  for rec in read(file):
   no,town,lab=rec[:3]; votes=rec[3:3+k]; valid,invalid,ballots,aux,issued,unused,electorate=rec[k+3:k+10]
   assert no==str(len(rows)+1).zfill(3 if j else 4) and all(isinstance(x,int) and x>=0 for x in votes+[valid,invalid,ballots,aux,issued,unused,electorate])
   assert sum(votes)==valid and valid+invalid==ballots<=electorate and ballots+aux==issued and issued+unused==electorate
   r=dict(station=no,townAsPrinted=town,villageLabelAsPrinted=lab,ballotVotes=votes,electorate=electorate,ballots=ballots,valid=valid,invalid=invalid)
   r['pdfPage' if j else 'workbookRow']=rec[k+11]
   if tag=='km':
    m,f,p=rec[k+12:k+15];assert m+f==electorate
    r['registeredBySex']={'male':m,'female':f,'sourcePdfPage':p}
   rows.append(r)
   for g in [town,None]:
    for i,v in enumerate(votes+[electorate,ballots,valid,invalid]):groups[g][i]+=v
 assert len(rows)==meta['station_count']
 expected={x['name']:x for x in c['town_results']};expected[None]=c
 assert groups.keys()==expected.keys()
 for name,x in expected.items():
  assert groups[name]==[a['votes'] for a in sorted(x['candidates'],key=lambda a:a['number'])]+[x['turnout'][q] for q in ['electorate','ballots','valid','invalid']]
 if tag=='km':
  assert [sum(x['registeredBySex'][g] for x in rows) for g in ('male','female')]==[58291,59439]
 limits=['只提供逐投开票所原值；原表村里标签不用于推定历史辖界、拆票或生成村里图层。','乡镇市区小计仅指本补选选区内统计范围，不替代原正式汇总。']
 if tag=='km':limits.append('分性别字段仅为登记选举人数，不是实际投票人数。')
 if tag=='taipei':limits.append('士林区仅为公告中的38里，不覆盖全区。')
 if tag=='ntp':limits.append('三重区小计仅为本补选选区所涵盖范围，不覆盖整个行政区。')
 d=dict(schemaVersion=1,publicationStatus='official-precinct-download-only',contestId=key,date=c['date'],nature='by-election',office='legislative',ballot='regional',scope='polling-station-not-legal-village-mapping',mapRenderable=False,source=s,ballotOrder=[{'number':a+1,'name':n} for a,n in enumerate(names)],rows=rows,limits=limits)
 (base/f'2019-{slug}-legislative.json').write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
 print(slug,len(rows),len(expected)-1,k,meta['station_count'])
