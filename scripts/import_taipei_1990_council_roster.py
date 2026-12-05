"""Rebuild the cross-checked 1990 Taipei County council archive from image transcriptions."""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / 'sources/history-expansion'
PARTIES = {'K': '中國國民黨', 'D': '民主進步黨', 'Y': '中國青年黨', 'C': '中國民眾黨', 'N': '無', '-': None}
PDF = 'https://web.cec.gov.tw/api/file/'
SOURCE = [
    ('25c06b98-b647-47b3-8bbe-d195f0e30893', '21bed6d0571f037b4f2fbdf023c3753839e8eb84a02635b5153b40a38fb1ce74', 387, 8, '16565'),
    ('94604380-9cda-4584-b6a8-dc45830bbada', '9d25698bcc24ce7ca808633b88e98f04ee6cfcc0e2947ffdeafb4c8dc465efac', 399, 4, '16566'),
]
BULLETINS = [
    ('ef3694d7-5403-485e-b5ba-7d5125187d73', 'd4502c7847f18836afd7869260c46480273292ddf9661d787970aecab8656746', [1], '6130',
     {1: {1: 'D', 3: 'D', 6: 'K', 7: 'K', 8: 'K', 11: 'K', 13: 'D', 14: 'D', 15: 'K', 16: 'D', 17: 'K', 21: 'K', 24: 'K', 25: 'D', 26: 'K', 27: 'D'}}),
    ('a9a254cc-d51b-49c1-b613-104420b6af03', 'fae189361150666d51a886e79ad6517e764484cb3f596f8d9905ce0757e46039', [4], '5565',
     {4: {3: 'D', 7: 'K', 8: 'K', 11: 'D', 13: 'K', 15: 'K', 16: 'K'}}),
    ('246ad60d-5267-4f1e-8cd5-af8a2e72a70b', '3ba7758c0431dc263dc83ef5067e2ae48d4478a05823946657f6b9db550f27f2', [6], None,
     {6: {7: 'D', 9: 'K', 16: 'D', 17: 'Y', 23: 'D'}}),
    ('e1b588b0-b887-4fa5-8c2c-3cb93a0a06f5', '04ca67ac3770b4c0df97ddf86dea9b101d13e47b17e2d8c8c7183b0ed1bd3e3f', [10, 11, 12], '6754',
     {10: {1: 'D', 4: 'K', 10: 'K'}, 11: {3: 'K'}, 12: {1: 'K'}}),
    ('ad4dbb07-3f6d-41b7-a8a6-437c5202ecfe', 'fbd048d40fc4268a0edf9d5377e7871dc73a70de76ea7572d1ef3e7f01d90040', [2, 3], '6135',
     {2: {2: 'K', 3: 'C', 5: 'D', 6: 'K', 8: 'K', 9: 'K', 10: 'D', 11: 'D', 13: 'K', 14: 'K', 16: 'K'},
      3: {1: 'K', 2: 'D', 3: 'K', 5: 'K', 8: 'K'}}),
    ('79268339-2659-44b5-88fa-4a985535d4d6', 'e5a80ee8526e81c6e793c0c759c5af1060d2b4fe233266269325912aefabf49b', [5], '5563',
     {5: {2: 'K', 3: 'K', 5: 'K', 6: 'K', 8: 'D', 9: 'K', 10: 'K', 15: 'D', 16: 'D', 17: 'D', 21: 'K'}}),
    ('eac04004-edf1-4bb1-a2fc-2f7ade333921', 'a66295382d1b2dcd109dc1b0e9426fd7efb3519006c8d84de03d205841b8fea3', [7, 8, 9], '6759',
     {7: {2: 'K', 3: 'D'}, 8: {1: 'K', 4: 'D', 5: 'K'}, 9: {1: 'D', 3: 'K', 5: 'K'}}),
]

# (result-sheet transcription, registration-bulletin reading).
# This mapping changes the display name, not the independent winner match or any numeric result.
BULLETIN_NAMES = {
    (2, 10): ('徐阿淇', '徐阿樹'), (2, 11): ('張漢霖', '張溪霖'), (2, 12): ('梁□銓', '梁鎗銓'),
    (5, 5): ('王□□', '王銓榮'), (5, 6): ('葉幸準', '葉幸雄'), (5, 10): ('黃崇海', '黃榮椿'),
    (5, 11): ('李後櫻鄉', '李張櫻卿'), (5, 15): ('朱永忠', '朱永惠'), (5, 17): ('江祿雄', '江振雄'),
    (8, 2): ('郭得光', '郭博光'), (8, 6): ('周祥淑', '周雅淑'), (8, 7): ('郭宗□', '郭宗麟'),
}


def rows(name):
    return [r.split() for r in (ROOT / name).read_text(encoding='utf-8').splitlines() if r.strip()]


def source(identifier, digest, catalog, pdf_dir):
    file = identifier + '.pdf'
    if hashlib.sha256((pdf_dir / file).read_bytes()).hexdigest() != digest:
        raise ValueError('Wrong source PDF: ' + file)
    return dict(url=PDF + file, sha256=digest,
                catalog='https://web.cec.gov.tw/tpcec/article/' + catalog if catalog else None)


def build(pdf_dir):
    archived_sources = [dict(source(uid, sha, catalog, pdf_dir), printed_pages=list(range(start, start+count)))
                        for uid, sha, start, count, catalog in SOURCE]
    bulletins = []
    nominations = {}
    for uid, sha, ds, catalog, entries in BULLETINS:
        s = dict(source(uid, sha, catalog, pdf_dir), pdf_page=1, districts=ds)
        bulletins.append(s)
        for district, records in entries.items():
            for number, party in records.items():
                nominations[district, number] = (PARTIES[party], s['url'])
    by_district = {d: s['url'] for s in bulletins for d in s['districts']}
    if sorted(by_district) != list(range(1, 13)):
        raise ValueError('Missing bulletin scope')
    names = dict(BULLETIN_NAMES)
    winners = {}
    for p, d, n, g, v in rows('council-taipei-1990-winners-transcription.tsv'):
        key = (int(d), n, g, int(v))
        if key in winners or not 1 <= int(p) <= 4:
            raise ValueError('Repeated winner or wrong page')
        winners[key] = int(p)
    if Counter(winners.values()) != {1: 18, 2: 20, 3: 20, 4: 7}:
        raise ValueError('Wrong final winner roster extent')
    projection = json.loads((ROOT / 'council-taipei-1990-turnout.json').read_text(encoding='utf-8'))
    groups = {r['district']: [] for r in projection['districts']}
    for p, d, n, raw, gender, affiliation, votes, flag in rows('council-taipei-1990-results-transcription.tsv'):
        p, d, n, votes = map(int, (p, d, n, votes))
        elected = flag in ('1', 'W')
        key = (d, raw, gender, votes)
        winner_page = winners.pop(key, None)
        if (elected != (winner_page is not None) or flag not in ('0', '1', 'W') or n != len(groups[d])+1
                or (flag == 'W' and gender != '女') or gender not in ('男', '女') or votes < 0):
            raise ValueError('Mismatched vote or winner record: ' + str(key))
        party, evidence = nominations.pop((d, n), (None, None))
        name_check = names.pop((d, n), None)
        if name_check and name_check[0] != raw:
            raise ValueError('Incorrect result transcription at bulletin name cross-check')
        groups[d].append(dict(number=n, pdf_page=p, name_as_printed=raw,
                              name=name_check[1] if name_check else raw,
                              name_bulletin_source=by_district[d] if name_check else None,
                              gender=gender, affiliation_as_printed=PARTIES[affiliation],
                              nomination=party, nomination_source=evidence, votes=votes, elected=elected,
                              winner_pdf_page=winner_page, remark_as_printed='婦女保障' if flag == 'W' else None))
    if winners or nominations or names:
        raise ValueError('Unmatched winner or corroborating nomination')
    districts = []
    for ref in projection['districts']:
        d = ref['district']
        r = groups[d]
        e = [c for c in r if c['elected']]
        total = sum(c['votes'] for c in r)
        if (len(r) != ref['candidates']['total'] or len(e) != ref['elected']['total'] or
                total != ref['statistics']['valid_votes'] or any(
                    sum(c['gender'] == '女' for c in records) != ref[key]['female']
                    for key, records in [('candidates', r), ('elected', e)])):
            raise ValueError('District does not reconcile to turnout report: ' + str(d))
        districts.append(dict(number=d, candidate_vote_sum=total, candidates=r))
    if Counter(c['pdf_page'] for d in districts for c in d['candidates']) != dict(enumerate([19,21,21,21,21,21,21,7],1)):
        raise ValueError('Unexpected source page extents')
    return dict(schema_version=1, county='臺北縣', office='council', nature='regular', date='1990-01-20',
                sources=dict(results=archived_sources[0], winners=archived_sources[1], bulletins=bulletins,
                             name_crosscheck='https://www.ly.gov.tw/Pages/List.aspx?nodeid=929'),
                districts=districts)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--pdf-dir', type=Path, required=True)
    cli.add_argument('--output', type=Path, required=True)
    options = cli.parse_args()
    options.output.write_text(json.dumps(build(options.pdf_dir), ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
