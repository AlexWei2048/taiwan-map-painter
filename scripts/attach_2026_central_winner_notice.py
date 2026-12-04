#!/usr/bin/env python3
"""Reproduce notices for mayors/councils, never alter the result snapshot.
Usage: python3 scripts/attach_2026_central_winner_notice.py text.pdf sealed.pdf
Both PDFs are linked at https://web.cec.gov.tw/central/article/66572.
"""
import argparse
from collections import defaultdict
import hashlib
import json
from pathlib import Path
import re
import subprocess
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
FILE = 'https://web.cec.gov.tw/api/file/'
SOURCE = {
    'documentNumber': '中選務字第1153150417號', 'date': '2026-12-04',
    'articleUrl': 'https://web.cec.gov.tw/central/article/66572',
    'pdfUrl': FILE+'75e342d7-567e-48b9-bf11-bf9bf690df09.pdf',
    'sha256': '0200a50191f8d473a620b4d0122251b0bd6d7ca826f61df3ef5bb4a2c7e87794',
    'noticePdfUrl': FILE+'2eae0c24-ff64-4641-9bc8-34923b74d0a9.pdf',
    'noticeSha256': '85b21ca85709291a99fb5ae6f2be82aae14a9b4db69020d9f9b9dd349b9866a9',
}
COUNTY = str.maketrans('臺縣園雲義東蘭蓮門連', '台县园云义东兰莲门连')
PARTY = str.maketrans('國黨親勞動聯時會眾無進灣', '国党亲劳动联时会众无进湾')
ROW = re.compile(r'([男女])\s+\d{1,3}\.\d{1,2}\.\d{1,2}\s+(.+?)\s+([\d,]+)\s*$')
DIST = re.compile(r'第\s*(\d+)\s*選舉區')
HEADING = re.compile(r'([\u3400-\u9fff]{2}[縣市])第\s*\d+\s*屆議員選舉當選人名單')
# The original table uses multi-line names. Key is PDF page + gender + votes.
# Fragments are copied verbatim from the named rows, in the original reading order.
WRAPS = {
    (6,'女',3085):('宋雨蓁','Nikar‧Falong'),
    (7,'男',2785):('蘇錦雄','Paylang‧Caya'),
    (7,'男',1979):('吳國譽','La‧Is‧Amid'),
    (7,'男',2727):('馬見','Lahuy‧Ipin'),
    (7,'女',29533):('王妃天崩開局穿','越整頓霸凌者佀','廣洋'),
    (13,'男',1247):('施余興望','Tjakumay Tagaw'),
    (15,'男',1412):('高忠德','Takiludun．Anu'),
    (17,'女',998):('林秉君','kaying．','kuying．kalang'),
    (17,'男',1848):('曾國大','Masaw．Moto'),
    (18,'女',1972):('黃茹君','Haking Yuma’'),
    (22,'男',500):('石慶龍','Rungquan‧','Lhkatafatu'),
    (22,'男',2474):('全文才','Balan‧Soqluman'),
    (22,'女',8212):('林庭秝','Ali Walis'),
    (23,'女',341):('呂佶娜','Aniu‧Wuhsin'),
    (23,'男',273):('蔡嘉峻','Pisaw Hakaw'),
    (28,'女',1239):('孫湯玉惠','aly saku'),
    (29,'女',3520):('蔡依靜','Lamen‧Panay'),
    (29,'女',1931):('伊布．達納畢瑪','Ibu·Tanapinma'),
    (30,'男',2703):('楊清順','Cinsun Pawtawan'),
    (30,'男',2023):('章正輝','Lemaljiz‧Kusaza'),
}
# Exact document-specific print variants, not fuzzy matching.
VARIANTS = {
    'council:67000:07:005': ('黄肇輝','黃肇輝'),
    'council:67000:13:002': ('施余興望 Tjakumay Tagaw','施余興望（Tjakumay Tagaw）'),
    'council:10005:08:002': ('黃茹君 Haking Yuma’','黃茹君\nHaking Yumaʼ'),
    'council:10009:07:001': ('呂佶娜 Aniu‧Wuhsin','呂佶娜'),
    'council:10015:06:002': ('蔡依靜 Lamen‧Panay','蔡依靜\nLamenǸPanay'),
    'council:10014:14:001': ('章正輝 Lemaljiz‧Kusaza','章正輝\nLemal jiz•Kusaza'),
}

def need(ok, msg):
    if not ok:
        raise ValueError(msg)

def name_key(s):
    s = unicodedata.normalize('NFKC', s).translate(str.maketrans({'‧':'·','.':'·','’':"'",'啓':'啟','吴':'吳'}))
    return re.sub(r'\s','',s)

def source_name(base, lines, i, key):
    if key not in WRAPS or (key==(22,'女',8212) and base):
        return base
    fragments = WRAPS[key]
    context = [DIST.sub('',x).strip() for _,x in lines[max(0,i-4):i+5]]
    if base:
        context[context.index(DIST.sub('',lines[i][1]).strip())] = base
    need(all(x in context for x in fragments),f'Original wrapped name differs at {key}')
    return ' '.join(fragments)

def rows(text):
    pages=text.rstrip('\f').split('\f')
    need(len(pages)==35 and '1153150417' in pages[0],'Unexpected published document layout')
    lines=[(p,x) for p,page in enumerate(pages,1) for x in page.splitlines()]
    results=defaultdict(list); markers=defaultdict(list); county=None
    for i,(page,line) in enumerate(lines):
        if header:=HEADING.search(line):
            county=header[1].translate(COUNTY)
        d=DIST.search(line)
        if county and d:
            markers[county].append((i,int(d[1])))
        if not (m:=ROW.search(line)):
            continue
        left=DIST.sub('',line[:m.start()]).strip()
        g,raw_party,num=m.groups()
        votes=int(num.replace(',',''))
        if county:
            office,region,name='council',county,left
        else:
            office,region,name='mayor',left[:3].translate(COUNTY),left[3:].strip()
        name=source_name(name,lines,i,(page,g,votes))
        party='无党籍' if raw_party=='無' else raw_party.translate(PARTY)
        results[office,region].append((i, page, name, g, party, votes))
    return results,markers

def build(snapshot, text):
    groups, markers=rows(text)
    contests={d['contest_id']:d for d in snapshot['contests']}
    db=defaultdict(lambda:defaultdict(list))
    for c in snapshot['candidacies']:
        d=contests[c['contest_id']]
        office=d['election_id'].removeprefix('2026-')
        if office in ('mayor','council') and c['elected_official'] is True:
            db[office,d['county_name']][d['contest_id']].append(c)
    need(groups.keys()==db.keys() and len(db)==44,'Official office/county coverage differs from current results')
    notes=[]; checked=defaultdict(int)
    for (office,county), group in groups.items():
        output=[]; remaining=group[:]
        districts=db[office,county]
        marked={n for _,n in markers[county]}
        if office=='council':
            need(marked=={int(d.rsplit(':',1)[1]) for d in districts}, f'Wrong district labels for {county}')
        for did,candidates in sorted(districts.items()):
            seats=contests[did]['seats']
            block,remaining=remaining[:seats],remaining[seats:]
            need(seats==len(candidates)==len(block),f'Official elected count differs at {did}')
            if office=='council':
                n=int(did.rsplit(':',1)[1])
                markers_in_block=[j for j,k in markers[county] if k==n and block[0][0]-2<=j<=block[-1][0]+2]
                need(markers_in_block,f'Official printed district does not align with {did}')
            used=set()
            for _,page,name,gender,party,votes in block:
                matches=[]
                for c in candidates:
                    cid=c['candidate_id']
                    opening=c['candidate_name_official']
                    variant=VARIANTS.get(cid)==(name,opening)
                    if ((name_key(name)==name_key(opening) or variant)
                        and (gender,party,votes)==(c['gender'],c['party_name'],c['votes'])):
                        matches.append((cid,opening,variant))
                need(len(matches)==1,f'Unmatched/ambiguous winner in PDF p{page}, {did}: {name} {votes}')
                cid,opening,variant=matches[0]
                need(cid not in used,f'Duplicate published winner: {cid}')
                used.add(cid)
                result=dict(contestId=did,candidateId=cid,name=name,gender=gender,party=party,votes=votes,page=page)
                if variant:
                    result['openingNameAsStored']=opening
                output.append(result);checked[office]+=1
            need(len(used)==seats,f'Incomplete block: {did}')
        need(not remaining,f'Unexpected extra winners for {office}, {county}')
        notes.append(dict(office=office,county=county,**SOURCE,winners=output))
    need(dict(checked)=={'mayor':22,'council':919},f'Unexpected total: {dict(checked)}')
    return notes

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('text_pdf',type=Path)
    parser.add_argument('sealed_pdf',type=Path)
    opts=parser.parse_args()
    for path,field in [(opts.text_pdf,'sha256'),(opts.sealed_pdf,'noticeSha256')]:
        need(hashlib.sha256(path.read_bytes()).hexdigest()==SOURCE[field],f'Original PDF fingerprint mismatch: {path.name}')
    text=subprocess.check_output(['pdftotext','-layout',str(opts.text_pdf),'-'],text=True,encoding='utf-8')
    asset=ROOT/'assets/history-2026-winner-notices.json'
    old=json.loads(asset.read_text())
    other=[n for n in old['winnerNotices'] if n['documentNumber']!=SOURCE['documentNumber']]
    need(all(n['office']=='township' for n in other), 'Another mayor or council notice already exists; reconcile manually')
    snapshot=json.loads((ROOT/'assets/history-2026.json').read_text())
    notes=build(snapshot,text)
    old['winnerNotices']=other+notes
    asset.write_text(json.dumps(old,ensure_ascii=False,indent=2)+'\n')
    print('Verified 22 mayor winners and 919 council winners across 243 districts; baseline vote data unchanged.')

if __name__=='__main__':
    main()
