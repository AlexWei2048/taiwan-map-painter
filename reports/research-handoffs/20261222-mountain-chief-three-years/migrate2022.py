"""Move existing 2022 mountain-chief scope without double counting; preserve official station-level provenance."""
from pathlib import Path
import json
root=Path('.');src=Path(__file__).parent
m=root/'assets/village-elections/manifest.json';data=json.loads(m.read_text());old=next(d for d in data['datasets'] if d['id']=='2022-township-regional');new=next(d for d in data['datasets'] if d['id']=='2022-township-mountain')
proof={}
for code in ['65000','68000','66000','64000']:
 op=root/f'assets/village-elections/2022-township-regional/{code}.json';np=root/f'assets/village-elections/2022-township-mountain/{code}.json'
 a=json.loads(op.read_text());b=json.loads(np.read_text());prior={u['id']:u for u in a['units']};assert set(prior)=={u['id'] for u in b['units']}
 for u in b['units']:
  p=prior[u['id']];assert p['statistics']==u['statistics'] and dict(p['votes'])==dict(u['votes']) and p['contestId']==u['contestId'] and p['sourceCode']==u['sourceCode']
  for key in ['electorate','originalSourceCode','sourceCodeStatus','sourceGroup','stationIds','sourceRows','stationSourceGrain']:
   if key in p:u[key]=p[key]
  u['previousBallotClassification']='regional'
 b['provenance'].extend([dict(p,retainedFromPriorRegionalShard=True) for p in a['provenance']])
 b['verification']['previousRegionalScopeMove']={'unitsUnchanged':len(b['units']),'voteCellsUnchanged':sum(len(u['votes']) for u in b['units']),'statisticsFieldsUnchanged':4*len(b['units']),'originalUnitIdsPreserved':True,'noDuplicateFormalData':True,'priorAcceptance':a['acceptance']}
 np.write_text(json.dumps(b,ensure_ascii=False,separators=(',',':'))+'\n')
 proof[code]=dict(b['verification']['previousRegionalScopeMove'],originalFile=str(op),newFile=str(np),priorMapAssociations=len(a['units']))
old['counties']=[c for c in old['counties'] if c['code'] not in proof];old['unitCount']-=37;old['candidateVoteCells']-=130;old['parentChecks']-=44
old['coverage']={'status':'complete','expectedCounties':13,'includedCounties':13,'scope':'普通乡镇市长13县；四直辖市六山地少数民族区长按实际票种搬移至mountain，保留原始ID及逐所、正式来源。'}
new['coverage']['scope']+='；2022既有regional分片37村、130票格、148统计、37原参考图已精确复核并按票种移动；不计新增。'
m.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n')
(src/'2022-scope-migration-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
