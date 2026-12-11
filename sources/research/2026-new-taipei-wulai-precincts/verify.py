"""Usage: python verify.py station.pdf village.pdf scope.pdf history-2026.json council.json [--check].
Requires Poppler pdftotext. No estimated geographic allocations.
"""
import hashlib, json, re, subprocess, sys
from collections import defaultdict
from pathlib import Path

TS="https://web.cec.gov.tw/api/file/"
SOURCES = {
    'station': (TS+'06d7e2a5-708a-461b-9c35-80338112d001.pdf','81a8d94c3a263ecd4c726cfd01deac0a910b7d40cad6918b6ffb916b0d104313'),
    'village': (TS+'42a69eb4-8ea0-45c1-a0d3-46a7738b7747.pdf','fef62eb9b31db940b6957a047493c1f3918f0e9509de0f511f46a969b0b294ee'),
    'scope': (TS+'b1e3eccc-cbb4-496a-a643-d219dbeefe33.pdf','bbfb69cfeb20420e281fcac7189bc954c2288c7a9b6d556e91993e0437391518')
}
# Separate pages carry the candidate and turnout sub-tables for council.
CONTESTS = [
 ('mayor','regional',None,[89],[33],3), ('council','regional',9,[273,274],[108,109],9),
 ('council','plains',12,[471,472],[185,186],7),('council','mountain',13,[673,674],[269,270],6),
 ('township','mountain',None,[695],[283],3)
]
NAMES=['忠治里','忠治里','烏來里','烏來里','孝義里','信賢里','福山里']
NEIGHBORHOODS=['1-4','5-7','1-10','11-15','全里','全里','全里']
FIELDS=['valid_votes','invalid_votes','ballots_cast','issued_not_cast','issued_ballots','unused_ballots','registered_voters']
BASE='d171abc65ddc3a3fe0cb1d971a6dc190b9a6c110'
OUT=Path(__file__).with_name('wulai-2026-precinct-returns.json')

def loadpdf(f,key):
    assert hashlib.sha256(Path(f).read_bytes()).hexdigest()==SOURCES[key][1], key
    return subprocess.check_output(['pdftotext','-layout',f,'-'],text=True).split('\f')

def block(pg,is_station):
    ans={}
    active=False
    for line in pg.splitlines():
        m=re.fullmatch(r'\s*(\S+)\s+([\d,.]+(?:\s+[\d,.]+)*)\s*',line)
        if not m: continue
        label, nums=m.groups()
        if label=='烏來區':
            assert not active
            active=True
        elif active and not (label.endswith(('里','、'))):
            break
        if not active: continue
        vals=nums.split()
        key=label
        if is_station and label!='烏來區':
            key=vals.pop(0)
            if not key.isdigit() or not 2460<=int(key)<=2466: break
        if label=='烏來里、':
            assert re.search(r'烏來里、[^\n]+\n\s*孝義里\s*\n',pg)
            label+='孝義里'
            if not is_station:key=label
        assert key not in ans
        rate=vals.pop() if '.' in vals[-1] else None
        ans[key]=(label,[int(v.replace(',','')) for v in vals],rate)
    return ans

def collect(pages,indices,stations,n):
    parts=[block(pages[i-1],stations) for i in indices]
    assert all(set(p)==set(parts[0]) for p in parts)
    result={}
    for k,(label,_,_) in parts[0].items():
        assert all(p[k][0]==label for p in parts)
        values=sum((p[k][1] for p in parts),[])
        assert len(values)==n+7
        votes,stats=values[:n],dict(zip(FIELDS,values[n:]))
        valid,invalid,cast,not_cast,issued,unused,electors=values[n:]
        assert min(values)>=0 and sum(votes)==valid and valid+invalid==cast<=electors
        assert cast+not_cast==issued and issued+unused==electors
        rate=parts[-1][k][2]
        assert abs(float(rate)-(100*cast/electors if electors else 0))<=.00500001
        result[k]={'source_reporting_label':label,'candidate_votes':{str(i):v for i,v in enumerate(votes,1)},**stats,'source_turnout_pct':rate}
    return result

def vector(r):
    return list(r['candidate_votes'].values())+[r[k] for k in FIELDS]

def extract(station,village,scope,history,council):
    for no,(name,neighbors) in enumerate(zip(NAMES,NEIGHBORHOODS),2460):
        assert re.search(r'烏來區第\s*\n[^\n]*'+name+r'\s+'+neighbors+r'\s*\n\s*'+str(no)+r'投開票所',scope[125]), no
    output=[]
    for office,ballot,district,sp,vp,n in CONTESTS:
        ss,vs=collect(station,sp,True,n),collect(village,vp,False,n)
        total=ss.pop('烏來區')
        assert total==vs.pop('烏來區')
        groups=defaultdict(list)
        for idx,(no,row) in enumerate(ss.items()):
            assert int(no)==2460+idx
            label=row['source_reporting_label']
            assert label==('烏來里、孝義里' if district==13 and no=='2462' else NAMES[idx])
            groups[label].append(vector(row))
        assert set(groups)==set(vs)
        for name,rows in groups.items():
            assert list(map(sum,zip(*rows)))==vector(vs[name]), (district,name)
        assert list(map(sum,zip(*(vector(r) for r in vs.values()))))==vector(total)
        for idx,(no,row) in enumerate(ss.items()):
            label=row['source_reporting_label']
            row.update({'station_code':no,'nominal_scope':{'village':NAMES[idx],'neighborhoods':NEIGHBORHOODS[idx],'pdf_page':126},
              'reported_constituent_villages':label.split('、'),'vote_scope_kind':
                ('merged_villages_keep_intact' if label.endswith('、孝義里') else 'source_zero_not_village_total' if district==13 and no=='2464' else 'partial_village_separate_from_merged' if district==13 and no=='2463' else 'within_nominal_village'),
              'ballot_specific_neighborhoods':None})
        if district==13:
            assert ss['2462']['valid_votes']==100 and ss['2462']['ballots_cast']==103
            assert all(v==0 for v in vector(ss['2464']))
        record={'office':office,'ballot':ballot,'council_district_number':district,'station_pdf_pages':sp,'village_comparison_pdf_pages':vp,
         'ward_total':total,'precincts':list(ss.values()),'new_village_returns':list(vs.values()) if office=='township' else [],
         'candidate_column_identifier':'official ballot number (within contest)'}
        if office=='council':
            cid=f'council:65000:{district:02d}'
            c=next(x for x in council['contests'] if x['contest_id']==cid)
            town=next(x for x in c['town_profiles'] if x['town']=='烏來區')
            assert all(town[k]==total[k] for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes'))
            assert {str(no):v for no,v in town['numbered_votes']}==total['candidate_votes']
            lookup={x['ballot_number']:x['candidacy_id'] for x in history['candidacies'] if x['contest_id']==cid}
            assert set(lookup)==set(total['candidate_votes'])
            record.update(existing_contest_id=cid,candidate_ids_by_number=lookup)
        if office in ('mayor','township'):
            lookup={x['number']:x for x in history['rows'] if x.get('type')==office and x.get('town')=='乌来区' and x.get('county')=='新北市'}
            assert {k:x['votes'] for k,x in lookup.items()}==total['candidate_votes']
            record['candidate_ids_by_number']={k:x['candidateId'] for k,x in lookup.items()}
        if office=='township':
            c=next(x for x in history['contests'] if x['contest_id']=='township:65000:65000290')
            assert all(c[k]==total[k] for k in ('registered_voters','ballots_cast','valid_votes','invalid_votes'))
            record['existing_contest_id']='township:65000:65000290'
            record['existing_electorate_label_note']='main uses regional for this office; official source is 直轄市原住民區長. Research label describes office; do not create a second contest.'
        output.append(record)
    return {'election_date':'2026-11-28','county_official':'新北市','town_official':'烏來區','town_code':'65000290','nature':'regular','main_reference':BASE,
      'source_publication':'https://web.cec.gov.tw/tpcec/article/66417','sources':{k:{'url':v[0],'sha256':v[1]} for k,v in SOURCES.items()},
      'verification_status':'official_originals_reconciled_not_three_independent_sources',
      'geographic_scope_note':'Nominal station notice is not ballot-specific. For mountain council 2462 do not assign the merged 100 valid ballots (103 cast) to either village or infer neighborhood transfer.',
      'contests':output}

s,v,g,h,c=sys.argv[1:6]
val=json.dumps(extract(loadpdf(s,'station'),loadpdf(v,'village'),loadpdf(g,'scope'),json.loads(Path(h).read_text()),json.loads(Path(c).read_text())),ensure_ascii=False,indent=2)+'\n'
if '--check' in sys.argv:
    assert OUT.read_text()==val
else:
    OUT.write_text(val)
print('PASS: 35 precinct x contest rows, 196 precinct candidate cells, 140 core turnout cells; 5 new township villages; all official aggregates balanced.')
