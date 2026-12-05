"""Parse the pinned Pingtung County election return for the 1989 county mayor."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess

DIGEST = '363d1a6076c9b968ebf200fea30353eac158bf761c58b07bffd34043bc1be6f9'
COUNTY = (228481, 192480, 420961, 10117, 431078, 86, 431164, 144249, 575413)
TOWNS = ('屏東市 潮州鎮 東港鎮 恆春鎮 萬丹鄉 長治鄉 麟洛鄉 九如鄉 里港鄉 鹽埔鄉 高樹鄉 萬巒鄉 內埔鄉 竹田鄉 新埤鄉 枋寮鄉 '
         '新園鄉 崁頂鄉 林邊鄉 南州鄉 佳冬鄉 琉球鄉 車城鄉 滿州鄉 枋山鄉 三地門鄉 霧臺鄉 瑪家鄉 泰武鄉 來義鄉 春日鄉 獅子鄉 牡丹鄉').split()


def extract(path):
    if hashlib.sha256(path.read_bytes()).hexdigest() != DIGEST:
        raise ValueError('Unexpected source PDF')
    one, two, end = subprocess.check_output(['pdftotext', '-layout', str(path), '-'], text=True).split('\f')
    if '78.12.02' not in one or '蘇貞昌' not in one or '曾永權' not in one or end.strip():
        raise ValueError('Unexpected election table')
    vote_rows = [r.split() for r in one.splitlines() if re.match(r'^\s*\S+(?:市|鎮|鄉|計)\s+[\d,]+\s',r)]
    stats = [r.split() for r in two.splitlines() if re.match(r'^\s*[\d,]+\s+[\d.]+%',r)]
    if [s[0] for s in vote_rows] != ['總計'] + TOWNS or len(stats) != len(vote_rows):
        raise ValueError('Unexpected scope on one of the two pages')
    num = lambda s:int(s.replace(',', ''))
    towns = []
    vectors = []
    for a,b in zip(vote_rows, stats):
        name, vote1, vote2, valid, invalid, cast, uncast_literal, issued, unused = a
        uncast = 0 if uncast_literal == '-' else num(uncast_literal)
        eligible, percent = b
        vote1, vote2, valid, invalid, cast, issued, unused, eligible = map(num,(vote1,vote2,valid,invalid,cast,issued,unused,eligible))
        if (vote1+vote2!=valid or valid+invalid!=cast or cast+uncast!=issued or issued+unused!=eligible
                or f'{100*cast/eligible:.2f}%'!=percent):
            raise ValueError('Arithmetic mismatch in ' + name)
        vectors.append((vote1,vote2,valid,invalid,cast,uncast,issued,unused,eligible))
        towns.append(dict(name='三地鄉' if name=='三地門鄉' else name,name_as_printed=name,votes=[vote1,vote2],
                          statistics=dict(registered_voters=eligible,ballots_cast=cast,valid_votes=valid,
                                          invalid_votes=invalid,received_not_cast=uncast),
                          uncast_source_cell=uncast_literal, issued=issued, unused=unused,published_turnout=percent))
    if vectors[0]!=COUNTY or tuple(map(sum,zip(*vectors[1:])))!=COUNTY:
        raise ValueError('County totals do not reconcile')
    return dict(schema_version=1,office='mayor',nature='regular',date='1989-12-02',county='屏東縣',
                sources=dict(town_returns=dict(catalog='https://web.cec.gov.tw/ptec/article/20118',
                   url='https://web.cec.gov.tw/api/file/f1667f04-3ed0-4e3f-adb4-9e4a93e8fad3.pdf',sha256=DIGEST,pdf_pages=[1,2]),
                   jurisdiction_name='https://tcmb.culture.tw/zh-tw/detail?id=624926&indexCode=Culture_Object',
                   winner_history='https://digitalarchive.cultural.pthg.gov.tw/muse_download/4d981d21ff18abb0bb417b09b89f946e?download=1#page=79',
                   winner_dated_tenure='https://www.ey.gov.tw/Page/9277F759E41CCD91/de1cb840-6392-4004-a852-42bfa3809553',
                   gender=['https://www.ly.gov.tw/Pages/List.aspx?nodeid=849','https://www.ly.gov.tw/Pages/List.aspx?nodeid=1005']),
                candidates=[dict(number=1,name='蘇貞昌',votes=228481,gender='男',elected=True),
                            dict(number=2,name='曾永權',votes=192480,gender='男',elected=False)],
                county_statistics=towns[0]['statistics'],county_turnout_printed=towns[0]['published_turnout'],towns=towns[1:])


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('pdf',type=Path);p.add_argument('output',type=Path)
    a=p.parse_args();a.output.write_text(json.dumps(extract(a.pdf),ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
