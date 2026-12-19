"""Rebuild #816's precinct-only review inputs (requires xlrd and lxml).
Inputs: existing #816 branch directory, CEC all.zip, pinned main checkout, output dir.
"""
import argparse, csv, gzip, io, json, re, tarfile, zipfile
from collections import Counter
from hashlib import sha256
from pathlib import Path
import xlrd
from lxml import html

FIELDS = ('registered_voters','ballots_cast','valid_votes','invalid_votes')
CODE, DATE, CONTEST = '64000', '2026-11-28', 'mayor:64000'
ARCHIVE = '29286e1b43c05b9e9108868ebc34e3b62097d76b38e32d99cde5b185b516ec3d'
def digest(b): return sha256(b).hexdigest()
def read(p): return json.loads(gzip.decompress(p.read_bytes()) if p.suffix=='.gz' else p.read_bytes())
def tally(xs):
    c=Counter()
    for x in xs: c.update(x)
    return dict(c)
def num(s):
    assert re.fullmatch(r'\d[\d,]*', s), s
    return int(s.replace(',',''))
def emit(out, name, columns, rows):
    b=io.StringIO(newline='')
    w=csv.writer(b,lineterminator='\n'); w.writerow(columns); w.writerows(rows)
    data=gzip.compress(b.getvalue().encode(),mtime=0)
    (out/name).write_bytes(data)
    return dict(path=name,rows=len(rows),sha256=digest(data))

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for k in ('research','archive','base','output'): p.add_argument(k,type=Path)
    p.add_argument('--verified-main',required=True)
    a=p.parse_args()
    d,b,out=a.research,a.base,a.output
    main_paths=['assets/history-2026.json','assets/village-elections/2026-mayor-regional/64000.json',
       'reports/village-2026-precincts.json','reports/village-precinct-intake.json','reports/village-backfill-queue.json']
    history,village,released,intake,queue=(read(b/f) for f in main_paths)
    assert not any(r['office']=='mayor' and r['code']==CODE for r in released['batches'])
    assert not any(r['id'].startswith('2026-mayor') and (CODE in r.get('counties',{}) or CODE in r['id'])
                   for r in intake['datasets'])
    assert village['electionDate']==DATE and village['countyCode']==CODE and village['ballot']=='regional'
    official=[r for r in history['rows'] if r['level']=='county' and r['candidateId'].startswith(CONTEST+':')]
    ids={str(r['number']):r['candidateId'] for r in official}
    assert len(ids)==len(official)==5
    assert digest(a.archive.read_bytes())==ARCHIVE
    with zipfile.ZipFile(a.archive) as z:
        assert z.testzip() is None
        member,=[s for s in z.namelist() if s.split('/')[-1].startswith('縣表3-1-'+CODE)]
        raw=z.read(member)
    sh=xlrd.open_workbook(file_contents=raw).sheet_by_name('高雄市')
    assert sh.cell_value(0,0)=='115年高雄市市長選舉候選人在各投開票所得票數一覽表'
    names={}
    for col,x in enumerate(sh.row_values(2)[3:8],3):
        no,name,party=x.split('\n'); names[no]=(col,name,party)
    assert names.keys()==ids.keys() and '有效票數' in sh.row_values(1)[8]
    stationmap={}; district={}
    for i in range(5,sh.nrows):
        t,v,s,*values=sh.row_values(i)
        if not any([t,v,s,*values]): continue
        cand={ids[n]:num(values[c-3]) for n,(c,_,_) in names.items()}
        f={k:num(values[c]) for k,c in [('registered_voters',11),('ballots_cast',7),('valid_votes',5),('invalid_votes',6)]}
        assert sum(cand.values())==f['valid_votes'] and f['ballots_cast']==f['valid_votes']+f['invalid_votes']<=f['registered_voters']
        if t:
            assert not v and not s and t not in district
            town=t; district[t]=(cand,f); continue
        assert s.isdecimal() and v
        s=s.zfill(4); assert s not in stationmap
        stationmap[s]=(town,v,i+1,cand,f)
    assert len(stationmap)==2089 and len(district)==38
    rows=[r for f in sorted(d.glob('precinct-votes-*.json.gz')) for r in read(f)]
    old={r['station']:r for r in rows}
    selected=set(read(d/'coverage.json')['completedNewAdministrativeDistricts'])
    assert len(selected)==7 and len(old)==len(rows)==682
    assert old.keys()=={s for s,r in stationmap.items() if r[0] in selected}
    page_map={k:v for f in sorted(d.glob('official-page-index-*.json.gz')) for k,v in read(f).items()}
    saved={}
    for f in sorted(d.glob('bundle-*.tar.gz')):
        with tarfile.open(f) as tar:
            for ent in tar:
                name=Path(ent.name).name
                if ent.isfile() and name in page_map:
                    assert name not in saved
                    saved[name]=tar.extractfile(ent).read()
    assert len(saved)==len(page_map)==682
    membership={}
    units=[u for u in village['units'] if u['townOfficial'] in selected]
    assert len(units)==275
    for u in units:
        assert u['unitType']=='village' and u['stationIds']
        records=[old[s] for s in u['stationIds']]
        assert tally(r['candidateVotes'] for r in records)==dict(u['votes'])
        assert tally(r['statistics'] for r in records)==u['statistics']
        for r in records:
            s=r['station']; assert s not in membership
            assert (r['townCecId'],r['villageCecId'])==(u['cecTownId'],u['cecVillageId'])
            membership[s]=u['id']
    assert membership.keys()==old.keys()
    votes,controls=[],[]
    for s,r in sorted(old.items()):
        town,label,lineno,cand,four=stationmap[s]
        assert (r['electionDate'],r['countyCode'],r['contestId'],r['unit'])==(DATE,CODE,CONTEST,'precinct')
        assert town==r['town'] and cand==r['candidateVotes'] and four==r['statistics'], s
        page=r['candidatePage']; assert digest(saved[page])==r['candidatePageSha256']==page_map[page]['sha256']
        node=html.fromstring(saved[page].decode('utf-8-sig'))
        table=node.xpath('string(//*[@id="vote-table-header"]//b)').strip()
        assert table==page_map[page]['table']==f'高雄市 直轄市長選舉 {town} 候選人得票數'
        table_rows=[[x.text_content().strip() for x in tr.xpath('./td')] for tr in node.xpath('//tbody/tr')]
        assert len(table_rows)==5 and {x[1] for x in table_rows}==ids.keys()
        for x in table_rows:
            no=x[1]; assert (x[2],{'無黨籍及未經政黨推薦':'無'}.get(x[6],x[6]))==names[no][1:], (s,x,names[no])
            assert num(x[4])==cand[ids[no]],(s,no)
        for no in sorted(ids,key=int):
            votes.append((CODE,DATE,'mayor','regional','00',s,int(no),ids[no],cand[ids[no]],lineno,page,page_map[page]['sha256']))
        controls.append((CODE,s,membership[s],town,label,*(four[k] for k in FIELDS),lineno))
    all_city=tally(r[3] for r in stationmap.values())
    assert all_city=={r['candidateId']:r['votes'] for r in official}
    contest,=[r for r in history['contests'] if r['contest_id']==CONTEST]
    assert tally(r[4] for r in stationmap.values())=={k:contest[k] for k in FIELDS}
    for town in district:
        l=[r for r in stationmap.values() if r[0]==town]
        assert (tally(r[3] for r in l),tally(r[4] for r in l))==district[town]
    tasks=sorted({r['id'] for r in queue['tasks'] if r['year']==2026 and r['office']=='mayor'
                  and r['ballot']=='regional' and r.get('townCode') in {u['townCode'] for u in units}})
    out.mkdir(parents=True,exist_ok=True)
    assert len(votes)==3410
    m={'status':'candidate_only','verifiedMain':a.verified_main,'researchPR':816,'complementaryPR':817,
       'electionDate':DATE,'office':'mayor','countyCode':CODE,'ballot':'regional','districtCode':'00',
       'baselineHashes':{f:digest((b/f).read_bytes()) for f in main_paths},
       'source':{'url':'https://vote.cec.gov.tw/home/assets/all.zip','archiveSha256':ARCHIVE,
                 'member':member,'memberSha256':digest(raw),'sheet':sh.name,
                 'sameOriginComparison':'CEC archived station HTML; not an independent origin'},
       'sevenDistricts':sorted(selected),'validatedVillageUnits':len(units),'allCitySubtotalsChecked':len(district),
       'relatedVillageTasksNotClosed':tasks,'unvalidatedStagedPagesExcluded':141,'productionWrites':0,
       'candidates':{n:dict(candidateId=ids[n],nameOriginal=x[1],partyOriginal=x[2]) for n,x in names.items()},
       'votes':emit(out,'seven-district-candidate-votes.csv.gz',
          ('county_code','election_date','office','ballot','district_id','station','ballot_number','candidate_id','votes',
           'source_excel_row','archived_html','archived_html_sha256'),votes),
       'controlOnly':emit(out,'seven-district-station-controls.csv.gz',
          ('county_code','station','baseline_village_unit_id','town_original','village_original',*FIELDS,'source_excel_row'),controls)}
    (out/'seven-district-intake.json').write_text(json.dumps(m,ensure_ascii=False,sort_keys=True,indent=2)+'\n')
    print(f'{len(old)} precincts, {len(votes)} vote cells, {len(units)} village balances, {len(tasks)} related task IDs')

if __name__=='__main__': main()
