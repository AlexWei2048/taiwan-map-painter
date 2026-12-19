"""Verify signed-off extraction from Hualien 2019-10-26 D8 bulletin."""
import argparse
import hashlib
import json
import re
import subprocess
from collections import Counter
from pathlib import Path

ID = 'by:council:2019-10-26:花莲县:8'
URL = 'https://web.cec.gov.tw/api/file/a35c21d9-0dc6-4ee6-abea-0055f49b73d1.pdf'
SHA = '78b2eb88e4c34789111d9e5af6933738ace3723a116c06f6a51a878ec15f9821'
ALIASES = {'花蓮市': '花莲市', '新城鄉': '新城乡', '秀林鄉': '秀林乡',
           '吉安鄉': '吉安乡', '壽豐鄉': '寿丰乡'}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    for name in ['pdf','repo']:
        p.add_argument(name,type=Path)
    p.add_argument('--output',type=Path)
    a = p.parse_args()
    assert hashlib.sha256(a.pdf.read_bytes()).hexdigest()==SHA
    gazette, precincts, tail = subprocess.check_output(
        ['pdftotext','-layout',str(a.pdf),'-'],text=True
    ).split('\f')
    assert not tail.strip()
    assert '108 年 10 月 26 日' in gazette
    scope = re.search(r'縣議員第八選舉區（([^）]+)之山地原住民）',gazette)[1].split('、')
    assert set(scope)==set(ALIASES)
    # Only the ballot no., candidate name, sex and nominating party columns.
    roster = []
    for number,name,sex,party in [(1,'胡孝民','男','中國國民黨'),(2,'田韻馨','女','無')]:
        start, end = (0, gazette.index('田韻馨')) if number==1 else (gazette.index(name),len(gazette))
        block = gazette[start:end]
        assert name in block
        assert re.search(r'^\s{16,18}'+str(number)+r'\s', block,re.M)
        assert re.search(r'^\s{41,44}'+sex+r'\s', block,re.M)
        assert re.search(r'^\s{54,57}'+party+r'\s', block,re.M)
        roster.append({'number':number,'name':name,'gender':sex,'nominating_party_as_printed':party})
    assert '投（開）票所設置地點一覽表' in precincts
    station_map, pending = {}, {}
    pat = re.compile(r'花蓮縣('+'|'.join(ALIASES)+r')|第\s*(\d{4})\s*投開票所')
    for line in precincts.splitlines():
        for m in pat.finditer(line):
            column = int(m.start()>=60)
            if m[1]:
                assert column not in pending
                pending[column] = m[1]
            else:
                assert m[2] not in station_map
                station_map[m[2]] = pending.pop(column)
    assert not pending
    assert sorted(station_map)==[f'{i:04d}' for i in range(1,29)]
    assert Counter(station_map.values())=={'花蓮市':3,'新城鄉':3,'秀林鄉':18,'吉安鄉':3,'壽豐鄉':1}
    asset=json.loads((a.repo/'assets/history-by-elections.json').read_text())
    contest=next(x for x in asset['contests'] if x['id']==ID)
    assert set(contest['electorateEvidence']['scopeNames'])=={ALIASES[t] for t in scope}
    for cand,record in zip(roster,sorted(contest['candidates'],key=lambda r:r['number']),strict=True):
        assert {k:record[k] for k in ('number','name','gender')}=={k:cand[k] for k in ('number','name','gender')}
        assert record['party']=={'無':'無黨籍'}.get(cand['nominating_party_as_printed'],cand['nominating_party_as_printed'])
    result = dict(schemaVersion=1, contest_id=ID, poll_date='2019-10-26',
          source=dict(article='https://web.cec.gov.tw/hlec/article/29111',url=URL,sha256=SHA,roster_pdf_page=1,precinct_pdf_page=2),
          taskIds=[ID+'#town'], scope_original=scope, electorate='mountain',
          purpose='Official station-to-town crosswalk and corroboration of existing candidate registration; not returns',
          candidate_registration_corroboration=roster,
          new_precinct_geography=[dict(precinct=k,town_source_name=v,town=ALIASES[v]) for k,v in sorted(station_map.items())],
          unresolved=['candidate_votes_by_town','registered_voters_by_town','ballots_cast_by_town','valid_votes_by_town','invalid_votes_by_town'])
    if a.output:
        a.output.write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    else:
        assert result==json.loads(Path(__file__).with_name('evidence.json').read_text())
    print('Verified: 28 unique precincts in 5 townships; both nomination rows match existing data.')


if __name__=='__main__':
    main()
