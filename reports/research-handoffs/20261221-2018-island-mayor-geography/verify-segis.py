import json, collections
from pathlib import Path
import hashlib,sys
p=Path(sys.argv[1] if len(sys.argv)>1 else '/tmp/island-next')
codes={'10016':'penghu','09020':'kinmen','09007':'lienchiang'}
a=[json.loads(l) for l in (p/'segis-history-2019.jsonl').open()]
state={}; removal={}
for x in a:
    code=x['id']; ac=x['act']; d=x['data']
    if code[:5] not in codes or x['time']>'10709': continue
    if ac in ('init','add'): state[code]={'attrs':d['data'],'geo':d['geoid'],'lastGeo':x['time']}
    elif ac=="remove": removal[code]=x["time"]
    elif ac=='data-change': state[code]['attrs']=d['new']
    elif ac=='geo-change': state[code].update(geo=d['geoid'],lastGeo=x['time'])
audit={}
for code, f in codes.items():
    rs=[dict(id=k,**v) for k,v in state.items() if k.startswith(code) and v["lastGeo"]>=removal.get(k,"")]
    mapkeys=collections.defaultdict(list)
    for r in rs: mapkeys[r['attrs']['TOWN_ID'],r['attrs']['VILLAGE']].append(r)
    compared=[]
    missing=[]
    if f!='lienchiang':
        for u in json.load((p/(f+'-verified.json')).open())['units']:
            vv=mapkeys[u['townCode'],u['village']]
            if len(vv)!=1: missing.append((u['town'],u['village'],u['townCode'],len(vv)))
            else: compared.append({'cecVillageCode':u['officialVillageCode'],'segisId':vv[0]['id'],'geoId':vv[0]['geo']})
    audit[code]={'stateCount':len(rs),'lastGeometry':dict(collections.Counter(x['lastGeo'] for x in rs)),'matched':compared,'unmatched':missing}
aliases=[]
for county, code, raw, formal in [
    ('10016','10016010-031','?裡里','嵵裡里'),
    ('10016','10016020-022','?葉村','菓葉村'),
]:
    v=state[code]
    contest=json.load((p/'penghu-verified.json').open())
    units=[u for u in contest['units'] if u['village']==formal]
    assert len(units)==1 and v['attrs']['VILLAGE']==raw
    cid=units[0]['officialVillageCode']
    assert code==cid[:8]+'-'+cid[-3:]
    aliases.append(dict(id=code,sourceName=raw,officialPrintName=formal,formalCode=cid,geoid=v['geo']))
for code,name,exact,total in [('10016','penghu',94,96),('09020','kinmen',37,37),('09007','lienchiang',0,22)]:
    x=audit[code]
    assert x['stateCount']==total and len(x['matched'])==exact and x['lastGeometry']=={'10706':total}
    assert all(f"{y['cecVillageCode'][:8]}-{y['cecVillageCode'][-3:]}"==y['segisId'] for y in x['matched'])
    assert not any(e['id'].startswith(code) and e['time']=='10709' for e in a)
audit={'fixedSource':'https://github.com/ronnywang/segis-village/blob/b16f8539f984b7bfe6447f9793e062fad5af2504/history.jsonl',
       'indexSha256':hashlib.sha256((p/'segis-history-2019.jsonl').read_bytes()).hexdigest(),
       'scope':'June/September comparison; this is a historical reference candidate, not an official SHP or election-day legal geometry',
       'open':['Download and verify all shortlisted geoid blobs','Confirm reusable distribution terms for converted geometries','Verify effective dates of Penghu changes and Lienchiang county report case'],
       'exactJoinBasis':'official election print name + historic SEG is town ID + independently mapped village-code suffix',
       'documentedEncodingAliases':aliases,'county':audit}
(p/'segis-replay-2018-islands.json').write_text(json.dumps(audit,ensure_ascii=False,indent=2)+'\n')
print([(c,v['stateCount'],len(v['matched']),len(v['unmatched'])) for c,v in audit['county'].items()], [(e['id'],e['geoid']) for e in aliases])
