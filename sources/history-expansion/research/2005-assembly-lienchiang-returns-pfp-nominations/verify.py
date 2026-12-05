"""Repo root: python3 <this script>. Optional --extract-party-html retrieves data from a local HTML snapshot only."""
import argparse
import html
import json
import re
from pathlib import Path

def load(path):
    return json.loads(Path(path).read_text())

def parse_party(html_file):
    payload = Path(html_file).read_text().split('以下為本黨提名名單：',1)[1].split('</p>',1)[0]
    plain = html.unescape(re.sub(r'<[^>]*>', ' ', payload))
    rows=[]
    for number, name, details in re.findall(r'(?<!\d)(\d{1,2})\s*([^（）()\d]+?)\s*[（(]([^）)]*)[）)]', plain):
        printed=name.strip()
        r={'party_nomination_rank':int(number),'name':re.sub(r'\s+','',printed),'gender_as_explicitly_marked':'女' if re.search(r'(?:^|[、，])\s*女\s*(?:[、，]|$)',details) else None}
        if printed != r['name']:
            r['name_as_printed']=printed
        rows.append(r)
    assert [r['party_nomination_rank'] for r in rows] == list(range(1,84))
    return rows

def verify():
    e=load(Path(__file__).with_name('evidence.json'))
    asset=load('assets/history-national-assembly-2005.json')
    county=[a for a in asset['counties'] if a['county']=='連江縣']
    towns=[a for a in asset['towns'] if a['county']=='連江縣']
    assert len(county)==1 and len(towns)==4 and len(e['returns'])==5
    live={a['town']:a for a in county+towns}
    fields=['registered_voters','ballots_cast','valid_votes','invalid_votes']
    for record in e['returns']:
        a=live[record['town']]
        assert [x['number'] for x in a['votes']]==list(range(1,13))
        assert [x['votes'] for x in a['votes']]==record['list_votes']
        assert [a[f] for f in fields]==[record[f] for f in fields]
        assert sum(record['list_votes'])==record['valid_votes']
        assert record['ballots_cast']==record['valid_votes']+record['invalid_votes']
        assert round(100*record['ballots_cast']/record['registered_voters'],2)==record['turnout_pct_as_printed']
    subtotals=e['returns'][:-1]; last=e['returns'][-1]
    for k in fields:
        assert sum(r[k] for r in subtotals)==last[k]
    assert [sum(t) for t in zip(*(r['list_votes'] for r in subtotals),strict=True)]==last['list_votes']
    p=e['pfp_party_nomination_roster']
    assert [r['party_nomination_rank'] for r in p]==list(range(1,84))
    assert len({r['name'] for r in p})==83
    assert sum(r['gender_as_explicitly_marked']=='女' for r in p)==27
    lists={x['number']:x for x in asset['lists']}
    winners=[x['name'] for x in lists[5]['members']]
    assert winners==[r['name'] for r in p[:18]] and len(winners)==lists[5]['seats']==18
    assert p[24]['name']=='曹敏娟' and p[24]['name'] not in winners
    for r in e['matsu_local_press_nomination_rank_clues']:
        if r['elected_in_cec_roster']:
            winner=next(x for x in lists[r['list_number']]['members'] if x['name']==r['name'])
            assert winner['announcementOrder']==r['press_reported_nomination_rank']
            assert winner['nominationRank'] is None or winner['nominationRank']==r['press_reported_nomination_rank']
    print('PASS: 60 list-vote cells + 20 turnout records, 83 party nominee ranks, 27 explicit female labels, 18 confirmed winners')

if __name__=='__main__':
    ap=argparse.ArgumentParser()
    ap.add_argument('--extract-party-html')
    ap.add_argument('--recheck-party-html')
    ns=ap.parse_args()
    if ns.extract_party_html:
        print(json.dumps(parse_party(ns.extract_party_html),ensure_ascii=False,indent=2))
    else:
        if ns.recheck_party_html:
            assert parse_party(ns.recheck_party_html)==load(Path(__file__).with_name('evidence.json'))['pfp_party_nomination_roster']
        verify()
