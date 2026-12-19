"""Extract and check the 2020–2024 statutory regional districts. No geometry inferred."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
from collections import Counter

SOURCES={
 '2020':('https://web.cec.gov.tw/api/file/7cd04cb7-f961-48b3-a62d-44241fec9b38.pdf','64ca7a6aeef4887d23385009a45285dbaa7a9f24b8b1b9a6442c07a95a0c888f','1083150480'),
 '2024':('https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg029210/ch02/type3/gov15/num3/Eg.pdf','46ad4300153853bbcd71598368eb051f8ea980e88c9b743a658fd2eeb5c7aa9e','1123150437'),
 'minutes':('https://web.cec.gov.tw/api/file/b51d3143-5b58-42cf-a6dd-9d1ca621738f.pdf','a8f2709fabab7c9589f07d4ccc3a4281794bd16e42048b6d1aef30b64add4fae',None),
 'city':('https://ws.tycg.gov.tw/Download.ashx?n=5qGD5ZyS5biC5pS%2F5bqc5YWs5ZGKLnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvMTYyL1JlbEZpbGUvMTU1OTcvMTAzMjc3OS%2FmoYPlnJLluILmlL%2FlupzlhazlkYoucGRm','1d4fb8f4fdb4e172169f5590769f1fdd15e6dcc0411fca2ba4cd876c00c91314','11002022371'),
}
COUNTIES='臺北市 新北市 桃園市 臺中市 臺南市 高雄市 新竹縣 苗栗縣 彰化縣 南投縣 雲林縣 嘉義縣 屏東縣 宜蘭縣 花蓮縣 臺東縣 澎湖縣 基隆市 新竹市 嘉義市 金門縣 連江縣'.split()
SIMPLE=dict(zip(COUNTIES,'台北市 新北市 桃园市 台中市 台南市 高雄市 新竹县 苗栗县 彰化县 南投县 云林县 嘉义县 屏东县 宜兰县 花莲县 台东县 澎湖县 基隆市 新竹市 嘉义市 金门县 连江县'.split()))
# Hand-read from stamped city announcement p1; source byte identity checked below.
SPLITS=[
 (1,'桃園區','會稽里','檜樂里'),(1,'桃園區','寶山里','寶民里'),
 (3,'中壢區','洽溪里','青溪里'),(3,'中壢區','復興里','興華里'),
 (3,'中壢區','忠福里','興福里'),(4,'桃園區','新埔里','經國里'),
]


def norm(s):
    return re.sub(r'\s+','',s)


def read(path):
    return json.loads(path.read_text())


def parse(text):
    rows, totals={},{}
    county=current=None
    begun=False
    cc='('+'|'.join(COUNTIES)+')'
    for p,page in enumerate(text.split('\f'),1):
        for line in page.splitlines():
            line=norm(line)
            if '區域選出立法委員73人' in line:
                begun=True
                continue
            if not begun:
                continue
            if '（二）原住民選出' in line:
                assert Counter(c for c,_ in rows)==totals and len(rows)==73
                return rows
            if not line or line=='人' or line.isdecimal() or line.startswith(('行政院公報','選舉區名額備註')):
                continue
            if m:=re.fullmatch(cc+r'計(\d+)人?',line):
                county=m[1]
                totals[county]=int(m[2])
                current=None
                continue
            if m:=re.fullmatch(cc+r'選舉區：\1(?:。)?1(?:人)?',line):
                rows[m[1],1]={'pages':[p],'scope':m[1]}
                totals[m[1]]=1
                county=current=None
                continue
            if m:=re.fullmatch(r'第(\d+)選舉區：(1人?)?',line):
                assert county,line
                current=(county,int(m[1]))
                assert current not in rows,current
                rows[current]={'pages':[p],'scope':''}
                continue
            assert current and re.fullmatch(r'[\u3400-\u9fff0-9、。－，（）]+',line),(p,line)
            rows[current]['scope']+=line
            if p not in rows[current]['pages']:
                rows[current]['pages'].append(p)
    raise AssertionError('statutory table stop not located')


def villages(s):
    subset=[]
    for district, words, n in re.findall(r'([\u3400-\u9fff]+區)－([\u3400-\u9fff、]+)等(\d+)里',s):
        keys=words.split('、')
        assert len(set(keys))==len(keys)==int(n) and all(k.endswith('里') for k in keys)
        subset.extend((district,v) for v in keys)
    assert s.count('－')==len({d for d,_ in subset})
    return set(subset)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('originals',type=Path)
    p.add_argument('repo',type=Path)
    p.add_argument('--output',type=Path)
    a=p.parse_args()
    texts={}
    filenames={'2020':'20','2024':'gaz24','minutes':'minutes','city':'city'}
    for k,(_,sha,number) in SOURCES.items():
        f=a.originals/(filenames[k]+'.pdf')
        assert hashlib.sha256(f.read_bytes()).hexdigest()==sha
        if k!='city':
            texts[k]=subprocess.check_output(['pdftotext','-layout',str(f),'-'],text=True)
            if number:
                assert number in norm(texts[k])
    minutes=texts['minutes'].split('\f')
    assert '桃園區青溪里' in norm(minutes[2]) and '桃園區經國里' in norm(minutes[3])
    a20,a24=[parse(texts[y]) for y in ('2020','2024')]
    assert a20.keys()==a24.keys() and len(a24)==73
    matches={}
    for y in ('2020','2024'):
        records=read(a.repo/f'assets/history-legislative-{y}.json')['contests']
        rows=[r for r in records if r['electorate']=='regional']
        keys={(r['county_name'],int(re.search(r'第(\d+)选区',r['district_name'])[1])):r for r in rows}
        assert len(rows)==len(keys)==73
        assert keys.keys()=={(SIMPLE[c],n) for c,n in a24}
        assert all(r['seats']==1 for r in rows)
        matches[y]=keys
    changes={k for k in a24 if a20[k]['scope']!=a24[k]['scope']}
    assert changes=={('桃園市',1),('桃園市',3),('桃園市',4)}
    for c,n in changes:
        old,new=[villages(z[c,n]['scope']) for z in (a20,a24)]
        assert not old-new
        assert new-old=={(d,v) for i,d,_,v in SPLITS if i==n}
        assert {(d,v) for i,d,v,_ in SPLITS if i==n}<=old&new
    tasks=[r for r in read(a.repo/'reports/backfill-task-library.json')['records']
           if r['year']==2024 and r['office']=='legislative' and r['field']=='boundary_verification' and r['county']!='全部地区']
    assert len(tasks)==22
    doc={'schemaVersion':1,'sources':{k:dict(url=u,sha256=s,document_number=n) for k,(u,s,n) in SOURCES.items()},
         'compared_regional_districts':73,'unchanged_scope_labels':70,
         'scope_label_changes':3,'geometry_status':'not_verified',
         'taskIds':[r['taskId'] for r in tasks],
         'six_village_splits':[dict(district=n,urban_district=d,parent=v,new_village=w,effective='2022-03-01',city_pdf_page=1)
                               for n,d,v,w in SPLITS],
         'regional':[dict(county_original=c,county=SIMPLE[c],district=n,seats=1,
                     sources={y:a[c,n] for y,a in [('2020',a20),('2024',a24)]},
                     canonicalContestIds={y:m[SIMPLE[c],n]['contest_id'] for y,m in matches.items()})
                  for c,n in a24],
         'clarification':{'minutes_page':3,'minutes_printed_prefix':'桃園區','operative_district':'中壢區',
                          'affected_district':3,'city_announcement_page':1,
                          'reason':'Final gazette and stamped city announcement agree on 中壢區.'}}
    if a.output:
        a.output.write_text(json.dumps(doc,indent=2,ensure_ascii=False)+'\n')
    else:
        assert doc==read(Path(__file__).with_name('evidence.json'))
    print('Verified 73 single-seat regional districts in both terms; three statutory list changes and six daughter villages.')


if __name__=='__main__':
    main()
