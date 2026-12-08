#!/usr/bin/env python3
"""Rebuild the archive from the public JSON used by the CEC's ByElection page."""
import argparse
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import re
import urllib.request

ROOT=Path(__file__).resolve().parents[1]
CEC='https://db.cec.gov.tw'
ARCHIVE=ROOT/'assets/history-by-elections.json'
SUBJECTS={'L0':'legislative','C1':'mayor','C2':'mayor','T1':'council','T2':'council','D2':'township'}
INDEX={f'https://db.cec.gov.tw/static/elections/list/BEL_{k}.json': k for k in SUBJECTS}
def norm(s):
    return str(s).translate(str.maketrans('臺縣區蘭雲連東門選','台县区兰云连东门选'))
def flags(s):return {'Y':True,'N':False}.get(s)
def rows(data):
    return [r for values in data.values() for r in values]
def read(url, cache):
    path=cache / url.removeprefix(CEC+'/').replace('/','__')
    if path.exists():return json.loads(path.read_bytes())
    if OFFLINE:raise FileNotFoundError("official table not in cache")
    with urllib.request.urlopen(url,timeout=28) as response: raw=response.read()
    decoded=json.loads(raw)
    path.write_bytes(raw)
    return decoded
def index_rows(data):
    return [t for y in data for g in y['time_items'] for t in g['theme_items']]
def url(r,kind,level):
    p,c=r['prv_code'],r['city_code']
    if level in ('N','C'):p,c='00','000'
    return f"{CEC}/static/elections/data/{kind}/BEL/{r['subject_id']}/{r['legislator_type_id']}/{r['theme_id']}/{level}/{p}_{c}_00_000_0000.json"
def official_party(r):
    """A blank field in an actual CEC candidate row means no party recommendation.
    A missing column is different from a present, blank column.
    Do not use this rule for supplemental records without a CEC candidate row.
    """
    if 'party_name' not in r:
        return '政党资料缺失'
    party = r['party_name']
    if party is None or (isinstance(party, str) and not party.strip()):
        return '無黨籍'
    return party
def votes(r):
    return {'number':r['cand_no'],'name':r['cand_name'],'gender':{'1':'男','2':'女'}.get(r['cand_sex']),
            'party':official_party(r),'votes':r['ticket_num'],'elected':r['is_victor']=='*','incumbent':flags(r['is_current'])}
def totals(r):
    return {k:r[col] for k,col in dict(electorate='votable_population',ballots='vote_ticket',valid='valid_ticket',invalid='invalid_ticket').items()}
def valid(c,t):
    return (len({r['number'] for r in c})==len(c) and sum(r['votes'] for r in c)==t['valid']
            and t['valid']+t['invalid']==t['ballots']<=t['electorate'])
def match_level(rr, profile_rows):
    assert len(profile_rows)==1
    p=profile_rows[0]
    keys=('prv_code','city_code','area_code','dept_code','li_code')
    v=[votes(r) for r in rr if all(r[k]==p[k] for k in keys)]
    t=totals(p);assert valid(v,t) and len(v)==p['cand_num'] and sum(r['elected'] for r in v)==p['elected_num']
    return v,t

def prepare(payload, old, cache):
    locator,r=payload
    g=r['theme_name']; office=SUBJECTS[r['subject_id']]; date=r['vote_date']; county=norm(r['area_name'])
    term=int(re.search(r'第(\d+)屆',g).group(1))
    number=re.search(r'第0*(\d+)選舉區',g)
    if office=='township':
        district=norm(g.split('第',1)[0].removeprefix(r['area_name']))
        assert district.endswith(('鄉','鎮','市'))
    elif number:district='第'+str(int(number.group(1)))+'选区'
    else:district=county
    detail={'L2':'plains','L3':'mountain','T2':'plains','T3':'mountain'}
    electorate=detail.get(r['legislator_type_id'],'regional')
    suffix=str(int(number.group(1))) if number else district if office=='township' else 'all'
    # Preserve published identifiers and separately verified gazette returns.
    found=next((c for c in old if (c['office'],c['date'],c['county'],c['district'])==(office,date,county,district)),None)
    c=dict(found or {'id':f'by:{office}:{date}:{county}:{suffix}','office':office,'nature':'by-election','term':term,
       'date':date,'county':county,'district':district,'districtNumber':int(number.group(1)) if number else None,
       'electorate':electorate,'seats':None if office=='council' else 1,'status':'catalog-only','candidates':None,'turnout':None,'geometry':None})
    c.update({'officialThemeId':r['theme_id'],'officialTitle':g,'source_url':locator})
    if not r['has_data']:return c,None
    try:
        level=r['data_level'];tu,pu=url(r,'tickets',level),url(r,'profiles',level)
        cr,tr=match_level(rows(read(tu,cache)), rows(read(pu,cache)))
        if found and found.get('status')=='district-results':
            assert sorted((x['number'],x['votes'],x['elected']) for x in cr)==sorted((x['number'],x['votes'],x['elected']) for x in found['candidates']), 'source differs from gazette'
        c.update(status='district-results',seats=sum(x['elected'] for x in cr),candidates=cr,turnout=tr,result_source=tu,turnout_source=pu)
    except Exception as e:
        return c, f"{g}: {e or 'district balance or row identity failed'}"
    if 'D' not in r.get('data_tckt_seq',[]) or level=='D':return c,None
    try:
        tu,pu=url(r,'tickets','D'),url(r,'profiles','D')
        tv,ts=rows(read(tu,cache)),rows(read(pu,cache))
        grouped=defaultdict(list)
        for v in tv:grouped[(v['prv_code'],v['city_code'],v['area_code'],v['dept_code'])].append(v)
        towns=[];seen=set()
        for profile in ts:
            key=tuple(profile[k] for k in ('prv_code','city_code','area_code','dept_code'))
            assert key not in seen and profile['li_code']=='0000'
            seen.add(key)
            v,t=match_level(grouped[key],[profile])
            assert {x['number'] for x in v}=={x['number'] for x in cr}
            towns.append({'name':profile['area_name'],'code':profile.get('ris_dept_code'),'candidates':v,'turnout':t})
        assert seen==set(grouped) and towns
        assert all(sum(y['turnout'][k] for y in towns)==tr[k] for k in tr)
        assert all(sum(x['votes'] for y in towns for x in y['candidates'] if x['number']==r['number'])==r['votes'] for r in cr)
        c.update(town_results=towns,town_result_source=tu,town_turnout_source=pu)
    except Exception as e:
        return c, f"{g} · township details not promoted: {e or 'rollup or identity failed'}"
    return c,None
OFFLINE=False
def main():
    global OFFLINE
    p=argparse.ArgumentParser();p.add_argument('--cache',type=Path,required=True);p.add_argument('--date',required=True);p.add_argument('--offline',action='store_true');a=p.parse_args();OFFLINE=a.offline
    a.cache.mkdir(parents=True,exist_ok=True)
    old=json.loads(ARCHIVE.read_bytes()); payload=[]
    for u,key in INDEX.items():
        for r in index_rows(read(u,a.cache)):
            assert r['subject_id']==key and r['type_id']=='BEL' and '補選' in r['theme_name']
            payload.append((u,r))
    assert len({row['theme_id'] for _,row in payload})==len(payload)
    failures=[]
    with ThreadPoolExecutor(max_workers=4) as executor:
        records=[]
        for c,error in executor.map(lambda row:prepare(row,old['contests'],a.cache),payload):
            records.append(c)
            if error:failures.append(error)
    gazettes=json.loads((ROOT/'sources/history-by-election-gazette-returns.json').read_bytes())
    indexed_ids={c['id'] for c in records}
    for id,g in gazettes.items():
        if id in indexed_ids:continue
        c=g.get('catalog')
        assert c and c['id']==id and c['nature']=='by-election' and c['office'] in SUBJECTS.values(), 'A gazette result lost its catalog identity'
        assert (c['source_url'].startswith('https://web.cec.gov.tw/') or c['source_url']=='https://www.taichung.gov.tw/8868/8872/9962/920806' or (id=="by:township:2003-06-28:金门县:金湖鎮" and c['source_url']=="https://kinhu.kinmen.gov.tw/cp.aspx?n=B0C5E5929338887B") or (id=="by:township:1996-04-21:宜兰县:宜蘭市" and c['source_url']=="https://yilan.e-land.gov.tw/cp.aspx?n=18724") or (id=="by:township:1992-03-28:金门县:金城鎮" and c['source_url']=="https://cabkc.kinmen.gov.tw/uploads/files/202304/ddcac480-e969-4887-89bb-91898049b65e.pdf#page=116") or (id=="by:township:1992-10-03:南投县:鹿谷鄉" and c['source_url']=="https://www.nantou.gov.tw/big5/bureau/download_detail.php?cid=1375&dptid=376480000au230000&id=100565") or (id=="by:township:2000-03-18:彰化县:線西鄉" and c['source_url']=="https://www.chcc.gov.tw/content/index.aspx?Parser=1%2C4%2C28") or (id in {'by:council:1982-09-18:新竹市:city-summary','by:council:1982-09-18:嘉义市:city-summary'} and c.get('subtype')=='incorporation-supplementary' and c['source_url']=='https://ws.moi.gov.tw/Download.ashx?icon=.pdf&n=MTA05bm05YWn5pS%2F57Wx6KiI5bm05aCx6Zu75a2Q5pu4LnBkZg%3D%3D&u=LzAwMS9VcGxvYWQvT2xkRmlsZS9zaXRlX25vZGVfZmlsZS82NTA5LzEwNOW5tOWFp%2BaUv%2Be1seioiOW5tOWgsembu%2BWtkOabuC5wZGY%3D#page=72') or (id=="by:township:1993-03-13:台北县:新店市" and c['source_url']=="https://aa.archives.gov.tw/ELK/AllOwnFileResult?DisplayNumber=20&PageNow=1&fullpath=A315810000M%2F0082%2FV2-02-07-00%2F17")) and c['catalogSourceType']=='supplemental-official-return'
        records.append({**c,'status':'catalog-only','seats':None,'candidates':None,'turnout':None,'geometry':None})
    for c in records:
        if c['id'] not in gazettes:continue
        g={k:v for k,v in gazettes[c['id']].items() if k!='catalog'}
        if not g:continue  # Official result announcement confirms a date, but no verified full table.
        roster=g['candidates']
        assert roster
        numbers=[r['number'] for r in roster if r['number'] is not None]
        unnumbered=[r['name'] for r in roster if r['number'] is None]
        assert len(set(numbers))==len(numbers) and len(set(unnumbered))==len(unnumbered)
        assert not unnumbered or (c.get('catalogSourceType')=='supplemental-official-return' and not g.get('town_results'))
        assert all((r['number'] is None or isinstance(r['number'],int) and r['number']>0) and r['name'] and r['party']
                   and isinstance(r['votes'],int) and r['votes']>=0 and isinstance(r['elected'],bool) for r in roster)
        assert sum(r['elected'] for r in roster)==g['seats']
        assert g['turnout'] is None or valid(roster,g['turnout'])
        assert (g['turnout'] is not None or not g.get('town_results'))
        if c['status']=='district-results':
            assert sorted((v['number'] or 0,v['votes'],v['elected']) for v in c['candidates'])==sorted((v['number'] or 0,v['votes'],v['elected']) for v in g['candidates']),c['id']
        c.update(g)
    # A by-election fills a vacant seat; the display field is specific to that seat.
    # Preserve any affirmative official source flag separately, rather than discarding it.
    for c in records:
        for r in (c.get('candidates') or []) + [r for t in c.get('town_results', []) for r in t['candidates']]:
            if r.get('incumbent') is True:
                r['source_incumbent'] = True
            r['incumbent'] = False
    updated={**old,'updated':a.date,'catalogCoverage':dict.fromkeys(SUBJECTS.values(),'partial'),
             'sourceCatalogs':{k:{'source':u,'count':sum(x==u for x,_ in payload)} for u,k in INDEX.items()},
             'notes':'收录中选会网站补选目录的六个相关原始分表，另补收中选会或地方选委会正式结果清册所证实的目录外补选。整个历史范围仍未知；未列不等于未举行。',
             'supplementalCatalogCount':sum(c.get('catalogSourceType')=='supplemental-official-return' for c in records),
             'contests':sorted(records,key=lambda r:(r['date'],r['id']),reverse=True)}
    old_ids={c['id'] for c in old['contests'] if c['status']=='district-results'}
    assert old_ids <= {c['id'] for c in records if c['status']=='district-results'},'Would drop previously verified result'
    assert len({c['id'] for c in records})==len(records),'Duplicate normalized contest key'
    ARCHIVE.write_text(json.dumps(updated,ensure_ascii=False,indent=2)+'\n')
    print(f"{len(records)} contests; {sum(c['status']=='district-results' for c in records)} result tables; {sum(bool(c.get('town_results')) for c in records)} reconciled township tables")
    for gap in failures:print(gap)

if __name__=='__main__':main()
