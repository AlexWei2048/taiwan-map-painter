"""Extract final-register electorates; no votes and no village allocation."""
import hashlib
import json
import subprocess
import sys
from collections import Counter, defaultdict
from pathlib import Path

LOCAL='https://web.cec.gov.tw/api/file/'
SOURCES = {
 'precinct': ('afd839fc-6d2f-492a-b69d-c88c20afbdf7.pdf','7b61cb1fdbb4c4b5eda6d2a6c6d406e333a46ffa203e2fef4482bc3f4b1252d2'),
 'town': ('c7f00e2f-55cd-4cfa-8a8b-1d655f0f73d5.pdf','487bb3204760f291ad1bea3341693e9bb27bd2fb820baf8b7fb082f97d1c70a7'),
}
KEYS = ['magistrate','townshipChief','councilRegional','councilPlains','councilMountain','councilTotal']
PICK = [0,1,3,4,5,6]
SIMPLIFY = str.maketrans('蘭鄉羅東鎮蘇頭壯圍員結','兰乡罗东镇苏头壮围员结')
DISTRICTS = {
 '01':(2,['宜蘭市']),'02':(2,['頭城鎮']),'03':(2,['礁溪鄉']),'04':(2,['員山鄉']),
 '05':(2,['壯圍鄉']),'06':(2,['羅東鎮']),'07':(2,['五結鄉']),'08':(2,['冬山鄉']),
 '09':(2,['三星鄉','大同鄉']),'10':(2,['蘇澳鎮','南澳鄉']),'11':(3,None),
 '12':(4,['大同鄉','宜蘭市','頭城鎮','礁溪鄉','員山鄉','壯圍鄉','三星鄉']),
 '13':(4,['南澳鄉','羅東鎮','五結鄉','冬山鄉','蘇澳鎮']),
}

def extract(path,key):
    assert hashlib.sha256(path.read_bytes()).hexdigest()==SOURCES[key][1]
    return subprocess.check_output(['pdftotext','-layout',str(path),'-'],stderr=subprocess.DEVNULL,text=True).split('\f')

def numeric(parts):
    return all(x.isascii() and x.isdigit() for x in parts)

def selected(values):
    return [values[i] for i in PICK]

def subtotal(values):
    return list(map(sum,zip(*values)))

def main(pp,tp,baseline,out):
    data=json.loads(baseline.read_text())
    source_total=None
    rows=[]
    towns=defaultdict(list)
    exceptions=[]
    for page,text in enumerate(extract(pp,'precinct'),1):
        for l in text.splitlines():
            x=l.replace(',','').split()
            if len(x)!=13 or not numeric(x[2:]):
                continue
            vals=selected([int(v) for v in x[2:]])
            if x[:2]==['宜蘭縣','總計']:
                assert source_total is None
                source_total=vals
                continue
            town,station=x[:2]
            assert town.endswith(('市','鄉','鎮')) and numeric([station])
            assert int(station)==len(rows)+1 and sum(vals[2:5])==vals[5]
            rows.append([int(station),town,page,*vals])
            towns[town].append(vals)
            if vals[5]>vals[0]:
                exceptions.append({'station':int(station),'page':page,'magistrate':vals[0],'councilTotal':vals[5],'status':'retained_ballot_specific_no_inferred_geography'})
    assert len(rows)==436 and len(towns)==12 and len(exceptions)==9
    published={}
    for page in extract(tp,'town'):
        for l in page.splitlines():
            x=l.replace(',','').split()
            if len(x)==28 and (x[0] in towns or x[0]=='總計') and numeric(x[1:]):
                published[x[0]]=selected(list(map(int,x[1::3])))
    subtotals={town:subtotal(v) for town,v in towns.items()}
    assert all(published[t]==v for t,v in subtotals.items())
    assert source_total==published['總計']==subtotal(subtotals.values())==[380310,378701,365284,2504,11340,379128]
    main_contests={v['contest_id']:v for v in data['contests'] if v['county_name']=='宜兰县'}
    matches={'mayor:10002':source_total[0]}
    for key,(index,places) in DISTRICTS.items():
        matches['council:10002:'+key]=sum(subtotals[t][index] for t in (places or towns))
    for k,v in main_contests.items():
        if not k.startswith('township:'):
            continue
        matches[k]=next(vals[1] for town,vals in subtotals.items() if town.translate(SIMPLIFY) in v['scope_names'])
    assert len(matches)==26 and matches=={k:v['registered_voters'] for k,v in main_contests.items()}
    mayor_town={v['town']:v['registered_voters'] for v in data['townProfiles'] if v['office']=='mayor' and v['county']=='宜兰县'}
    assert mayor_town=={town.translate(SIMPLIFY):vals[0] for town,vals in subtotals.items()}
    result=dict(schemaVersion=1,electionDate='2026-11-28',countyCode='10002',countyOfficial='宜蘭縣',
                scope='registered_voters_only_no_returns_no_village_inference',
                sources={k:{'url':LOCAL+s[0],'sha256':s[1]} for k,s in SOURCES.items()},
                columns=['stationNumber','townOfficial','pdfPage',*KEYS],precincts=rows,
                countyTotals=dict(zip(KEYS,source_total)),townTotals=subtotals,mainContestReconciliation=matches,
                councilExceedsMagistrateAtStation=exceptions,zeroCounts={k:sum(row[i+3]==0 for row in rows) for i,k in enumerate(KEYS)})
    content=json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n'
    if out.exists():
        assert out.read_text()==content
    else:
        out.write_text(content)
    print('PASS: 436 stations / 12 towns / 72 town and 6 county counts / 26 main contests and 12 magistrate town profiles')
    print('Retained council > magistrate nomination scope differences:',[(x['station'],x['councilTotal']-x['magistrate']) for x in exceptions])
    print('Explicit zero counts:',result['zeroCounts'])

if __name__=='__main__':
    main(*map(Path,sys.argv[1:5]))
