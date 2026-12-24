import json,pathlib,copy,hashlib,sys
from opencc import OpenCC
D=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'stage');P=pathlib.Path('.');norm=OpenCC('t2s').convert
load=lambda p:json.load(open(p))
def save(p,d):
 p=pathlib.Path(p);p.parent.mkdir(parents=True,exist_ok=True);p.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
proof=load('proof.json');geo=load('10013-geometry.json');G={x['id']:x for x in geo}
manifest=load(D/'assets/village-elections/manifest.json')
proofpath='reports/research-handoffs/20261224-pingtung-whole-groups/proof.json'
for b,q in proof['ballots'].items():
 f=D/f'assets/village-elections/2026-council-{b}/10013.json';s=load(f)
 old=copy.deepcopy(s);n=len(q['accepted']);assert n=={'plains':24,'mountain':9}[b]
 refs={}
 for a in q['accepted']:
  r,o=a['row'],a['raw'];members=r['reported_scope'].split('、')
  assert a['taiwanVotes']['matchesOriginalGroupTotals'] and a['referencePins']
  codes=a['scopeCodes'];tc=codes[0][:8];assert all(k[:8]==tc for k in codes)
  u={'id':'2026-11-28:'+r['contest_id']+':'+r['historical_town']+':'+r['reported_scope'],
    'county':s['county'],'countyOfficial':'屏東縣','countyCode':'10013','town':G[codes[0]]['town'],'townOfficial':r['historical_town'],'townCode':tc,'townCodeStatus':'same_election_cec_directory',
    'name':norm(r['reported_scope']),'nameOfficial':r['reported_scope'],'sourceCode':None,'sourceCodeStatus':'combined_original_reporting_unit_no_member_allocation','districtCode':r['contest_id'][-2:],'contestId':r['contest_id'],'unitType':'combined',
    'sourceGrain':'explicit_station_village_mapping','statistics':o['statistics'],'votes':[[k[0],k[2]] for k in o['votes']],'stationIds':[r['station']],
    'sourceRows':[a['sourceRow']],'stationEvidence':[{'id':r['station'],'sourcePR':681,'sourceFile':'sources/history-expansion/research/2026-pingtung-council-precincts/'+b+'.csv','sourceRow':a['sourceRow'],'sourcePdfPages':r['source_pdf_pages'],'scopeFile':'reports/research-handoffs/20261222-pingtung-2026-indigenous-villages/'+b+'-scope-sanitized.json'}],
    'printedVillageLabels':members,'sourceId':'20261224-pingtung-681-869-whole-groups','verification':'source_and_parent_reconciled','boundaryStatus':'missing','comparability':'unverified'}
  assert all(x['id']!=u['id'] and r['station'] not in x['stationIds'] for x in s['units'])
  assert sum(k[1] for k in u['votes'])==u['statistics']['valid_votes']
  refs[u['id']]=a['referencePins'];s['units'].append(u);a['unit']=u
 s['wholeGroupReference2026']={k:v for k,v in s['scopedReference'].items() if k not in ['unitCodes','source']};s['wholeGroupReference2026'].update(kind='nlsc-2026-11-26-original-combined-return',unitCodes=refs)
 s['coverage']['selectedWholeGroups']=n;s['coverage']['remainingWithheldCombinedStations']=s['coverage']['withheldCombinedStations']-n
 s['acceptance']['selectedWholeGroups']=n;s['acceptance']['wholeGroupEvidence']=proofpath
 s['verification']['decision']+=' 2026-12-24 追加独立原印整组合报；不拆票、非当届法定边界，其他范围保留待核。'
 ds=next(ds for ds in manifest['datasets'] if ds['id']=='2026-council-'+b);ds['unitCount']+=n;ds['candidateVoteCells']+=sum(len(z['unit']['votes']) for z in q['accepted']);ds['parentChecks']+=sum(4+len(z['unit']['votes'])+len(z['scopeCodes']) for z in q['accepted'])
 m=next(c for c in ds['counties'] if c['code']=='10013')
 m['units']=len(s['units']);m['combined']=n;m['villages']=len(old['units']);m['towns']=len({x['townCode'] for x in s['units']})
 assert s['units'][:len(old['units'])]==old['units'];save(f,s)
 print(b,len(old['units']),len(s['units']),sum(u['statistics']['valid_votes'] for u in s['units']))
save(D/'assets/village-elections/manifest.json',manifest)
save(D/'assets/village-history/2026-11-26-council-canonical/10013.json',geo)
save(D/proofpath,proof)
