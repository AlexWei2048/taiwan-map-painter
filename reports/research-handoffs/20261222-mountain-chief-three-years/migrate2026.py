"""Run after materialize.py, before patch.py. Move exact existing town scopes without duplicating formal values."""
from pathlib import Path
import json
root=Path('/tmp/isl1253/main');src=Path(__file__).parent;m=root/'assets/village-elections/manifest.json';d=json.loads(m.read_text());old=next(x for x in d['datasets'] if x['id']=='2026-township-regional');new=next(x for x in d['datasets'] if x['id']=='2026-township-mountain');sp=src/'scope-index.json';scope=json.loads(sp.read_text());proof={}
for c in ['65000','68000','66000','64000']:
 op=root/f'assets/village-elections/2026-township-regional/{c}.json';np=root/f'assets/village-elections/2026-township-mountain/{c}.json';a=json.loads(op.read_text());b=json.loads(np.read_text());by={(u['townOfficial'],u['nameOfficial']):u for u in a['units']};pa={u['id']:str(u['number']) for u in a['candidates']};pb={u['id']:str(u['number']) for u in b['candidates']};ids={};missing=0
 for u in b['units']:
  prior=by[u['townOfficial'],u['nameOfficial']];assert prior['statistics']==u['statistics'] and {pa[i]:v for i,v in prior['votes']}=={pb[i]:v for i,v in u['votes']}
  ids[u['id']]=prior['id'];u['id']=prior['id'];u['previousBallotClassification']='regional';missing+=prior.get('sourceCode') is None
 b['historicalReferenceScope']['unitCodes']={ids[i]:v for i,v in b['historicalReferenceScope']['unitCodes'].items()};scope['2026-'+c]={ids[i]:v for i,v in scope['2026-'+c].items()}
 b['provenance'].extend([dict(p,retainedFromPriorRegionalShard=True) for p in a['provenance']]);b['verification']['previousRegionalScopeMove']={'unitsUnchanged':len(b['units']),'voteCellsUnchanged':sum(len(u['votes']) for u in b['units']),'statisticsFieldsUnchanged':4*len(b['units']),'officialSourceCodeFieldsNewlyConfirmed':missing,'originalUnitIdsPreserved':True,'noDuplicateFormalData':True}
 np.write_text(json.dumps(b,ensure_ascii=False,separators=(',',':'))+'\n');proof[c]=dict(b['verification']['previousRegionalScopeMove'],originalFile=str(op.relative_to(root)),newFile=str(np.relative_to(root)),originalMapAssociations=len(a['units']))
old['counties']=[x for x in old['counties'] if x['code'] not in proof];old['unitCount']-=38;old['candidateVoteCells']-=104;old['parentChecks']-=39;old['coverage']['expectedCounties']=old['coverage']['includedCounties']=13;old['coverage']['scope']='普通乡镇市长13县；四直辖市六山地自治区长旧regional记录按实际D1票种搬移至独立mountain数据集，原数据及ID全保留，不重复统计。'
new['coverage']['scope']+='；2026为从既有regional分片准确迁移至D1 mountain，原38村/104票格/152统计及已显示范围均不计新增，补原当届官方村里代码，保留原单位ID及证据。'
m.write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n');sp.write_text(json.dumps(scope,ensure_ascii=False,separators=(',',':'))+'\n');(src/'2026-scope-migration-proof.json').write_text(json.dumps(proof,ensure_ascii=False,indent=2)+'\n')
