"""Verify manually transcribed local results and preserve source discrepancies."""
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import sys
import re

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
SOURCE = dict(url='https://web.cec.gov.tw/api/file/96c73d1c-0597-45ac-aadc-1a27cff31e58.pdf',
    sha256='9bffd6dd71153678bb9667466f1b4ba92375ffa7888de666e29195c92057e928',
    election_date='2010-11-27', pdf_pages=[738,739,740,741,742],
    method='manual transcription of the original results register; birth dates excluded')
PARTIES = dict(K='中國國民黨',D='民主進步黨',T='台灣團結聯盟',P='親民黨',N='新黨')
LEGAL = 'https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg016236/ch02/type3/gov15/num4/OEg.pdf#page=11'
ROSTER = 'https://web.cec.gov.tw/api/file/33df71c1-c2cb-4630-9c88-c87df94e2412.pdf'
NAMES = {(2,5): ('程啟龍','程啓龍',ROSTER+'#page=2','glyph_variant'),
         (12,3): ('俄鄧．殷艾|Eteng．Ingay','俄鄧‧殷艾Eteng．Ingay',LEGAL,'separator_variant'),
         (13,1): ('柯路加|Istanba Ciban','柯路加Istanba Ciban',LEGAL,'separator_variant'),
         (14,2): ('謝貴來|Istanba.Salizan','謝貴來Istanda．Salizan',ROSTER+'#page=3','candidate_announcement_supports_Istanda'),
         (14,4): ('伊斯坦大.貝雅夫.正福|Istanba.Paingav','伊斯坦大‧貝雅夫‧正福Istanda．Paingav',LEGAL,'elected_announcement_supports_Istanda'),
         (15,3): ('孫慶龍|Tanobake.Apaolith','孫慶龍Tanobake．Apaolithi',LEGAL,'elected_announcement_supports_Apaolithi')}

def extract():
    records = []
    d, page = None,None
    for line in (HERE/'transcription.txt').read_text().splitlines():
        if not line or line.startswith('#'):
            continue
        if re.fullmatch(r'p\d+',line):
            page=int(line[1:])
        elif re.fullmatch(r'd\d+',line):
            d=int(line[1:])
        else:
            n, name, gender, party, votes, elected, *notes = line.split()
            assert gender in '男女' and elected in ('是','否') and party in {*PARTIES,'-'}
            records.append(dict(district=d,ballot_number=int(n),pdf_page=page,printed_page=page-22,
                name_printed=name.replace('_',' '),gender=gender,nomination_printed=PARTIES.get(party),
                votes=int(votes),elected_printed=elected,remark_printed=''.join(notes) or None))
    return records


def verify(rows):
    history = json.loads((ROOT/'assets/history-local-2010.json').read_text())
    contests = {r['contest_id']:r for r in history['contests'] if
                r['election_id']=='2010-council' and r['county_id']=='高雄市'}
    candidates = {(contests[r['contest_id']]['district_number'],int(r['ballot_number'])):r
                  for r in history['candidacies'] if r['contest_id'] in contests}
    conflicts, name_variants, seen, vote_sum = [],[],set(),Counter()
    for r in rows:
        k = r['district'],r['ballot_number']
        assert k not in seen
        seen.add(k)
        c = candidates[k]
        assert (r['gender'],r['votes'],r['nomination_printed'] or '無黨籍及未經政黨推薦') == (
                c['gender'],c['votes'],c['party_name_official']), (r,c)
        vote_sum[k[0]] += r['votes']
        if r['name_printed'] != c['candidate_name_official']:
            a,b,link,reason = NAMES[k]
            assert (r['name_printed'],c['candidate_name_official']) == (a,b), (r,c)
            name_variants.append(dict(key=k,local_printed=a,production=b,corroboration=link,resolution=reason))
        if (r['elected_printed']=='是') != c['elected_official']:
            conflicts.append(dict(key=k,name=r['name_printed'],votes=r['votes'],local_printed=r['elected_printed'],
                                  local_pdf_page=r['pdf_page'],formal_gazette=LEGAL,original_elected=True))
    assert sum(r['nomination_printed'] is not None for r in rows)==87
    assert len(rows)==len(seen)==134 and seen==set(candidates)
    assert {tuple(r['key']) for r in name_variants}==set(NAMES)
    assert len(conflicts)==1 and conflicts[0]['key']==(9,15) and conflicts[0]['local_printed']=='否'
    gazette = json.loads((HERE.parent/'2010-five-cities-council-legal-scope-and-results/evidence.json').read_text())
    # Check resolution against the separately transcribed signed election announcement.
    official = [r for v in gazette.values() if isinstance(v,list) for r in v
                if isinstance(r,dict) and r.get('city_as_printed')=='高雄市' and 'name_as_printed' in r]
    assert len(official)==66 and sum(r['elected_printed']=='是' for r in rows)==65
    for x in conflicts:
        assert any(r['district']==x['key'][0] and r['name_as_printed']==x['name']
                   and r['votes']==x['votes'] and r['printed_page']==31335 for r in official)
    assert vote_sum=={r['district_number']:r['valid_votes'] for r in contests.values()}
    assert [(r['district'],r['ballot_number']) for r in rows if r['remark_printed']=='婦女保障']==[(11,12)]
    return dict(candidates=rows,source=SOURCE,name_variants=name_variants,elected_conflicts=conflicts)


if __name__=='__main__':
    args = [a for a in sys.argv[1:] if a!='--build']
    if args:
        assert sha256(Path(args[0]).read_bytes()).hexdigest()==SOURCE['sha256']
    data = verify(extract())
    # Normalize tuple keys into JSON lists.
    output=json.dumps(data,ensure_ascii=False,indent=2)+'\n'
    path=HERE/'evidence.json'
    if '--build' in sys.argv:
        path.write_text(output)
    else:
        assert path.read_text()==output
    print('15 district valid-vote sums, 134 candidate rows, 87 printed nominations, 6 name variants, 1 elected-status source conflict resolved')
