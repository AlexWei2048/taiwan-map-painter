import hashlib, html, json, re, sys, unicodedata
from pathlib import Path
directory=Path(sys.argv[1]); source=directory/'court2.html'
fingerprints={
 'chronology.pdf':'fcc68b05c414ec379e6b49debeefe487faa97fab38541d10f81a5d495a47671e',
 'court2.html':'bbe2dc0551b4c02b9db398a08289f5c9bf76073350ccd8f42f47e7486960580d',
 'official.pdf':'75318014a6a195b15c19e8ffad8fdd7bc53b697164b57a713a421ecd66363500'}
for k,v in fingerprints.items():
 assert hashlib.sha256((directory/k).read_bytes()).hexdigest()==v,k
plain=unicodedata.normalize('NFKC',html.unescape(re.sub(r'<[^>]+>','',source.read_text())))
plain=re.sub(r'\s+','',plain)
for phrase in ('96年度選上字第13號民事判決','原判決關於當選無效之訴部分廢棄','本件不得上訴','甲○之最後實際得票數係37萬9397票','乙○○實際所得為37萬8226票','兩者實際差距為1171票'):
 assert phrase in plain, phrase
chron=(directory/'chronology.txt').read_text().split('\f')
assert '96.12.01   發布高雄市第 4 屆市長補選公告' in chron[17] and '5. 高雄市第 4 屆市長補選投票' in chron[18]
local=json.loads((directory/'local06.json').read_text())
by=json.loads(Path(sys.argv[2]).read_text())
key='2006-mayor:高雄市:regional:高雄市'
reg=next(c for c in local['contests'] if c['contest_id']==key)
official={str(c['ballot_number']):c for c in local['candidacies'] if c['contest_id']==key}
original=[378303,1746,6599,1803,379417]
assert [official[str(i)]['votes'] for i in range(1,6)]==original
assert sum(original)==reg['valid_votes']==767868
assert [official[str(i)]['elected_official'] for i in range(1,6)]==[False,False,False,False,True]
assert not any(c['office']=='mayor' and c['date']=='2008-01-12' and '高雄' in c['county'] for c in by['contests'])
print(json.dumps({
 'scope':['2006-12-09原高雄市第4届市长选举司法验票','2008-01-12疑似补选目录误项'],
 'main_contest_id':key,
 'sources':{
 'original_returns':{'url':'https://web.cec.gov.tw/api/file/5cc8ffcc-37a6-4606-a877-5594a882fa44.pdf#page=1','locator':'附錄五之十六（一）','sha256':fingerprints['official.pdf']},
 'judicial_recount':{'url':'https://judgment.judicial.gov.tw/FJUD/data.aspx?ty=JD&id=KSHV%2C96%2C%E9%81%B8%E4%B8%8A%2C13%2C20071116%2C2','case':'臺灣高等法院高雄分院96年度選上字第13號','date':'2007-11-16','locator':'主文、事實及理由壹五（三）及貳關於當選無效、末尾不得上訴','sha256':fingerprints['court2.html']},
 'chronicle':{'url':'https://web.cec.gov.tw/api/file/e1ab8c94-5361-44bf-b117-38ad84ba29d1.pdf','pdf_pages':[18,19],'sha256':fingerprints['chronology.pdf']},
 'local_archives':{'url':'https://web.cec.gov.tw/khec/article/37757','scope':'原高雄市市長選舉原檔索引；第4屆只有2006年12月9日'},
 },
 'versions':[
 {'ballot':1,'name':'黃俊英','official_published':378303,'judicial_recount':378226,'change':-77,'elected':False},
 {'ballot':5,'name':'陳菊','official_published':379417,'judicial_recount':379397,'change':-20,'elected':True}],
 'original_valid_votes':767868,'published_margin':1114,'judicial_margin':1171,
 'listed_by_election':{'announcement_listed':'2007-12-01','poll_listed':'2008-01-12','decision':'exclude from actual-election catalog','reason':'The judgment restoring validity was final on 2007-11-16; the local election archives list only the December 2006 poll for this term and current main does not add a contest. No signed supplementary mayor notice or returns were found.'},
 'decision':'保存司法重验与原公告为两版。终审维持原选举及结果有效；未见选委会重行发布完整结果，不用两人重验票覆盖五人公告数据，不推算全市或分区有效、无效票。'
},ensure_ascii=False,indent=2))
