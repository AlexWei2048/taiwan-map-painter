"""Compare the city chronicle tables with the current archive. No production writes."""
import csv
import json
import subprocess
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
AREAS = ('东区','北区','香山区')
DATA = {
(1992,'regional'):(826,'3-9',[[17630,15758,103,18545,1537,2052,708,225,8950,165],[6683,10277,93,17612,654,1915,367,178,12141,172],[2211,3775,49,8161,221,598,110,86,4976,53]], [[102303,66854,65673,None],[79007,50966,50092,None],[32486,20618,20240,None]]),
(1992,'plains'):(828,'3-12',[[1,8,0,2,0,1,1,1,1],[0,2,1,1,2,3,4,5,1],[1,23,3,2,5,2,0,3,0]],[[51,15,15,0],[57,19,19,0],[82,40,39,1]]),
(1992,'mountain'):(829,'3-13',[[4,3,1,1,2,0,0,0,12],[4,1,3,0,3,1,1,0,15],[3,2,2,0,1,2,0,1,8]],[[87,27,23,4],[56,28,28,0],[57,21,19,2]]),
(1995,'regional'):(835,'3-18',[[649,17217,27652,18256],[811,10459,20268,16159],[264,2784,8922,8061]],[[106437,64587,63774,None],[81221,48346,47697,None],[35960,20318,20031,None]]),
(1995,'plains'):(837,'3-19',[[6,1,3,0,0,1,8,0,3],[4,6,6,3,4,0,10,3,4],[10,8,2,0,1,2,7,21,0]],[[59,None,None,None],[106,None,None,None],[92,None,None,None]]),
(1995,'mountain'):(837,'3-19',[[3,0,9,3,5,1,0,4,15],[4,0,2,1,6,0,3,2,16],[3,1,4,1,5,3,0,1,9]],[[121,None,None,None],[75,None,None,None],[72,None,None,None]])}
NAMES={
(1992,'regional'):'劉榮隆 謝啟大 趙福龍 柯建銘 黃提源 魏早炳 何南潛 李世芹 許武勝 王榮德',
(1992,'plains'):'武榮盛 蔡中涵 章仁香 莊金生 李訓榮 楊仁煌 劉文雄 高巍和 林榮元',
(1992,'mountain'):'蔡貴聰 華加志 林天生 王山里 黃修榮 胡德祥 田茂發 彭密成 高天來',
(1995,'regional'):'王榮德 高新武 林政則 柯建銘',
(1995,'plains'):'章仁香 王清堅 莊金生 林榮元 高巍和 連飛雄 蔡中涵 馬賢生 李景崇',
(1995,'mountain'):'溫梅桂 林建二 高揚昇 鍾思錦 瓦歷斯・貝林 林清良 翁文德 全文盛 馬賴・古麥'}
FEMALE={(1992,'regional',2),(1992,'regional',8),(1992,'plains',3),(1995,'plains',1),(1995,'mountain',1)}
INC={(1992,'regional',9),(1992,'plains',2),(1992,'plains',4),(1992,'mountain',9),
     (1995,'plains',3),(1995,'plains',5),(1995,'plains',7),(1995,'mountain',9)}
FIELDS=('registered_voters','ballots_cast','valid_votes','invalid_votes')
def load(name):
    return json.loads((ROOT/'assets'/name).read_text())
def run():
    archive={y:load(f'history-legislative-{y}.json') for y in (1992,1995)}
    local=load('history-legislative-1992-local.json')['ballots']
    # These metadata overlays are used in production; raw candidacy JSON nulls alone do not indicate missing data.
    profile_path = ROOT/'assets'/'history-legislative-candidates.js'
    overlays = json.loads(subprocess.check_output(
        ['node','-e','process.stdout.write(JSON.stringify(require(process.argv[1])))',str(profile_path)],
        text=True))
    turnout=load('history-legislative-turnout-1995.json')['ballots']
    out=[]; profiles=[]; stats=[]
    for (year,kind),(page,table,matrix,statmatrix) in DATA.items():
        isregional=kind=='regional'
        official=archive[year]
        people=sorted((r for r in official['rows'] if r['electorate']==kind and
                     (r['level']=='county' and r['county']=='新竹市' if isregional else r['level']=='national')),
                     key=lambda r:int(r['number']))
        names=NAMES[year,kind].split()
        assert len(people)==len(names)
        for n,(row,name) in enumerate(zip(people,names),1):
            assert int(row['number'])==n
            base=next(c for c in official['candidacies'] if f':{kind}:' in c['contest_id'] and
                 c['candidate_name']==row['name'] and int(c['ballot_number'])==n and
                 (not isregional or ':新竹市:' in c['contest_id']))
            gender='女' if (year,kind,n) in FEMALE else '男'
            inc=(year,kind,n) in INC
            existing_gender, existing_inc = overlays[str(year)]['candidates'][base['candidacy_id']]
            gender_status='matches' if gender==existing_gender else 'different'
            inc_status= ('matches' if existing_inc else 'different') if inc else ''
            p=823 if year==1992 and isregional else 824 if year==1992 else 830 if isregional and n<4 else 831
            profiles.append([year,kind,n,name,row['name'],gender,existing_gender,gender_status,'true' if inc else '',
                             existing_inc,inc_status,p])
        for area,printed,srow in zip(AREAS,matrix,statmatrix):
            if year==1992:
                rows=(next(x for x in local[kind]['districts'] if x['county']=='新竹市')['towns'] if isregional
                      else local[kind]['counties']['新竹市']['towns'])
                _,values,baseline_stat=next(x for x in rows if x[0]==area)
            else:
                values=[x['votes'] for x in sorted((r for r in official['rows'] if r['level']=='town' and
                        r['county']=='新竹市' and r['town']==area and r['electorate']==kind),key=lambda r:int(r['number']))]
                baseline_stat=turnout[kind]['town']['新竹市'][area]
            assert len(values)==len(printed)==len(names)
            for n,(a,b) in enumerate(zip(printed,values),1):
                out.append([year,kind,area,n,a,b,'match' if a==b else 'conflict',page,table])
            reg,ballots,valid,invalid=baseline_stat
            assert reg >= ballots == valid+invalid and sum(printed)==valid
            for field,a,b in zip(FIELDS,srow,baseline_stat):
                if a is not None:
                    assert a==b
                    stats.append([year,kind,area,field,a,b,832 if year==1995 and not isregional else page])
    return out,profiles,stats
def emit(name,header,rows):
    import sys
    file=HERE/name
    if '--write' in sys.argv:
        with file.open('w',encoding='utf-8',newline='') as output:
            csv.writer(output,lineterminator='\n').writerows([header,*rows])
    else:
        with file.open(encoding='utf-8',newline='') as existing:
            assert list(csv.reader(existing))==[[str(x) if x is not None else '' for x in row] for row in [header,*rows]]
if __name__=='__main__':
    v,p,s=run()
    emit('vote-comparison.csv',['year','electorate','town','number','printed_votes','baseline_votes','status','printed_page','table'],v)
    emit('candidate-evidence.csv',['year','electorate','number','printed_name','baseline_name','printed_gender','baseline_gender','gender_status','positive_incumbency','baseline_incumbency','incumbency_status','printed_page'],p)
    emit('statistics-comparison.csv',['year','electorate','town','field','printed_value','baseline_value','printed_page'],s)
    print('votes',len(v),'statistics',len(s),'people',len(p))
    print('vote conflicts',[x for x in v if x[6]!='match'])
    print('profile detail',[x for x in p if x[7]=='different' or x[10]=='different' or x[8]])
    assert len(v)==150 and len(p)==50 and len(s)==48
    assert all(x[6]=='match' for x in v) and all(x[7]=='matches' for x in p)
    assert sum(x[10]=='matches' for x in p)==8
    assert not any(x[10]=='different' for x in p)
