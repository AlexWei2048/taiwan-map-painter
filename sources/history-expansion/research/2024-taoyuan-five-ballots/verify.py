"""Parse Taoyuan 2024 local B05 tables; verify the district × town subdivisions."""
import argparse
import hashlib
import json
import re
import subprocess
from pathlib import Path
from collections import defaultdict

ARTICLE='https://web.cec.gov.tw/tyec/article/41480'
COUNTY='桃园市'
FILES={
'regional':('8939e07a-daab-4c18-8858-78d91bde19f2','aeb5f446c2c9f820568a5c49c4a9c0d31d2e10c63c6c46ba48fae14f930edf85'),
'minority':('bbd506f0-1709-4092-b25a-2e1463b01a66','06c214b576c1953211137fb9f5979fd395d830c1431d28116cca4a7ec2809a41'),
'party':('3ff63938-edfd-4fc8-9387-fc96e3486f14','b903e95f25cf6a34d22116d4841afefbfa4fc6b4b7332f9cddb59816ee95b550'),
'pres':('f4847795-791e-439b-85fd-1bafef8142c5','0ba84db82839d655b97401ed750b6c730c821e3b522fecf91c3e485c59ea275a'),
}
TOWNS=dict(zip(
 ['總計','桃園區','中壢區','大溪區','楊梅區','蘆竹區','大園區','龜山區','八德區','龍潭區','平鎮區','新屋區','觀音區','復興區'],
 ['','桃园区','中坜区','大溪区','杨梅区','芦竹区','大园区','龟山区','八德区','龙潭区','平镇区','新屋区','观音区','复兴区']))
PARTIES=['小民参政欧巴桑联盟','台湾绿党','台湾双语无法党','台湾基进','中华统一促进党','民主进步党',
         '制度救世岛','时代力量','中国国民党','司法改革党','新党','台湾民众党','台湾维新',
         '亲民党','人民最大党','台湾团结联盟']
FIELDS=['registered_voters','ballots_cast','valid_votes','invalid_votes']
N={'pres':3,'party':16,'plains':9,'mountain':10,1:3,2:4,3:5,4:4,5:4,6:6}


def load(p):
    return json.loads(p.read_text())


def sum_cols(seq):
    return [sum(c) for c in zip(*seq,strict=True)]


def parse(root):
    groups=defaultdict(lambda:defaultdict(list))
    pages=defaultdict(list)
    headers=defaultdict(list)
    for f,(url,sha) in FILES.items():
        pdf=root/(f+'.pdf')
        assert hashlib.sha256(pdf.read_bytes()).hexdigest()==sha
        for page_no,p in enumerate(subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True).split('\f'),1):
            if not p.strip():
                continue
            assert '113年01月13日' in p and '桃園市' in p.splitlines()[0]
            group=(int(re.search('桃園市第([1-6])選舉區',p)[1]) if f=='regional' else
                  ('plains' if '平地原住民' in p.splitlines()[0] else 'mountain') if f=='minority' else f)
            pages[group].append(page_no)
            headers[group].extend(re.findall(r'（\s*(\d+)\s*）',p))
            for line in p.splitlines():
                m=re.match(r'^\s*(總\s*計|'+'|'.join(list(TOWNS)[1:])+r')\s+([\d,].+?)\s*$',line)
                if m:
                    native=re.sub(r'\s+','',m[1])
                    v=m[2].split()
                    if re.fullmatch(r'\d+\.\d{2}',v[-1]):
                        v.pop()
                    groups[group][native].extend(int(x.replace(',','')) for x in v)
    assert set(groups)==set(N)
    result={}
    for k,g in groups.items():
        n=N[k]
        assert k=='pres' or headers[k]==[str(i) for i in range(1,n+1)]
        assert g['總計']==sum_cols(v for t,v in g.items() if t!='總計')
        cells=[]
        for t,v in g.items():
            assert len(v)==n+7
            vv,iv,cast,uncast,issued,unused,rv=v[-7:]
            assert sum(v[:n])==vv and vv+iv==cast and issued==cast+uncast and rv==issued+unused
            cells.append({'town':TOWNS[t],'townOriginal':t,'ballotVotes':v[:n],
                          'stats':[rv,cast,vv,iv],'issuedNotCast':uncast})
        result[k]={'pdfPages':pages[k],'rows':cells}
    return result


def verify(root,groups):
    assets=root/'assets'
    L=load(assets/'history-legislative-2024.json')
    P=load(assets/'history-president-2024.json')
    turnout=load(assets/'history-legislative-turnout-2024.json')['ballots']
    n_checked=0
    regional_towns=defaultdict(list)
    for k,q in groups.items():
        regional=isinstance(k,int)
        label=f'桃园市第{k:02}选区' if regional else None
        typ='regional' if regional or k=='pres' else k
        a=P if k=='pres' else L
        for r in q['rows']:
            town=r['town']
            level='town' if town else ('district' if regional else 'county')
            m={x['party'] if k=='party' else x['number']:x['votes'] for x in a['rows'] if x['county']==COUNTY and
               x['electorate']==typ and x['level']==level and x['town']==town and (not regional or x['district']==label)}
            keys=PARTIES if k=='party' else list(map(str,range(1,N[k]+1)))
            assert set(m)==set(keys) and [m[z] for z in keys]==r['ballotVotes'],(k,town,m,r)
            n_checked+=len(keys)
            if regional:
                if town:
                    regional_towns[town].append((k,r['stats']))
                else:
                    assert r['stats']==turnout['regional']['district'][COUNTY][str(k)]
            elif k=='pres':
                rec=next(x for x in P['townProfiles'] if x['county']==COUNTY and x['town']==town) if town else next(
                         x for x in P['contests'] if x['county_name']==COUNTY)
                assert r['stats']==[rec[f] for f in FIELDS],(k,town,r)
            else:
                assert r['stats']==(turnout[k]['town'][COUNTY][town] if town else turnout[k]['county'][COUNTY])
    county=turnout['regional']['county'][COUNTY]
    assert county==sum_cols(groups[k]['rows'][0]['stats'] for k in range(1,7))
    assert {t:sum_cols(z for _,z in v) for t,v in regional_towns.items()}==turnout['regional']['town'][COUNTY]
    split={t:[dict(district=k,originalStats=v) for k,v in a] for t,a in regional_towns.items() if len(a)>1}
    assert {t:{x['district'] for x in a} for t,a in split.items()}=={'桃园区':{1,4},'中坜区':{3,6}}
    return n_checked,county,split


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('pdf_directory',type=Path)
    p.add_argument('repo',type=Path)
    p.add_argument('--output',type=Path)
    a=p.parse_args()
    groups=parse(a.pdf_directory)
    n,county,split=verify(a.repo,groups)
    tasks=[r['taskId'] for r in load(a.repo/'reports/backfill-task-library.json')['records']
           if r['year']==2024 and r['county']=='桃园市／桃园县' and r['office'] in ('legislative','president')
           and r['field'] in ('source_verification','geography_verification')]
    assert len(tasks)==4
    out={'taskIds':tasks,'schemaVersion':1,'article':ARTICLE,'electionDate':'2024-01-13','county':COUNTY,'statsFieldOrder':FIELDS,
         'sources':{k:{'url':f'https://web.cec.gov.tw/api/file/{u}.pdf','sha256':s} for k,(u,s) in FILES.items()},
         'partyBallotOrder':PARTIES,'matchingVoteCells':n,'regionalCountyStats':county,'newSplitTownStats':split,
         'groups':{str(k):v for k,v in groups.items()}}
    if a.output:
        a.output.write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
    else:
        assert out==load(Path(__file__).with_name('evidence.json'))
    print(f'Verified {n} vote cells; {sum(len(g["rows"]) for g in groups.values())} original profiles including four split-town rows.')
if __name__=='__main__':
    main()
