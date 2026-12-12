import hashlib, json, sys
from collections import Counter
from pathlib import Path
items = [
 ('南竿鄉','介壽村(1-6鄰)', ['介壽村'],[1,6]),
 ('南竿鄉','介壽村(7-16鄰)', ['介壽村'],[7,16]),
 ('南竿鄉','復興村',['復興村'],None),
 ('南竿鄉','福沃村',['福沃村'],None),
 ('南竿鄉','清水村',['清水村'],None),
 ('南竿鄉','珠螺村、馬祖村、四維村',['珠螺村','馬祖村','四維村'],None),
 ('南竿鄉','仁愛村、津沙村',['仁愛村','津沙村'],None),
 ('北竿鄉','塘岐村、后沃村',['塘岐村','后沃村'],None),
 ('北竿鄉','坂里村、白沙村、芹壁村、橋仔村',['坂里村','白沙村','芹壁村','橋仔村'],None),
 ('莒光鄉','青帆村、田沃村、西坵村',['青帆村','田沃村','西坵村'],None),
 ('莒光鄉','大坪村、福正村',['大坪村','福正村'],None),
 ('東引鄉','中柳村、樂華村',['中柳村','樂華村'],None)
]
sha = '18a6fcb6921aab5c5354ba1f3835c425ed8df37c198c5d69fe8a5b7a14fe14ca'
assert hashlib.sha256(Path(sys.argv[1]).read_bytes()).hexdigest() == sha
rows = [dict(station=f'{i:04}',town=t,scopeAsPrinted=s,members=m,neighborhoodRange=n,
             unitType='joint_villages_no_split' if len(m)>1 else 'part_of_village' if n else 'single_village')
        for i,(t,s,m,n) in enumerate(items,1)]
assert Counter(r['town'] for r in rows) == {'南竿鄉':7,'北竿鄉':2,'莒光鄉':2,'東引鄉':1}
members=Counter((r['town'],v) for r in rows for v in r['members'])
assert len(members)==22 and [k for k,v in members.items() if v>1]==[('南竿鄉','介壽村')]
assert sorted(n for r in rows if r['neighborhoodRange'] for n in range(r['neighborhoodRange'][0],r['neighborhoodRange'][1]+1)) == list(range(1,17))
assert sum(r['unitType']=='joint_villages_no_split' for r in rows)==7
data=dict(schemaVersion=1, electionDate='2026-11-28',countyCode='09007',countyOfficial='連江縣',
          offices=['mayor','council','township'],scope='official_bulletin_precinct_assignment_only',
          source=dict(url='https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/06%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1/115%E5%B9%B4/22%E9%80%A3%E6%B1%9F%E7%B8%A3/115%E5%B9%B4%E9%80%A3%E6%B1%9F%E7%B8%A3-%E7%AC%AC%E4%BA%8C%E9%81%B8%E5%8D%80%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1.pdf#page=5',pdfPage=5,sha256=sha),
          secondarySource='https://www.dongyin.gov.tw/Chhtml/Detail/2618?mcid=114532',
          differences=[
           dict(station='0002',field='venue',bulletin='國立馬祖高級中學禮堂',newspaper='國立馬祖高級中學體育館',status='unresolved_venue_label_only'),
           dict(station='0004',field='villageSpelling',bulletin='福沃村',newspaper='福澳村',status='keep_bulletin_spelling'),
           dict(station='0008',field='villageSpelling',bulletin='后沃村',newspaper='后澳村',status='keep_bulletin_spelling'),
           dict(station='0010',field='villageSpelling',bulletin='田沃村',newspaper='田澳村',status='keep_bulletin_spelling')],
          precincts=rows)
out=Path(sys.argv[2]); result=json.dumps(data,ensure_ascii=False,indent=2)+'\n'
if out.exists():
    assert out.read_text() == result
else:
    out.write_text(result)
print('PASS: source digest; 12 stations, 4 townships, 22 village labels, 16 nonoverlapping Jie-shou neighborhoods, 7 joint village scopes')
