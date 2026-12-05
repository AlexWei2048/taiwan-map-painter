#!/usr/bin/env python3
"""Reproduce the original Tainan citywide profiles from the pinned official yearbook."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path

URL = 'https://w3fs.tainan.gov.tw/001/Upload/2/attachment/9370/108/90totalstat.pdf'
SHA = '346c522b72696b3110d734e9db04eab0e6afeaf58ad31281b144ed080a054aa1'
CHRONICLE = 'https://tm.ncl.edu.tw/article?u=017_008_0000275556'
CEC = 'https://web.cec.gov.tw/api/file/2060adba-8bf0-4186-9d09-80a09e64d852.pdf#page=1'

def make(pdf):
    if hashlib.sha256(pdf.read_bytes()).hexdigest() != SHA:
        raise ValueError('yearbook checksum differs')
    pages = subprocess.check_output(['pdftotext', '-layout', '-f', '107', '-l', '110',
                                     str(pdf), '-'], text=True).split('\f')
    # Each spread has the same printed footer. PDF indexes uniquely locate it.
    pagination = [int(page.split()[-1]) for page in pages if page.strip()]
    if pagination != [94, 95, 94, 95]:
        raise ValueError('unexpected printed page footers')

    def capture(page, pattern):
        matches = re.findall(pattern, pages[page], re.M)
        if len(matches) != 1:
            raise ValueError('expected one original yearbook row')
        return matches[0]

    d = r'([\d,]+)'
    s = r'[ \t]+'
    end = r'[ \t]*$'
    numeric = lambda seq: [int(x.replace(',', '')) for x in seq]
    m = capture(0, r'^第\s*十\s*一\s*屆'+s+s.join([d]*6+[r'(-)'])+end)
    c = capture(2, r'^第\s*十\s*二\s*屆'+s+s.join([d]*7)+end)
    mv = capture(1, r'^\s*'+s.join([r'(313,869)']+[d]*3+[r'(施\s+治\s+明)',r'(\d+\.\d+)'])+end)
    cv = capture(3, r'^\s*'+s.join([r'(304,176)']+[d]*6+[r'(\d+\.\d+)']*2)+end)

    def profile(eligible, vote, turnout):
        cast, valid, invalid, uncast = numeric(vote[:4])
        if valid+invalid != cast or cast+uncast > eligible or f'{100*cast/eligible:.2f}' != turnout:
            raise ValueError('vote identities or source turnout failed')
        return dict(zip(('registered_voters','ballots_cast','valid_votes','invalid_votes',
                         'received_not_cast','published_turnout_percent'),
                        (eligible,cast,valid,invalid,uncast,turnout)))

    my, mm, md, me, mc, mmen = numeric(m[:6])
    cy, cm, cd, ce, cc, cmen, cwomen = numeric(c)
    cw, cwmen, cwwomen = numeric(cv[4:7])
    assert (my,mm,md,cy,cm,cd,mc,mmen,cc,cmen,cwomen,cw,cwmen,cwwomen) == (78,12,2,79,2,20,4,4,91,79,12,40,35,5)
    return {
      'schema_version': 1, 'county': '臺南市', 'geography': 'original-city-before-2010-merger',
      'source': {'url': URL, 'sha256': SHA, 'publisher': '臺南市政府主計處',
                 'as_credited': '本市選委會', 'title': '民國90年原臺南市統計要覽'},
      'mayor': {'date': '1989-12-02', 'date_as_printed': [my,mm,md], 'source_pages': [107,108],
                'printed_pages': pagination[:2], 'candidate_count': mc, 'candidate_male_total': mmen,
                'candidate_female_as_printed': m[-1], 'winner': ''.join(mv[4].split()),
                'profile': profile(me,mv,mv[-1])},
      'council': {'date': '1990-01-20', 'date_as_printed': [cy,cm,cd], 'source_pages': [109,110],
                  'printed_pages': pagination[2:], 'candidate_count': cc, 'candidate_male_total': cmen,
                  'candidate_female_total': cwomen, 'winners_count': cw, 'winners_male_count': cwmen,
                  'winners_female_count': cwwomen, 'profile': profile(ce,cv,cv[-2]),
                  'seated_share_as_printed': cv[-1], 'chronicle': {
                     'url': CHRONICLE, 'title': '續修臺南市志卷首大事記',
                     'publisher': '國家圖書館臺灣記憶', 'date': '1990-01-20',
                     'approximated_turnout_percent': '73.01', 'winners_count': 40},
                  'cycle_corroboration_url': CEC,
                  'date_resolution': 'yearbook_month_misprint_corroborated_by_city_chronicle',
                  'turnout_resolution': 'use_city_election_committee_count_denominator_preserve_chronicle_estimate'},
    }

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('yearbook', type=Path)
    p.add_argument('output', type=Path)
    x = p.parse_args()
    x.output.write_text(json.dumps(make(x.yearbook), ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
