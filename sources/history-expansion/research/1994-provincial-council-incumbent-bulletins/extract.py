"""Check seven 1994 provincial-council bulletins for ten known incumbency conflicts.
Each original is one page. The observations are manual transcriptions of the
office and biography columns; the code keys and compares them to named sources.
"""
import argparse
import csv
import hashlib
import html
import json
import re
import subprocess
from pathlib import Path
from urllib.parse import quote

CEC='https://bulletin.cec.gov.tw/'
FOLDER='01選舉公報/08省議員/083年/'
NCCU='https://vote.nccu.edu.tw/cec/'
CONTESTS={
 'tp':('07','臺北縣','01|001'),
 'hc':('11','新竹縣','01|004'),
 'tnc':('21','臺南縣','01|011'),
 'kl':('08','基隆市','01|017'),
 'tc':('13','臺中市','01|019'),
 'cy':('18','嘉義市','01|020'),
 'tn':('20','臺南市','01|021'),
}
# n, name, primary-source evidence class and locator, observation, supporting archive key
EVIDENCE={
 'tp':[(5,'陳照郎','past_or_undated_role','經歷','履歷列臺灣省議員，未注明仍任職。',None)],
 'hc':[(5,'邱鏡淳','confirmed_current','現職','現職開頭明列臺灣省議會議員。',None)],
 'tnc':[(2,'方醫良','prior_term_only','經歷','履歷列臺灣省議會第八、九屆議員，未明列現任。',None),
        (9,'謝鈞惠','dated_term_activity','經歷','履歷列第七、八、九屆省議員；檔案局有1994年2月任內提案記錄。', 'hsieh'),
        (10,'謝三升','confirmed_current','職業','職業直接印「現任省議員」。',None)],
 'kl':[(7,'劉文雄','confirmed_current','職業','職業直接印「省議員」，且經歷亦列省議員。',None)],
 'tc':[(4,'賴誠吉','dated_term_activity','經歷','履歷列第九屆省議員；檔案局第九屆第九次大會提案文件日期為1994-11-04。', 'lai'),
       (7,'張溫鷹','confirmed_current','職業','職業列省議員、醫師。',None)],
 'cy':[(1,'黃永欽','prior_term_only','經歷','履歷列臺灣省議會第六、七、八、九屆議員，未明列現任。',None)],
 'tn':[(1,'蔡介雄','dated_term_activity','經歷','履歷列第四至第九屆省議員；檔案局有1994年7月第九屆聯合質詢記錄。','tsai')],
}
ARCHIVES={
 'hsieh':('MDAwNTU4OTk0OA%3D%3D','A386000000A/0083/61700/41','1994-02-22'),
 'lai':('MDAwNTU4ODg3MQ%3D%3D','A386000000A/0083/61300/35','1994-11-04'),
 'tsai':('MDAwNTU5MTYxMQ%3D%3D','A386000000A/0083/71800/96','1994-07-19'),
}

def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

def nccu_table(p):
    s=p.read_text(encoding='utf-8-sig')
    rows=[[html.unescape(re.sub('<[^>]*>','',x)).strip() for x in re.findall(r'<td\b[^>]*>(.*?)</td>',t,re.I|re.S)]
          for t in re.findall(r'<tr\b[^>]*>(.*?)</tr>',s,re.I|re.S)]
    assert len(rows[0])==20 and rows[0][9]=='是否現任'
    rows[0]=rows[0][10:]
    assert len(rows)==166 and all(len(r)==10 for r in rows)
    result={(r[0].replace('台','臺'),int(r[2])):r for r in rows}
    assert len(result)==166
    return result

def incumbency_totals(path):
    s=subprocess.check_output(['pdftotext','-layout',str(path),'-'],text=True)
    assert '第 10 屆台灣省議員選舉' in s
    result={}
    for l in s.splitlines():
        v=l.split()
        if len(v)==24 and v[1].isdigit():
            result[v[0]]=int(v[-2])
    assert len(result)==25
    return result

def run(repo,orig,out):
    raw=json.loads((repo/'sources/history-expansion/provincial-council-1994-regional-raw-reconciled.json').read_text())
    term=json.loads((repo/'sources/history-expansion/provincial-council-1989-1994-incumbency-review.json').read_text())
    asset=json.loads((repo/'assets/history-provincial-council-1994.json').read_text())
    disagreements={(x['code'],x['number'],x['name']) for x in next(z for z in term['elections'] if z['year']==1994)['conflicts']}
    staged={c['candidacy_id']:c for c in asset['candidacies']}
    candidates=nccu_table(orig/'reg-candidates.html')
    district={d['code']:d for d in raw['districts']}
    pdf3,pdf4=orig/'E3.pdf',orig/'E4.pdf'
    p3,p4=incumbency_totals(pdf3),incumbency_totals(pdf4)
    sources={
        'nccu_candidate':dict(url=NCCU+'vote3.asp?pass1=M9AA%3CI%3E%3A88888888iii%28%28',sha256=digest(orig/'reg-candidates.html')),
        'nccu_candidate_summary':dict(url=NCCU+'E1994623.PDF',page=1,sha256=digest(pdf3)),
        'nccu_elected_summary':dict(url=NCCU+'E1994624.PDF',page=1,sha256=digest(pdf4)),
    }
    for k,(docid,no,date) in ARCHIVES.items():
        sources[k]=dict(url='https://aa.archives.gov.tw/ELK/SearchDetailed?SystemID='+docid,
                        archive_id=no,document_date=date,type='official_catalog_description')
    rows=[]; scope=[]
    for k,records in EVIDENCE.items():
        seq,county,code=CONTESTS[k]
        d=district[code]
        assert d['county']==county
        sources[k]=dict(url=CEC+quote(FOLDER+seq+county+'省議員.pdf',safe='/'),page=1,sha256=digest(orig/(k+'.pdf')))
        for num,name,status,field,note,ext in records:
            c=next(z for z in d['candidates'] if z['number']==num)
            n=candidates[county,num]
            cid='provincial-council:1994:regional:'+code+':'+str(num)
            a=staged[cid]
            assert (code,num,name) in disagreements and c['name']==n[1]==name
            assert c['incumbent'] is a['incumbent_at_election'] is False and n[9]=='N'
            assert c['elected'] is a['elected_official'] is True and n[8]=='Y'
            rows.append(dict(candidacy_id=cid,county=county,district_code=code,number=num,name=name,
                             mirror_raw_incumbent=c['incumbent'],production_raw_incumbent=a['incumbent_at_election'],
                             nccu_individual_incumbent_raw=n[9],elected=a['elected_official'],
                             evidence_status=status,proposed_incumbent=True if status=='confirmed_current' else None,
                             bulletin_field=field,bulletin_observation=note,bulletin_source_key=k,bulletin_pdf_page=1,
                             extra_archive_source_key=ext))
        rawc=sum(x['incumbent'] for x in d['candidates'])
        raww=sum(x['incumbent'] and x['elected'] for x in d['candidates'])
        direct=sum(x['county']==county and x['proposed_incumbent'] is True for x in rows)
        scope.append(dict(county=county,reviewed=len(records),candidate_raw_incumbents=rawc,candidate_nccu_summary=p3[county],
                          elected_raw_incumbents=raww,elected_nccu_summary=p4[county],
                          direct_confirmations=direct,candidate_after_direct_only=rawc+direct,elected_after_direct_only=raww+direct))
    assert len(rows)==10 and len(scope)==7
    assert sum(x['proposed_incumbent'] is True for x in rows)==4
    assert {x['name'] for x in rows if x['proposed_incumbent'] is True}=={'邱鏡淳','謝三升','劉文雄','張溫鷹'}
    assert disagreements-{(x['district_code'],x['number'],x['name']) for x in rows}=={('01|013',2,'邱茂男'),('01|013',6,'余慎')}
    out.mkdir(parents=True,exist_ok=True)
    pack=dict(record_type='research_handoff_not_canonical',year=1994,polling_date=raw['date'],sources=sources,
              excluded_previous_pr={'number':92,'county':'屏東縣','candidates':['邱茂男','余慎']},
              candidate_evidence=rows,county_nccu_aggregate_comparison=scope)
    (out/'incumbent-evidence.json').write_text(json.dumps(pack,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    p=out/'incumbent-evidence.csv'
    with p.open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator='\n');w.writeheader();w.writerows(rows)
    with p.open(encoding='utf-8',newline='') as f:
        assert list(csv.DictReader(f))==[{k:'' if v is None else str(v) for k,v in row.items()} for row in rows]

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    for k in ['repo','originals','out']: p.add_argument(k,type=Path)
    a=p.parse_args()
    run(a.repo,a.originals,a.out)
