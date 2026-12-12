"""Verify dated administrative scopes separately from vote-bearing units."""
import gzip, hashlib, json, sys
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
RAW=ROOT/'sources/villages/raw/notices'
OUT=ROOT/'assets/village-precincts'
def read(p):return json.loads(p.read_bytes())
def save(p,doc):
    if '--check' in sys.argv:
        assert read(p)==doc,p
    else:p.write_text(json.dumps(doc,ensure_ascii=False,indent=2)+'\n')
def digest(b):return hashlib.sha256(b).hexdigest()

def original(file,url):
    p=RAW/(file+'.gz')
    return dict(url=url,file=str(p.relative_to(ROOT)),sha256=digest(gzip.decompress(p.read_bytes())))

def review():
    pr=read(ROOT/'sources/villages/2012-2024-offshore-evidence.json')
    for item in pr.values():
        for f,sha in item['sha256'].items():assert digest((ROOT/item['directory']/f).read_bytes())==sha
    km=read(ROOT/pr['668']['directory']/'evidence.json')
    lc=read(ROOT/pr['666']['directory']/'evidence.json')
    old,current=lc['elections']
    assert old['date']=='2012-01-14' and current['date']=='2024-01-13'
    names=[v for r in old['precincts'] for v in r['scopeAsPrinted']]
    assert len(names)==len(set(names))==22 and len(old['precincts'])==8
    historical=dict(date=old['date'],countyCode='09007',nature='regular',sources=[original('bulletin2012.pdf',lc['sources']['bulletin2012'])],
        locator='公报正面第二项',scope='nominal_only',rows=old['precincts'],returnCoverage='not_assessed',allowAllocation=False)
    save(OUT/'2012-lienchiang-notice.json',historical)
    # Manual review of both scanned pages. Preserve the published order, including
    # the difference between 2012 and 2024. Never infer coverage from venue names.
    scopes=['介壽村','介壽村','復興村、福沃村','清水村、珠螺村','仁愛村、津沙村、馬祖村、四維村',
            '塘岐村、后沃村','坂里村、白沙村、芹壁村、橋仔村','青帆村、田沃村、西坵村','大坪村、福正村','中柳村、樂華村']
    lien=[]
    for n,(s,r) in enumerate(zip(scopes,current['precincts'],strict=True),1):
        assert int(r['number'])==n
        lien.append(dict(station=r['number'],town=r['town'],villages=s.split('、'),page=1 if n<=4 else 2,
                         neighborhoods=r['neighborhoods'],originalResearchTranscription=r['scopeAsAnnounced']))
    assert lien[0]['neighborhoods']==list(range(1,7)) and lien[1]['neighborhoods']==list(range(7,17))
    kin=[]
    for k,t,v,n,counts,joint in km['data']['precincts']:
        kin.append(dict(station=k,town=t,ordinaryVillage=v,neighborhoodText=n,
                        indigenousTownwide=joint,workbookRow=int(k)+4))
    assert len(kin)==95 and sum(r['indigenousTownwide'] for r in kin)==6
    checks=[]
    for idx,field in enumerate(km['data']['fields']):
        key='2024-'+('president-regional' if field=='president' else field.replace('_','-'))
        returns=read(OUT/(key+'.json'))
        assert returns['date']==current['date']
        for code,n in [('09020',95),('09007',10)]:
            s=read(ROOT/f'assets/village-elections/{key}/{code}.json')
            records={r[0]:(u,r) for u in s['units'] for r in returns['byUnit'][u['id']]}
            assert len(records)==n
            if code=='09020':
                for num,town,name,txt,counts,joint in km['data']['precincts']:
                    u,r=records[num]
                    assert u['townOfficial']==town and r[6]==counts[idx]
                    if idx>=3:
                        assert (r[6]>0)==joint
                        if joint:assert u['unitType']=='combined'
                    else:assert u['nameOfficial']==name
            else:
                for item,reported in zip(lien,current['precincts'],strict=True):
                    u,r=records[item['station']]
                    assert u['townOfficial']==item['town']
                    assert set(u['nameOfficial'].split('、'))==set(item['villages'])
                    if field=='legislative_regional':assert r[7]==reported['regionalCandidateVotesAsReported']
        checks.append(dict(dataset=key,kinmenElectorates=95,lienchiangScopes=10))
    src=[original('announcement2024.pdf',lc['sources']['announcement2024'])]
    save(OUT/'2024-lienchiang-notice.json',dict(date=current['date'],nature='regular',countyCode='09007',
        notice='連選一字第1123150108號',sources=src,rows=lien,allowAllocation=False,
        adjudication='原件第 2 页第 6 所列塘岐、后沃，第 7 所列坂里、白沙、芹壁、桥仔。五种票原表均一致。第 7 所包含桥仔村。研究转录的澳字依公告及票表改回沃。保留 2012 年第 4 所原配置。'))
    src=[original(fn,km['sources'][key]['url']) for fn,key in [('geography.pdf','geography'),('workbook.xls','workbook')]]
    assert [x['sha256'] for x in src]==[km['sources'][k]['sha256'] for k in ['geography','workbook']]
    save(OUT/'2024-kinmen-notice.json',dict(date=current['date'],nature='regular',countyCode='09020',sources=src,
        rows=kin,allowAllocation=False,scope='普通辖邻与少数民族全乡镇集中开票范围分列。第 4 所取公告所辖东门里 26–31 邻。'))
    save(ROOT/'reports/village-offshore-notices.json',dict(newNotices=113,newStationReturns=0,checks=checks,
        scope='分票种关联已入库逐所表。2012 仅收录公告，所有合并范围不分摊。',pending=['2012 连江原始票表','当届边界与跨年同一性']))
if __name__=='__main__':review()
