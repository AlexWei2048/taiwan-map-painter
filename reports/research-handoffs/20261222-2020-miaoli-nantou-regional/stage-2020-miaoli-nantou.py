#!/usr/bin/env python3
"""Build candidate shards only; apply via formal staging after independent review."""
import csv,sys,hashlib,json
from pathlib import Path
root=Path(sys.argv[1]);raw=Path(sys.argv[2]);out=Path(sys.argv[3]);out.mkdir(exist_ok=True)
load=lambda p:json.loads(p.read_bytes())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
rev=load(raw/'map-proof.json');proof=load(raw/'proof.json')
p=load(root/'assets/history-legislative-2020.json')
towns={x['id']:x['name'] for x in load(root/'assets/map-base.json')['towns']}
baseurl='https://data.cec.gov.tw/%E9%81%B8%E8%88%89%E8%B3%87%E6%96%99%E5%BA%AB/votedata.zip'
district_sources={
 '005':('苗栗縣','https://web.cec.gov.tw/api/file/4bf125ca-7c9d-442c-8ee3-e66e73c504fe.pdf',2,'4efeb0fbeab6cbfb6431fd7ff0b1645530d8b8bd20a85ae6c15b0b2e44e0ba01'),
 '008':('南投縣','https://web.cec.gov.tw/api/file/3a9de9b9-45f0-46da-9f25-a6cd21cc7c32.pdf',78,'f99eb36ae25c79dd334c1047ef1c13ad19e534f066cb17beb536b0398ecc3cc2')}
# All source names stay untouched in nameOfficial. Approved display names come from the
# pinned same-date program roster if unambiguous; otherwise the original is displayed.
for cid,q in proof.items():
 county='10'+cid; name=q['county']; official,url,page,digest=district_sources[cid]
 assert q['differences']==[]
 refs=rev[county]; allow=refs['scopedMatches']
 g=load(root/f'assets/village-history/2019-11-21/{county}.json')
 display={(x['townId'],x['nameOfficial']):x['name'] for x in g}
 scoped={}
 for r in csv.reader((raw/'elcand.csv').open(encoding='utf-8-sig')):
  if r[:2]==['10',cid] and r[2] in ('01','02'):
   k=(r[2],r[5]);assert k not in scoped
   scoped[k]=(r[6],r[14].strip()=='*')
 names={}
 for c in p['candidacies']:
  k=c['contest_id']
  if not k.startswith('legislative:2020:regional:'+name+':'):continue
  d=k.removesuffix('选区')[-2:]
  n=c['ballot_number']; assert (d,n) in scoped
  source_name,won=scoped[d,n];assert won==c['elected_official']
  names.setdefault(d,[]).append(dict(id=c['candidacy_id'],candidacyRef=c['candidacy_id'],number=n,name=c['candidate_name'],nameOfficial=source_name,party=c['party_name'],officialElected=won,listBallot=False))
 ids={}
 for d,value in names.items():
  ids[d]=sorted(value,key=lambda x:int(x['number']));assert len(ids[d])==sum(k[0]==d for k in scoped)
 town_archive={(r[2],r[3]):r[5] for r in csv.reader((raw/'elbase.csv').open(encoding='utf-8-sig')) if r[:2]==['10',cid] and r[2] in ('01','02') and r[3]!='000' and r[4]=='0000'}
 units=[]
 for district,town,a,raw_code,row,stations in q['strictRows']:
  paired=ids[district]
  assert len(paired)==len(row)-4
  joined='、' in a
  assert joined==raw_code.startswith('A')
  nameDisplay='、'.join(display.get((town,x),x) for x in a.split('、'))
  units.append(dict(
   id=':'.join([district,town,raw_code]),county=name,countyOfficial=official,countyCode=county,
   town=towns[town],townOfficial=town_archive[district,town[-3:]],townCode=town,name=nameDisplay,nameOfficial=a,sourceCode=None if joined else town+raw_code,
   originalReportingCode=raw_code,districtCode=district,unitType='combined' if joined else 'village',
   statistics=dict(zip(['registered_voters','ballots_cast','valid_votes','invalid_votes'],row[-4:])),
   votes=[[x['id'],v] for x,v in zip(paired,row[:-4])],
   sourceGrain='official_aggregate_village_record',verification='source_and_parent_reconciled',boundaryStatus='missing',comparability='unverified'))
 keys={u['id'] for u in units if u['unitType']=='village'}
 assert set(allow)<=keys
 members=[dict(path='votedata/votedata/voteData/2020總統立委/區域立委/'+f+'.csv',sha256=sha(raw/(f+'.csv'))) for f in ['elbase','elcand','elctks','elprof']]
 shard=dict(schemaVersion=1,year=2020,nature='regular',electionDate='2020-01-11',office='legislative',ballot='regional',countyCode=county,county=name,
  mapRenderable=False,candidates=sum(ids.values(),[]),units=units,
  historicalReferenceScope=dict(version=refs['version'],date=refs['sourceDate'],unitCodes=allow),
  provenance=[dict(url=baseurl,sha256='84740535b1f4a9a8fec8ebfe8f7577889837b7639cd7f5e40ef8826c6ab2f69a',access='record',delivery='official_structured_village_as_published',members=members),
              dict(url=url,pdfPage=page,sha256=digest,access='record',delivery='official_constituency_town_scope')],
  verification=dict(cec=dict(status='record',delivery='electronic_original_archive'),nccu=dict(status='not_verified_at_village'),taiwanvotes=dict(status='not_verified_at_village'),decision='中选会当届村里原始分组。全乡镇、选区与已存正式父级对账。原合报不拆；历史参考图不作为当届准确边界。'))
 (out/(county+'.proposed.json')).write_text(json.dumps(shard,ensure_ascii=False,separators=(',',':'))+'\n')
 print(county,len(shard['units']),len(allow))
