import hashlib, json, sys
from pathlib import Path

root=Path(sys.argv[1]); pdf=Path(sys.argv[2])
fingerprint=hashlib.sha256(pdf.read_bytes()).hexdigest()
assert fingerprint=="ee3fccdb484f7a6ad19b40112c11c2c8b42ea4344f086d6886afdd642cbc60f5"
counties={"南竿鄉":[1,"李金梅","陳瑄健","林貽祥","陳振清","曹以雄","陳書建","葉世福"],
          "北竿鄉":[2,"陳鵬舉","陳貴忠","陳兆鎮","陳功漢"],
          "莒光鄉":[3,"陳寶官","劉美官"],"東引鄉":[4,"陳鳳儀","陳杭輝"]}
towns={"南竿鄉":"陳書禮","北竿鄉":"王詩乾","莒光鄉":"王大捷","東引鄉":"林日福"}
st=json.loads((root/'assets/history-local-1994.json').read_text())
ct=json.loads((root/'assets/history-local-1994-council.json').read_text())
field_ids={r['taskId'] for r in json.loads((root/'reports/backfill-task-library.json').read_text())['records']}
task_ids=["cdb5541ae256af5572b5a1a7","fd4bd4faf17c790723d22985"]
assert set(task_ids)<=field_ids
districts={x['number']:x for x in ct['districts'] if x['county']=='連江縣'}
assert set(districts)=={1,2,3,4}
town_contests={x['contest_id']:x for x in st['contests'] if x['election_id']=='1994-township' and x['county_id']=='连江县'}
assert len(town_contests)==4
town_records=[]
council_records=[]
for town,(d,*names) in counties.items():
 row=[[r[0],r[1]] for r in districts[d]['candidates']]
 assert row==[[i,n] for i,n in enumerate(names,1)]
 council_records += [dict(town=town,district=d,ballot=i,name=n) for i,n in row]
 a=[(int(x['ballot_number']),x['candidate_name_official']) for x in st['candidacies']
   if x['contest_id'] in town_contests and town_contests[x['contest_id']]['district_name_official']==town]
 assert a==[(1,towns[town])]
 town_records.append(dict(town=town,ballot=1,name=towns[town]))
assert len(council_records)==15 and len(town_records)==4
base='https://client.matsu.idv.tw/literature/matsunews/1994_01.pdf'
print(json.dumps(dict(county='連江縣',poll_date='1994-01-29',reported_registered_roster_publication_date='1994-01-18',
 tasks=task_ids, source=dict(url=base+'#page=37',sha256=fingerprint,printed_page=2,pdf_page=37,published='1994-01-19',locator='版面上方中左，縣選委會籲逐鹿須遵守法令；公布兩類候選人姓名與號次。'),
 second_check=dict(url=base+'#page=39',pdf_page=39,published='1994-01-20',locator='地區候選人展開競選活動；共19人，縣議員15、鄉長4。與第37頁名冊交叉，但同一刊/同一選務機關口徑。'),
 county_council=council_records,township=town_records,
 prior_evidence=dict(preliminary_registration='reports/1994-matsu-nomination-evidence-20261202.json',later_winners='reports/research-handoffs/20261209-lienchiang-township-announcement.md'),
 decision='仅补公告后完整名单的同期原版证据，建议审核独立名录维度。政党、票数、投票统计与当选不由此一并核定；不重录。'), ensure_ascii=False,indent=2))
