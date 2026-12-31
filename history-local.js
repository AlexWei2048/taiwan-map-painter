/* Year-specific local election results and period-appropriate map geography. */
(function(root){
 'use strict';
 const YEARS={
  mayor:[1993,1994,1997,1998,2001,2002,2005,2006,2009,2010,2014,2018,2022],
  council:[1994,1998,2002,2005,2006,2009,2010,2014,2018,2022],
  township:[1994,1998,2002,2005,2009,2014,2018,2022]
 };
 const CYCLES={1994:1993,1998:1997,2002:2001,2006:2005,2010:2009};
 const groupedOffice=office=>office==='mayor'||office==='council';
 function cycleYear(year,office){
  if(office==='council'&&year===1989)return 1990;
  if(!groupedOffice(office))return year;
  return Number(Object.keys(CYCLES).find(end=>CYCLES[end]===year))||year;
 }
 function yearLabel(year,office,separator='/'){
  if(office==='council'&&Number(year)===1990)return '1989'+separator+'1990';
  const splitYear=groupedOffice(office)&&CYCLES[year]&&!(office==='council'&&Number(year)<=2002);
  return splitYear?CYCLES[year]+separator+year:String(year);
 }
 const localUrl=year=>'assets/history-local-'+year+'.json?v=20261126-municipal-roster-v'+(year===1993?'20261218-yangmei1993-ballots162':year===1994?'20261224-qigu1994-v1-guiren-v2-penghu1994-v1-hsinchu1994-township-v1-yilan1994-township-v1-pingtung1994-township-v1-tainan1994-township-v1-taichung1994-township-v1-chiayi1994-township-v1-taoyuan1994-township-v2-taitung1994-township-v1-yunlin1994-township-v1-dongshi-single-candidate-v1-penghu1994-registration-gender-v1-nantou1994-shueili-gender-v1':(year===1997||year===2001)?'20261224-town-returns-v2':year===2018?'7':year===2002?'8':year===2006?'6':'5');
 const legacyCouncilUrl='assets/history-local-1994-council.json?v=20261224-taoyuan1994-incumbency-v1-nantou-gender-v2-tainan-attend-v1-changhua-gender-v1-keelung1994-gender-v1-keelung1994-wu-baoyu-v1-tainan1994-four-biographies-v1-keelung1994-li-cifu-gender-v1',legacyProfileUrl='sources/history-1994-changhua-council-profile.json?v=1',supplementUrl='assets/history-local-council-supplement.json?v=20261227-quota-provenance-v8';
 // The 1993 Hsinchu incumbent-only correction changes candidate identity metadata, not any cached trend projection. Keep its aggregate input version unchanged; the full regression compares every generated summary.
 // Nantou 1994 adds county-only turnout evidence; no candidate votes, seats, or party trend inputs change. Keep the aggregate projection version stable; regression tests compare actual generated summaries.
 // The v7 supplement updates quota provenance only, not trend inputs; retain v6 trend signature until values change.
 const trendSummarySourceVersion=()=>JSON.stringify([...new Set([...YEARS.mayor,...YEARS.council])].filter(y=>y<2022).sort((a,b)=>a-b).map(y=>y===1993?localUrl(y).replace('20261218-yangmei1993-ballots162','5'):y===1994?localUrl(y).replace('20261224-qigu1994-v1-guiren-v2-penghu1994-v1-hsinchu1994-township-v1-yilan1994-township-v1-pingtung1994-township-v1-tainan1994-township-v1-taichung1994-township-v1-chiayi1994-township-v1-taoyuan1994-township-v2-taitung1994-township-v1-yunlin1994-township-v1-dongshi-single-candidate-v1-penghu1994-registration-gender-v1-nantou1994-shueili-gender-v1','73'):(y===1997||y===2001)?localUrl(y).replace('20261224-town-returns-v2','5'):localUrl(y)).concat([legacyCouncilUrl.replace('-keelung1994-li-cifu-gender-v1','').replace('-tainan1994-four-biographies-v1','').replace('20261224-taoyuan1994-incumbency-v1-nantou-gender-v2-tainan-attend-v1-changhua-gender-v1','20261224-taoyuan1994-incumbency-v1').replace('20261218-taipei1994-ballot159','74'),legacyProfileUrl,'assets/history-local-council-supplement.json?v=20261126-statutory-quota-v6']));
 const pending=(root.HistoryQueryCache||(typeof module!=='undefined'&&module.exports?require('./history-query-cache.js'):null)).createCache(8),supplementYears=new Set([1994,1998,2002,2005,2006,2009,2010,2014,2018]);
 let supplementRequest;
 let legacyCouncilRequest;
 function enrichLegacyGender(archive,references){
  // Never infer sex from a name or party from a later election. Require
  // unique exact candidate, county, district and electorate matches in
  // both independent 1998 and 2002 election snapshots.
  if(references.length!==2||references.some(s=>!s))return archive;
  const convert=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null)).Converter({from:'t',to:'cn'});
  const norm=s=>convert(String(s||'')).replaceAll('臺','台').trim();
  const key=(county,number,electorate,name)=>JSON.stringify([norm(county),String(number),electorate,norm(name)]);
  const maps=references.map(s=>{
   const ids=new Set(s.elections.filter(e=>e.office==='council').map(e=>e.election_id));
   const contests=new Map(s.contests.filter(c=>ids.has(c.election_id)).map(c=>[c.contest_id,c]));
   const map=new Map();
   for(const c of s.candidacies){
    const d=contests.get(c.contest_id);if(!d)continue;
    const number=d.district_number??String(d.district_name).match(/\d+/)?.[0];
    if(number==null)continue;
    const k=key(d.county_name,Number(number),d.electorate,c.candidate_name_official||c.candidate_name);
    const arr=map.get(k)||[];arr.push(c);map.set(k,arr);
   }
   return map;
  });
  return {...archive,districts:archive.districts.map(d=>{
   const gender_sources={...(d.gender_sources||{})};
   const candidates=d.candidates.map(c=>{
    if(c[4])return c;
    const k=key(d.county,d.number,d.electorate,c[1]),matches=maps.map(m=>m.get(k)||[]);
    if(matches.some(m=>m.length!==1))return c;
    const [a,b]=matches.map(m=>m[0]);
    if(!['男','女'].includes(a.gender)||a.gender!==b.gender)return c;
    gender_sources[String(c[0])]={method:'cross-election exact match',years:references.map(s=>s.year),candidacy_ids:[a.candidacy_id,b.candidacy_id]};
    return c.map((v,i)=>i===4?a.gender:v);
   });
   return {...d,candidates,gender_sources};
  })};
 }
 // Printed page 895, table 5-6. Text only, never a whole-town geometry key.
 const hsinchu1994Printed=[["東門里", "榮光里", "成功里", "育賢里", "中正里", "親仁里", "文華里", "復中里", "三民里", "公園里", "東園里", "東山里", "東勢里", "光復里", "前溪里", "水源里", "千甲里", "綠水里", "埔頂里", "仙宮里", "龍山里", "新莊里", "仙水里", "金山里", "建功里", "光明里", "立功里", "偉功里", "軍功里", "武功里", "豐功里", "科園里", "關東里"], ["南門里", "關帝里", "南市里", "福德里", "振興里", "新興里", "竹蓮里", "南大里", "寺前里", "下竹里", "頂竹里", "光鎮里", "高峰里", "柴橋里"], ["客雅里", "育英里", "曲溪里", "西雅里", "南勢里", "大鵬里", "西門里", "仁德里", "潛園里", "中央里", "崇禮里", "石坊里"], ["北門里", "中興里", "大同里", "中山里", "長和里", "新民里", "民富里", "水田里", "文雅里", "光田里", "士林里", "福林里", "古賢里", "湳雅里", "舊社里", "武陵里", "南寮里", "舊港里", "康樂里", "港北里", "中寮里", "海濱里", "磐石里", "新雅里", "光華里", "金華里", "境福里"], ["頂埔里", "中埔里", "埔前里", "牛埔里", "樹下里", "浸水里", "虎林里", "虎山里", "港南里", "香山里", "大庄里", "美山里", "朝山里", "東香里", "香村里", "海山里", "鹽水里", "內湖里", "南港里", "中隘里", "南隘里", "大湖里", "茄苳里"]];
 const hsinchu1994Display=[["东门里", "荣光里", "成功里", "育贤里", "中正里", "亲仁里", "文华里", "复中里", "三民里", "公园里", "东园里", "东山里", "东势里", "光复里", "前溪里", "水源里", "千甲里", "绿水里", "埔顶里", "仙宫里", "龙山里", "新庄里", "仙水里", "金山里", "建功里", "光明里", "立功里", "伟功里", "军功里", "武功里", "丰功里", "科园里", "关东里"], ["南门里", "关帝里", "南市里", "福德里", "振兴里", "新兴里", "竹莲里", "南大里", "寺前里", "下竹里", "顶竹里", "光镇里", "高峰里", "柴桥里"], ["客雅里", "育英里", "曲溪里", "西雅里", "南势里", "大鹏里", "西门里", "仁德里", "潜园里", "中央里", "崇礼里", "石坊里"], ["北门里", "中兴里", "大同里", "中山里", "长和里", "新民里", "民富里", "水田里", "文雅里", "光田里", "士林里", "福林里", "古贤里", "湳雅里", "旧社里", "武陵里", "南寮里", "旧港里", "康乐里", "港北里", "中寮里", "海滨里", "磐石里", "新雅里", "光华里", "金华里", "境福里"], ["顶埔里", "中埔里", "埔前里", "牛埔里", "树下里", "浸水里", "虎林里", "虎山里", "港南里", "香山里", "大庄里", "美山里", "朝山里", "东香里", "香村里", "海山里", "盐水里", "内湖里", "南港里", "中隘里", "南隘里", "大湖里", "茄苳里"]];
 const hsinchu1994CouncilEvidence={"source":"https://tcmb.culture.tw/zh-tw/detail?id=167276&indexCode=Culture_Object","scopePage":{"printed_page":895,"url":"https://dcm.s3.hicloud.net.tw/new/f_upload/collection/2019-06-26/069cf396-5b46-463d-9b7c-ed8e661e2c6d/84e7118c-6f05-43db-b411-3b76ff4e869e.jpg","sha256":"8a0e5d92a97190cd177e221a4c65dfa742a0c7b96946772dde257240c9fc1221","filename_for_reproduction":"167276-02.jpg"},"proof":"sources/history-expansion/research/1994-hsinchu-city-council-scope-incumbents/scope-and-checks.json","identityProof":"sources/history-expansion/research/1994-hsinchu-city-council-scope-incumbents/incumbent-evidence.json","sourceEvidence":"sources/history-expansion/research/1994-hsinchu-city-council-scope-incumbents/source-evidence.json","districts":[{"number":1,"admin":"東區","scopeTreatment":"part_of_administrative_district","unitCount":33,"seats":9,"reserved":1,"originalScope":"舊東區，東區東門里等33里"},{"number":2,"admin":"東區","scopeTreatment":"part_of_administrative_district","unitCount":14,"seats":4,"reserved":0,"originalScope":"舊南區，東區南門里等14里"},{"number":3,"admin":"北區","scopeTreatment":"part_of_administrative_district","unitCount":12,"seats":3,"reserved":0,"originalScope":"舊西區，北區客雅里等12里"},{"number":4,"admin":"北區","scopeTreatment":"part_of_administrative_district","unitCount":27,"seats":6,"reserved":1,"originalScope":"舊北區，北區北門里等27里"},{"number":5,"admin":"香山區","scopeTreatment":"full_administrative_district","unitCount":23,"seats":4,"reserved":0,"originalScope":"香山區"}],"incumbents":[{"district":2,"number":3,"name":"許文河","votes_in_existing_archive":3260,"incumbent_as_before":null,"incumbent_supported":true,"source_occupation":"市議員","printed_page":897,"registration_record_date":"1994-01-15","status":"new_direct_evidence","scan":{"printed_page":897,"url":"https://dcm.s3.hicloud.net.tw/new/f_upload/collection/2019-06-26/2aefb6d9-5459-461d-93d2-794391d419d8/2f3facaa-e250-4575-a217-34dea37c1f4b.jpg","sha256":"37555f7752b2880bac06a29e89956241f2972528e6247add39b94642e2818851","filename_for_reproduction":"167276-04.jpg"}},{"district":2,"number":5,"name":"黃鴻銘","votes_in_existing_archive":2452,"incumbent_as_before":null,"incumbent_supported":true,"source_occupation":"市議員","printed_page":898,"registration_record_date":"1994-01-15","status":"new_direct_evidence","scan":{"printed_page":898,"url":"https://dcm.s3.hicloud.net.tw/new/f_upload/collection/2019-06-26/0648ccb6-69c5-4b1f-af7a-85cac4b3d9e7/a0f2fa94-22bb-423e-bc51-84e6d585df40.jpg","sha256":"2853e0ba759b840bea224345d4cb898d63dd4780236f19231b8b9a61796f01df","filename_for_reproduction":"167276-07.jpg"}},{"district":4,"number":2,"name":"方應臣","votes_in_existing_archive":3390,"incumbent_as_before":null,"incumbent_supported":true,"source_occupation":"市議員","printed_page":898,"registration_record_date":"1994-01-15","status":"new_direct_evidence","scan":{"printed_page":898,"url":"https://dcm.s3.hicloud.net.tw/new/f_upload/collection/2019-06-26/0648ccb6-69c5-4b1f-af7a-85cac4b3d9e7/a0f2fa94-22bb-423e-bc51-84e6d585df40.jpg","sha256":"2853e0ba759b840bea224345d4cb898d63dd4780236f19231b8b9a61796f01df","filename_for_reproduction":"167276-07.jpg"}},{"district":4,"number":10,"name":"李黃錦燕","votes_in_existing_archive":4380,"incumbent_as_before":true,"incumbent_supported":true,"source_occupation":"市議員","printed_page":899,"registration_record_date":"1994-01-15","status":"already_verified","scan":{"printed_page":899,"url":"https://dcm.s3.hicloud.net.tw/new/f_upload/collection/2019-06-26/986e9436-715b-4445-9359-f56d674ad429/8f03f661-79ff-4fbc-81c8-2b2a26755954.jpg","sha256":"ed0e80970e514e4edb5698befe8f974678d8a660ac3188d47b9a60fca908eb41","filename_for_reproduction":"167276-09.jpg"}},{"district":5,"number":3,"name":"何明輝","votes_in_existing_archive":3419,"incumbent_as_before":null,"incumbent_supported":true,"source_occupation":"市議員","printed_page":899,"registration_record_date":"1994-01-15","status":"new_direct_evidence","scan":{"printed_page":899,"url":"https://dcm.s3.hicloud.net.tw/new/f_upload/collection/2019-06-26/986e9436-715b-4445-9359-f56d674ad429/8f03f661-79ff-4fbc-81c8-2b2a26755954.jpg","sha256":"ed0e80970e514e4edb5698befe8f974678d8a660ac3188d47b9a60fca908eb41","filename_for_reproduction":"167276-09.jpg"}}],"winners":[{"district":1,"number":14,"votes_printed":6354,"printed_page":902},{"district":1,"number":3,"votes_printed":4524,"printed_page":902},{"district":1,"number":17,"votes_printed":4448,"printed_page":902},{"district":1,"number":1,"votes_printed":3837,"printed_page":902},{"district":1,"number":10,"votes_printed":3614,"printed_page":902},{"district":1,"number":16,"votes_printed":3482,"printed_page":903},{"district":1,"number":2,"votes_printed":3477,"printed_page":903},{"district":1,"number":15,"votes_printed":3132,"printed_page":903},{"district":1,"number":7,"votes_printed":2655,"printed_page":903},{"district":2,"number":1,"votes_printed":5594,"printed_page":903},{"district":2,"number":6,"votes_printed":3878,"printed_page":903},{"district":2,"number":3,"votes_printed":3260,"printed_page":903},{"district":2,"number":4,"votes_printed":3117,"printed_page":903},{"district":3,"number":6,"votes_printed":4929,"printed_page":903},{"district":3,"number":4,"votes_printed":3066,"printed_page":903},{"district":3,"number":5,"votes_printed":2877,"printed_page":903},{"district":4,"number":11,"votes_printed":4723,"printed_page":903},{"district":4,"number":4,"votes_printed":4644,"printed_page":903},{"district":4,"number":10,"votes_printed":4380,"printed_page":903},{"district":4,"number":1,"votes_printed":4285,"printed_page":903},{"district":4,"number":3,"votes_printed":3932,"printed_page":903},{"district":4,"number":5,"votes_printed":3717,"printed_page":903},{"district":5,"number":5,"votes_printed":4377,"printed_page":903},{"district":5,"number":4,"votes_printed":4189,"printed_page":903},{"district":5,"number":3,"votes_printed":3419,"printed_page":903},{"district":5,"number":6,"votes_printed":3247,"printed_page":903}],"derivedStatistics":[{"town":"東區","source_constituencies":[1,2],"statistics":{"registered_voters":103035,"ballots_cast":68474,"valid_votes":67108,"invalid_votes":1366},"status":"derived_sum_of_existing_district_profiles_using_1994_boundaries_not_a_printed_town_return"},{"town":"北區","source_constituencies":[3,4],"statistics":{"registered_voters":79572,"ballots_cast":53033,"valid_votes":51970,"invalid_votes":1063},"status":"derived_sum_of_existing_district_profiles_using_1994_boundaries_not_a_printed_town_return"},{"town":"香山區","source_constituencies":[5],"statistics":{"registered_voters":33117,"ballots_cast":24632,"valid_votes":24169,"invalid_votes":463},"status":"derived_sum_of_existing_district_profiles_using_1994_boundaries_not_a_printed_town_return"}],"cityStatistics":{"registered_voters":215724,"ballots_cast":146139,"valid_votes":143247,"invalid_votes":2892}};
 const hsinchu1994BridgedTenure=[{"number":2,"name":"王兩旺","votes":3477,"value":true,"prior":null,"beforePage":583,"afterPage":736,"beforeRole":"附議人","afterRole":"附議人","task":"ece57080fe3c9118962a016c","before":{"id":"015z-03-08-050601-0219","page":583,"date":"1993-12-28","meeting":"第17次臨時大會第三次會議","role":"附議人","motion":"臨三三○七號","members":["黃鴻銘","王兩旺","鄭萬德","何明輝"],"url":"https://htcc.digital.th.gov.tw/application.php?act=getimg&file=015z-03-08/015z-03-08-0593.jpg","bytes":309894,"sha256":"b6d6bc81cf03c5554573709c1e9dbee466f10b919763cea4783001a22af1561c"},"after":{"id":"015z-03-08-050603-0253","page":736,"date":"1994-02-22","meeting":"第18次臨時大會第五次會議","motion":"臨三三○九號","role":"動議人及附議人","motionMembers":["李黃錦燕","郭霖炭"],"secondMembers":["宋金海","鄭成光","黃鴻銘","王兩旺"],"url":"https://htcc.digital.th.gov.tw/application.php?act=getimg&file=015z-03-08/015z-03-08-0746.jpg","bytes":240512,"sha256":"498cb61ad9b2d4a451d8583f050ca7f6e2948465ae6c483b719df6f18f7360a8"}},{"number":16,"name":"郭霖炭","votes":3482,"value":true,"prior":null,"beforePage":417,"afterPage":736,"beforeRole":"議員質詢","afterRole":"動議人","task":"4498fa782360851f64bb0b84","before":{"id":"015z-03-08-060800-0148","page":417,"date":"1993-11-19","meeting":"第8次定期大會第十三次會議","role":"議員質詢","members":["郭霖炭"],"url":"https://htcc.digital.th.gov.tw/application.php?act=getimg&file=015z-03-08/015z-03-08-0427.jpg","bytes":619963,"sha256":"3ca75de6f1a0820b27cd81f271a603c863dece0e6a71cf5d737e89cdc6cc5981"},"after":{"id":"015z-03-08-050603-0253","page":736,"date":"1994-02-22","meeting":"第18次臨時大會第五次會議","motion":"臨三三○九號","role":"動議人及附議人","motionMembers":["李黃錦燕","郭霖炭"],"secondMembers":["宋金海","鄭成光","黃鴻銘","王兩旺"],"url":"https://htcc.digital.th.gov.tw/application.php?act=getimg&file=015z-03-08/015z-03-08-0746.jpg","bytes":240512,"sha256":"498cb61ad9b2d4a451d8583f050ca7f6e2948465ae6c483b719df6f18f7360a8"}}];
 const hsinchu1994AttendanceEvidence={"records":[{"page":584,"id":"015z-03-08-030500-0221","kind":"席次表","meeting":"第17次臨時會","range":["1993-12-24","1993-12-31"],"url":"https://htcc.digital.th.gov.tw/application.php?act=getimg&file=015z-03-08/015z-03-08-0594.jpg","bytes":269899,"sha256":"e57dc8cde0f986ae62026f589c8b37b973afb5d35e473c97ffa1254105598057"},{"page":585,"id":"015z-03-08-031200-0222","kind":"出缺席表","meeting":"第17次臨時會","range":["1993-12-24","1993-12-31"],"url":"https://htcc.digital.th.gov.tw/application.php?act=getimg&file=015z-03-08/015z-03-08-0595.jpg","bytes":437457,"sha256":"bbdc501b7d0741f08cd56e6154c92cf9cd52789a838591933c76766f7d993144"},{"page":737,"id":"015z-03-08-030500-0254","kind":"席次表","meeting":"第18次臨時會","range":["1994-02-17","1994-02-23"],"url":"https://htcc.digital.th.gov.tw/application.php?act=getimg&file=015z-03-08/015z-03-08-0747.jpg","bytes":288836,"sha256":"793f084021c7ef994c8ab47e80b6b8e5b564013a157d4028b8bc2103110dcc4e"},{"page":738,"id":"015z-03-08-031200-0255","kind":"出缺席表","meeting":"第18次臨時會","range":["1994-02-17","1994-02-23"],"url":"https://htcc.digital.th.gov.tw/application.php?act=getimg&file=015z-03-08/015z-03-08-0748.jpg","bytes":447796,"sha256":"86c05385d19f28fbe4d910026b4490f9dee5cd2567a240d4e1e4449e97bfae43"}],"decisions":[{"district":1,"number":10,"name":"張淇𬈥","votes":3614,"value":true,"prior":null,"seat":7,"attendanceRow":5,"task":"ba0d213b6e51c0b2026f0f40","before":"1993-12-31","after":"1994-02-18","beforeMark":"○","afterMark":"○"},{"district":4,"number":3,"name":"謝嘉興","votes":3932,"value":true,"prior":null,"seat":10,"attendanceRow":19,"task":"18a96dcaefe24799cd96917d","before":"1993-12-31","after":"1994-02-18","beforeMark":"○","afterMark":"○"},{"district":1,"number":3,"name":"鄭萬德","votes":4524,"value":true,"prior":null,"seat":16,"attendanceRow":4,"task":"c05a48f4bc562ac4f49d262e","before":"1993-12-31","after":"1994-02-18","beforeMark":"○","afterMark":"○"},{"district":3,"number":4,"name":"陳憲聰","votes":3066,"value":true,"prior":null,"seat":22,"attendanceRow":17,"task":"719c84941ffdb1ca66607f01","before":"1993-12-31","after":"1994-02-18","beforeMark":"○","afterMark":"○"}],"seatRoster":[{"seat":1,"name":"楊金木","expected":[{"district":4,"number":1,"votes":4285,"prior":true}]},{"seat":2,"name":"何清田","expected":[]},{"seat":3,"name":"方應臣","expected":[{"district":4,"number":2,"votes":3390,"prior":true}]},{"seat":4,"name":"徐信芳","expected":[{"district":2,"number":4,"votes":3117,"prior":true}]},{"seat":5,"name":"鍾淑英","expected":[{"district":1,"number":15,"votes":3132,"prior":true}]},{"seat":6,"name":"江政弘","expected":[]},{"seat":7,"name":"張淇𬈥","expected":[{"district":1,"number":10,"votes":3614,"prior":null}]},{"seat":8,"name":"許文河","expected":[{"district":2,"number":3,"votes":3260,"prior":true}]},{"seat":9,"name":"駱克銘","expected":[{"district":3,"number":6,"votes":4929,"prior":true}]},{"seat":10,"name":"謝嘉興","expected":[{"district":4,"number":3,"votes":3932,"prior":null}]},{"seat":11,"name":"李黃錦燕","expected":[{"district":4,"number":10,"votes":4380,"prior":true}]},{"seat":12,"name":"何明輝","expected":[{"district":5,"number":3,"votes":3419,"prior":true}]},{"seat":13,"name":"郭霖炭","expected":[{"district":1,"number":16,"votes":3482,"prior":true}]},{"seat":14,"name":"黃鴻銘","expected":[{"district":2,"number":5,"votes":2452,"prior":true}]},{"seat":15,"name":"王兩旺","expected":[{"district":1,"number":2,"votes":3477,"prior":true}]},{"seat":16,"name":"鄭萬德","expected":[{"district":1,"number":3,"votes":4524,"prior":null}]},{"seat":17,"name":"鄭成光","expected":[{"district":5,"number":4,"votes":4189,"prior":true}]},{"seat":18,"name":"彭昆耀","expected":[{"district":4,"number":11,"votes":4723,"prior":true}]},{"seat":19,"name":"吳秋穀","expected":[]},{"seat":20,"name":"宋金海","expected":[{"district":2,"number":6,"votes":3878,"prior":true}]},{"seat":21,"name":"余泉霖","expected":[{"district":1,"number":17,"votes":4448,"prior":true}]},{"seat":22,"name":"陳憲聰","expected":[{"district":3,"number":4,"votes":3066,"prior":null}]},{"seat":23,"name":"張憲堂","expected":[{"district":5,"number":2,"votes":2154,"prior":true}]},{"seat":24,"name":"曾瑞興","expected":[]},{"seat":25,"name":"郁慶榮","expected":[]}],"attendanceOrder":["楊金木","何清田","郭霖炭","鄭萬德","張淇𬈥","曾瑞興","王兩旺","江政弘","余泉霖","鍾淑英","宋金海","徐信芳","許文河","黃鴻銘","駱克銘","郁慶榮","陳憲聰","彭昆耀","謝嘉興","方應臣","李黃錦燕","吳秋穀","何明輝","鄭成光","張憲堂"]};
 function applyHsinchu1994CouncilEvidence(archive){
  const p=hsinchu1994CouncilEvidence,fail=()=>{throw Error('1994新竹市议员历史范围或现任原件对账失败')},ds=archive.districts.filter(d=>d.county==='新竹市'&&d.electorate==='regional'),keys=['registered_voters','ballots_cast','valid_votes','invalid_votes'],sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
  if(ds.length!==5||sum(ds,d=>d.seats)!==26||sum(ds,d=>d.reserved_seats)!==2||keys.some(k=>sum(ds,d=>d[k])!==p.cityStatistics[k]))fail();
  const patched=new Map();
  for(const x of p.districts){
   const d=ds.find(d=>d.number===x.number);if(!d||d.scope!==x.originalScope||d.seats!==x.seats||d.reserved_seats!==x.reserved||JSON.stringify(d.scope_names)!==JSON.stringify(x.number===5?['香山區']:[]))fail();
   // Do not populate scope_names for partial administrative areas. That field means a complete town.
   const roster=hsinchu1994Printed[x.number-1];if(roster.length!==x.unitCount||new Set(roster).size!==x.unitCount)fail();
   patched.set(d,{...d,printed_villages:roster.slice(),scope_source:p.scopePage.url,scope_geometry_note:'市志印895页转录当届公告，文字范围已核；里名仅作文献证据，不是历史测绘几何或分里选票。',scope_evidence:{kind:'verified-historical-legal-text',source:p.scopePage.url,sha256:p.scopePage.sha256,printed_page:895,official_notice:'八二省選一字第六一九號（1993-11-29）',reference:p.proof,administrative_district:x.admin,scope_treatment:x.scopeTreatment,unit_count:x.unitCount},incumbent_sources:{...d.incumbent_sources}});
  }
  for(const x of p.incumbents){
   const d=ds.find(d=>d.number===x.district),c=d?.candidates.find(c=>c[0]===x.number),v=d?.incumbent_sources?.[x.number]?.value??null;
   if(!c||c[1]!==x.name||c[2]!==x.votes_in_existing_archive||v!==x.incumbent_as_before||x.source_occupation!=='市議員'||x.registration_record_date!=='1994-01-15'||!x.incumbent_supported||!x.scan?.url||!/^[a-f0-9]{64}$/.test(x.scan.sha256))fail();
   if(v===null)patched.get(d).incumbent_sources[String(x.number)]={value:true,source_url:x.scan.url,source_sha256:x.scan.sha256,source_locator:'续修新竹市志印'+x.printed_page+'页，当届候选登记职业栏明印市议员（1994-01-15）',method:'contemporaneous_registration_occupation',confidence:'direct_contemporaneous_registration',election_date:'1994-01-29',original_name:x.name,ballot_number:x.number,votes:x.votes_in_existing_archive,source_report:p.identityProof};
  }
  for(const x of hsinchu1994BridgedTenure){
   const d=ds.find(d=>d.number===1),c=d?.candidates.find(c=>c[0]===x.number),v=d?.incumbent_sources?.[x.number]?.value??null,b=x.before,a=x.after;
   if(!c||c[1]!==x.name||c[2]!==x.votes||c[5]!==true||v!==x.prior||x.value!==true||b.date>='1994-01-29'||a.date<='1994-01-29'||a.date>='1994-03-01'||!b.members.includes(x.name)||!(x.afterRole==='動議人'?a.motionMembers:a.secondMembers).includes(x.name)||[b,a].some(r=>!r.id.startsWith('015z-03-08-')||!r.url.startsWith('https://htcc.digital.th.gov.tw/application.php?act=getimg&file=015z-03-08/')||!/^[a-f0-9]{64}$/.test(r.sha256)))fail();
   patched.get(d).incumbent_sources[String(x.number)]={value:true,source_url:a.url,source_sha256:a.sha256,secondary_source:b.url,secondary_source_sha256:b.sha256,source_locator:'新竹市议会第三届议事录印'+b.page+'页（'+b.date+'，'+x.beforeRole+'）及印'+a.page+'页（'+a.date+'，'+x.afterRole+'），同届投票日前后均有直接议员职务记录',method:'contemporaneous_same_term_duties_bracketing_election',confidence:'direct_official_meeting_records',election_date:'1994-01-29',original_name:x.name,ballot_number:x.number,votes:x.votes,source_report:'sources/history-expansion/research/1994-hsinchu-city-council-bridged-tenure/evidence.json'};
  }
  const attendance=hsinchu1994AttendanceEvidence,allCandidates=ds.flatMap(d=>d.candidates.map(c=>({d,c}))),pick=k=>attendance.records.find(r=>r.page===k),before=pick(585),after=pick(738);
   if(allCandidates.length!==49||attendance.seatRoster.length!==25||new Set(attendance.seatRoster.map(r=>r.name)).size!==25||attendance.attendanceOrder.length!==25||new Set(attendance.attendanceOrder).size!==25||attendance.seatRoster.some(r=>!attendance.attendanceOrder.includes(r.name))||attendance.records.map(r=>r.page).join(',')!=='584,585,737,738'||attendance.records.some(r=>!r.id.startsWith('015z-03-08-')||!/^[a-f0-9]{64}$/.test(r.sha256)||!r.url.startsWith('https://htcc.digital.th.gov.tw/application.php?act=getimg&file=015z-03-08/')))fail();
   for(const r of attendance.seatRoster){const hits=allCandidates.filter(({c})=>c[1]===r.name);if(JSON.stringify(hits.map(({d,c})=>({district:d.number,number:c[0],votes:c[2],prior:patched.get(d).incumbent_sources[c[0]]?.value??null})))!==JSON.stringify(r.expected))fail();}
   for(const x of attendance.decisions){const d=ds.find(d=>d.number===x.district),c=d?.candidates.find(c=>c[0]===x.number),v=patched.get(d)?.incumbent_sources[x.number]?.value??null;if(!c||c[1]!==x.name||c[2]!==x.votes||c[5]!==true||v!==x.prior||x.value!==true||x.beforeMark!=='○'||x.afterMark!=='○'||x.before!==before.range[1]||x.after<after.range[0]||x.after>after.range[1]||x.before>='1994-01-29'||x.after<='1994-01-29'||x.after>='1994-03-01'||attendance.seatRoster[x.seat-1].name!==x.name||attendance.attendanceOrder[x.attendanceRow-1]!==x.name)fail();
    patched.get(d).incumbent_sources[String(x.number)]={value:true,source_url:after.url,source_sha256:after.sha256,secondary_source:before.url,secondary_source_sha256:before.sha256,source_locator:'新竹市议会第三届第17及18次临时会出缺席原表印585/738页（'+x.before+'及'+x.after+'均圈记出席），同届席次表印584/737页，席'+x.seat+'及出缺席名次'+x.attendanceRow+'；均非选举候选号次',method:'contemporaneous_same_term_attendance_bracketing_election',confidence:'direct_official_attendance_summary_from_signin',election_date:'1994-01-29',original_name:x.name,ballot_number:x.number,votes:x.votes,source_report:'sources/history-expansion/research/1994-hsinchu-city-council-bridged-tenure/attendance-and-seats.json'};
   }
  for(const x of p.winners){const c=ds.find(d=>d.number===x.district)?.candidates.find(c=>c[0]===x.number);if(!c||!c[5]||c[2]!==x.votes_printed)fail();}
  for(const x of p.derivedStatistics){if(keys.some(k=>sum(ds.filter(d=>x.source_constituencies.includes(d.number)),d=>d[k])!==x.statistics[k]))fail();}
  return {...archive,districts:archive.districts.map(d=>patched.get(d)||d)};
 }
 function applyLienchiang1994CouncilEvidence(archive){
  const ds=archive.districts.filter(d=>d.county==='連江縣'&&d.number===1&&d.electorate==='regional');
  const d=ds[0],c=d?.candidates.find(c=>c[0]===6);
  if(ds.length!==1||!c||c[1]!=='陳書建'||c[2]!==295||c[5]!==true||d.candidates.length!==7||d.seats!==5||d.valid_votes!==1595||d.candidates.reduce((n,c)=>n+c[2],0)!==1595||d.candidates.filter(c=>c[5]).length!==5||d.incumbent_sources?.[6]?.value===true)throw Error('1994连江县议员身份原件对账失败');
  const proof={"value":false,"source_url":"https://www.mtcc.gov.tw/ch/content/7231?mcid=108570","secondary_source":"https://www.mtcc.gov.tw/ch/content/7229","additional_source":"https://client.matsu.idv.tw/gov/council/meeting/ZD_0102.pdf#page=5","source_report":"sources/history-expansion/research/1994-lienchiang-council-d1-incumbency-identity/evidence.json","method":"complete_term_roster_identity_disambiguation","confidence":"official_roster_crosscheck","source_locator":"临时县议会12人简历陈书平条；第一届县议会陈书建简历。不同生年及履历，首届当选名册明确陈书建。","limitation":"沿用完整过渡期临时议员名录口径，非投票日逐日任免名册；本轮复阅两份县议会网页，未重新取得议事录PDF。","election_date":"1994-01-29","original_name":"陳書建","ballot_number":6,"votes":295};
  return {...archive,districts:archive.districts.map(x=>x===d?{...x,incumbent_sources:{...x.incumbent_sources,6:x.incumbent_sources?.[6]??proof}}:x)};
 }
 function applyLienchiang1994CouncilGenderEvidence(archive){
  const genderDistricts=archive.districts.filter(x=>x.county==='連江縣'&&x.number===4&&x.electorate==='regional');
  const g=genderDistricts[0],genderProof={"value":"女","source_url":"https://client.matsu.idv.tw/literature/matsunews/1994_01.pdf#page=9","source_sha256":"ee3fccdb484f7a6ad19b40112c11c2c8b42ea4344f086d6886afdd642cbc60f5","source_locator":"1994-01-05《馬祖日報》第二版，PDF第9页，中央「東引西線無戰事　未聞煙硝味」报道，直接明确陳鳳儀为当地首位女性候选人，并与陳杭輝竞争县议员。","secondary_source":"https://www.dongyin.gov.tw/chhtml/Detail/2537?mcid=97267","source_report":"sources/history-expansion/research/1994-lienchiang-council-d4-gender/evidence.json","method":"contemporaneous_explicit_gender_official_results_identity_crosscheck","confidence":"contemporaneous_news_and_official_results","election_date":"1994-01-29","original_name":"陳鳳儀","ballot_number":1,"votes":104};
  if(genderDistricts.length!==1||g.scope!=='東引鄉'||JSON.stringify(g.scope_names)!=='["東引鄉"]'||g.seats!==1||g.registered_voters!==423||g.valid_votes!==296||g.ballots_cast!==null||g.invalid_votes!==null||JSON.stringify(g.candidates)!=='[[1,"陳鳳儀",104,"中國國民黨","",false],[2,"陳杭輝",192,"中國國民黨","男",true]]'||g.gender_sources?.[1])throw Error('1994连江县东引议员性别证据对账失败');
  return {...archive,districts:archive.districts.map(x=>x===g?{...x,candidates:x.candidates.map(v=>v[0]===1?v.map((cell,i)=>i===4?'女':cell):v),gender_sources:{...x.gender_sources,1:genderProof}}:x)};
 }
 function applyHualien1994CouncilEvidence(archive){
  const ds=archive.districts.filter(d=>d.county==='花蓮縣'&&d.number===5&&d.electorate==='plains');
  const d=ds[0],c=d?.candidates.find(c=>c[0]===2);
  if(ds.length!==1||!c||c[1]!=='曾玉霞'||c[2]!==1618||c[4]!=='女'||c[5]!==true||d.candidates.length!==6||d.seats!==2||d.valid_votes!==6128||d.candidates.reduce((n,c)=>n+c[2],0)!==6128||d.candidates.filter(c=>c[5]).length!==2||d.incumbent_sources?.[2]?.value===false)throw Error('1994花莲县议员身份原件对账失败');
  const incumbent={"value":true,"source_url":"https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/06%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1/094%E5%B9%B4/25%E8%8A%B1%E8%93%AE%E7%B8%A3/%E8%8A%B1%E8%93%AE%E7%B8%A3%E7%AC%AC1-10%E9%81%B8%E8%88%89%E5%8D%80%E8%AD%B0%E5%93%A1.pdf#page=4","source_locator":"2005年花莲县第5选区选举公报第1号曾玉霞，履历明确第11、12、13、14届议员。","secondary_source":"https://www.hlcc.gov.tw/upfile/20091015092355-f174.pdf#page=1","additional_source":"https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-13-01/024c-13-01-0023.jpg","source_report":"sources/history-expansion/research/1994-hualien-council-name-resolution/evidence.json","method":"documented_consecutive_term_biography","confidence":"official_council_and_election_bulletin_term_crosscheck","limitation":"相邻连续任期与同届议员简介互证，非投票日逐日任免名册；本轮公报和问政报告文字可读、截图失败，同届原图沿用研究交接。","election_date":"1994-01-29","original_name":"曾玉霞","ballot_number":2,"votes":1618};
  const nameSource={"source_report":"sources/history-expansion/research/1994-hualien-council-name-resolution/evidence.json","source_url":"https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-13-01/024c-13-01-0023.jpg","corroboration_url":"https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-13-01/024c-13-01-0039.jpg","variant":"曾玉蘭","variant_source":"https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-13-01/024c-13-01-0033.jpg","disposition":"retain_existing_name_pending_original_election_return"};
  return {...archive,districts:archive.districts.map(x=>x===d?{...x,incumbent_sources:{...x.incumbent_sources,2:x.incumbent_sources?.[2]??incumbent},name_sources:{...x.name_sources,2:x.name_sources?.[2]??nameSource}}:x)};
 }
 const keelung1994NonincumbentProof={"records":[{"page":979,"id":"012c-12-08-031200-0266","meeting":"第8次定期大會","range":["1993-10-18","1993-11-11"],"url":"https://kmc.digital.th.gov.tw/application.php?act=getimg&file=012c-12-08/012c-12-08-1013.jpg","bytes":293423,"sha256":"9935699ea983806cfd8a8a88637e972c3e5eb72989972cdfaed6ac16d57a5a82"},{"page":980,"id":"012c-12-08-031200-0266","meeting":"第8次定期大會","range":["1993-10-18","1993-11-11"],"url":"https://kmc.digital.th.gov.tw/application.php?act=getimg&file=012c-12-08/012c-12-08-1014.jpg","bytes":316583,"sha256":"103143c56047ec6f466a1a308401f57cc99f729dab5f092717bf7a5fd9658e10"},{"page":1290,"id":"012c-12-08-031200-0545","meeting":"第19次臨時大會","range":["1994-02-16","1994-02-21"],"url":"https://kmc.digital.th.gov.tw/application.php?act=getimg&file=012c-12-08/012c-12-08-1354.jpg","bytes":249475,"sha256":"40498862e5399f5ad5cba050c9e282a22e95a2a180bfc3600ff3fc1ab58a67d3"}],"biography":{"url":"https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/06%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1/098%E5%B9%B4/08%E5%9F%BA%E9%86%86%E5%B8%82/%E5%9F%BA%E9%86%86%E5%B8%82%E7%AC%AC1%E9%81%B8%E8%88%89%E5%8D%80%E8%AD%B0%E5%93%A1.pdf","bytes":597563,"sha256":"1a570094cfa7c73eecec95cf2427bc73e096cb674663b7e4fe71675f3e19e7d6","page":1,"year":2009,"district":1,"scope":"中正區","kind":"基隆市選舉委員會編印正式選舉公報，候選人自填履歷"},"roster":[{"index":1,"name":"許財利","hit":[[2,3,4156,true]]},{"index":2,"name":"杜却","hit":[[6,7,3532,true]]},{"index":3,"name":"謝建政","hit":[[1,2,2872,true]]},{"index":4,"name":"郭民通","hit":[[1,1,2909,true]]},{"index":5,"name":"張通榮","hit":[[1,5,3073,true]]},{"index":6,"name":"侯永利","hit":[[1,6,1043,true]]},{"index":7,"name":"王翔鐘","hit":[[2,4,3115,true]]},{"index":8,"name":"蘇仁和","hit":[[2,5,2916,true]]},{"index":9,"name":"余永杰","hit":[]},{"index":10,"name":"許義隆","hit":[[3,5,2126,true]]},{"index":11,"name":"林金水","hit":[[3,3,2668,true]]},{"index":12,"name":"何聖隆","hit":[[4,13,3291,true]]},{"index":13,"name":"李信志","hit":[[4,7,1937,true]]},{"index":14,"name":"曾水源","hit":[[4,11,2436,true]]},{"index":15,"name":"王東暉","hit":[[4,8,2625,true]]},{"index":16,"name":"黃簡玉霞","hit":[]},{"index":17,"name":"林文龍","hit":[]},{"index":18,"name":"陳德生","hit":[[5,7,3664,true]]},{"index":19,"name":"馬重五","hit":[[5,1,3736,true]]},{"index":20,"name":"陳爾來","hit":[[5,8,3982,true]]},{"index":21,"name":"陳志成","hit":[[6,2,3335,true]]},{"index":22,"name":"鄭林清良","hit":[[6,6,3193,true]]},{"index":23,"name":"李堃南","hit":[[6,8,4984,true]]},{"index":24,"name":"楊勇傳","hit":[]},{"index":25,"name":"任訓哲","hit":[]},{"index":26,"name":"李勝村","hit":[]},{"index":27,"name":"馬賢生","hit":[[8,2,820,true]]}],"decisions":[{"name":"詹春陽","number":12,"votes":3126,"party":"民主進步黨","gender":"男","elected":true,"value":false,"prior":null,"biographyBallot":4,"terms":[13,15,16],"sourceExcerpt":"第十三、十五、十六屆基隆市議員","task":"ddeaa581dd7fe214b040d44f"},{"name":"謝守男","number":7,"votes":3544,"party":"中國國民黨","gender":"男","elected":true,"value":false,"prior":null,"biographyBallot":5,"terms":[8,13,14],"sourceExcerpt":"第八、十三、十四屆市議員","task":"3aca6d8528fd0648b748bd06"}]};
 function applyKeelung1994NonincumbentEvidence(archive){
  const p=keelung1994NonincumbentProof,fail=()=>{throw Error('1994基隆市议员任期身份原件对账失败')},ds=archive.districts.filter(d=>d.county==='基隆市'),all=ds.flatMap(d=>d.candidates.map(c=>({d,c}))),d=ds.find(d=>d.number===1&&d.electorate==='regional'),next={...d.incumbent_sources};
  if(ds.length!==8||all.length!==71||d.scope!=='中正區'||p.roster.length!==27||new Set(p.roster.map(r=>r.name)).size!==27||p.records.map(r=>r.page).join(',')!=='979,980,1290'||p.records.some(r=>!/^[a-f0-9]{64}$/.test(r.sha256)||!r.url.startsWith('https://kmc.digital.th.gov.tw/application.php?act=getimg&file=012c-12-08/'))||p.records[1].range[1]>='1994-01-29'||p.records[2].range[0]<='1994-01-29'||p.records[2].range[1]>='1994-03-01'||p.biography.year!==2009||p.biography.district!==1||p.biography.scope!=='中正區'||!/^[a-f0-9]{64}$/.test(p.biography.sha256))fail();
  for(const r of p.roster){const matched=all.filter(({c})=>c[1]===r.name).map(({d,c})=>[d.number,c[0],c[2],d.incumbent_sources?.[c[0]]?.value??null]);if(JSON.stringify(matched)!==JSON.stringify(r.hit))fail();}
  for(const x of p.decisions){const c=d.candidates.find(c=>c[0]===x.number),v=d.incumbent_sources?.[x.number]?.value??null;if(!c||JSON.stringify(c)!==JSON.stringify([x.number,x.name,x.votes,x.party,x.gender,x.elected])||v!==x.prior||x.value!==false||all.filter(({c})=>c[1]===x.name).length!==1||p.roster.some(r=>r.name===x.name)||!x.terms.includes(13)||x.terms.includes(12)||x.sourceExcerpt.length<5)fail();next[x.number]={value:false,source_url:p.biography.url,source_sha256:p.biography.sha256,secondary_source:p.records[2].url,secondary_source_sha256:p.records[2].sha256,source_locator:'2009年基隆市第1选区公报p1第'+x.biographyBallot+'号履历明印'+x.sourceExcerpt+'；1993/10至11月及1994/2月同一第12届完整具名出席原表印979、980、1290页均未列',method:'official_biography_and_two_complete_same_term_attendance_rosters',confidence:'crosschecked_official_biography_and_roster',election_date:'1994-01-29',original_name:x.name,ballot_number:x.number,votes:x.votes,source_report:'sources/history-expansion/research/1994-keelung-council-prior-term-absence-biographies/evidence.json'};}
  return {...archive,districts:archive.districts.map(x=>x===d?{...x,incumbent_sources:next}:x)};
 }
 function applyKeelung1994TermRoll(archive){
  const rows=[[1,3,"許添祿",215,"無黨籍","",false],[1,4,"張木川",266,"無黨籍","",false],[1,8,"游東龍",1106,"中國國民黨","",false],[1,9,"周明賢",260,"無黨籍","男",false],[1,10,"劉基勳",1323,"中國國民黨","",false],[1,11,"陳德南",2808,"中國國民黨","",false],[2,1,"張阿月",5848,"中國國民黨","女",true],[2,2,"柯金標",1096,"中國國民黨","男",false],[2,6,"蔡世鈴",2021,"中國國民黨","男",false],[2,7,"張金華",2713,"中國國民黨","男",false],[2,8,"蔡逸君",2019,"新黨","",false],[3,2,"蔡燦銘",1330,"中國國民黨","",false],[3,4,"鄭怡信",2556,"中國國民黨","男",false],[3,6,"劉文德",961,"民主進步黨","",false],[4,2,"吳寬曉",115,"無黨籍","男",false],[4,4,"何雲標",78,"無黨籍","",false],[4,5,"余則彬",941,"民主進步黨","",false],[4,6,"李碧霞",1132,"無黨籍","女",false],[4,9,"林文祺",2634,"中國國民黨","男",true],[4,10,"吳寶玉",1678,"民主進步黨","女",false],[4,12,"闕美玉",2140,"中國國民黨","女",false],[5,2,"李樹森",321,"無黨籍","",false],[5,5,"林家輝",3985,"中國國民黨","男",true],[5,6,"許傳財",861,"中國國民黨","",false],[6,1,"陳建雄",1715,"民主進步黨","男",false],[6,3,"張建華",1917,"中國國民黨","男",true],[6,5,"林渭川",1016,"民主進步黨","男",false],[6,9,"李賜福",719,"無黨籍","男",false],[7,1,"張漢土",2618,"中國國民黨","男",true],[7,2,"陳茂松",851,"中國國民黨","男",false],[7,3,"何忠輝",2347,"中國國民黨","男",false],[7,4,"陳隆鑌",77,"中國國民黨","",false],[7,5,"陳東財",1870,"民主進步黨","男",false],[7,7,"邱保忠",1188,"新黨","",false],[7,8,"江隆昇",355,"中國國民黨","",false],[7,9,"賴翠霞",322,"民主進步黨","",false],[7,10,"劉俊祺",2249,"無黨籍","",false],[7,11,"羅金城",891,"中國國民黨","",false],[7,12,"黃元良",1226,"中國國民黨","男",false],[8,1,"陳光輝",812,"無黨籍","",false]];
  const winners=["謝建政","郭民通","張通榮","侯永利","陳亦文","許財利","王翔鐘","蘇仁和","余永杰","許義隆","林金水","何聖隆","李信志","曾水源","王東暉","黃簡玉霞","林文龍","陳德生","馬重五","陳爾來","杜却","陳志成","鄭林清良","李堃南","楊勇傳","任訓哲","李勝村","馬賢生"], prior=keelung1994NonincumbentProof, totals=[22545,23884,12491,26427,20011,22097,19268,1632];
  const ds=archive.districts.filter(d=>d.county==='基隆市'),all=ds.flatMap(d=>d.candidates);
  const fail=()=>{throw Error('1994基隆市议员跨期名册不一致')};
  if(ds.length!==8||new Set(ds.map(d=>d.number)).size!==8||all.length!==71||all.filter(c=>c[5]).length!==28||
     rows.length!==40||new Set(rows.map(r=>r[2])).size!==40||new Set(winners).size!==28||
     prior.roster.some(r=>!winners.includes(r.name))||!winners.includes('陳亦文'))fail();
  const chen=ds.find(d=>d.number===5);
  if(chen?.incumbent_sources?.[7]?.value!==true||JSON.stringify(chen.candidates.find(c=>c[0]===7))!==JSON.stringify([7,'陳德生',3664,'民主進步黨','男',true]))fail();
  let matched=0;
  const districts=archive.districts.map(d=>{
   if(d.county!=='基隆市')return d;
   if(d.electorate!==(d.number===8?'plains':'regional')||d.valid_votes!==totals[d.number-1]||d.candidates.reduce((n,c)=>n+c[2],0)!==d.valid_votes)fail();
   const next={...d.incumbent_sources};
   for(const [district,...tuple] of rows){
    if(district!==d.number)continue;
    const [number,name,votes]=tuple;
    if(next[number]!=null||JSON.stringify(d.candidates.find(c=>c[0]===number))!==JSON.stringify(tuple)||
       all.filter(c=>c[1]===name).length!==1||winners.some(n=>!(name==='陳德南'&&n==='陳德生'&&district===1&&number===11)&&!(name==='林文祺'&&n==='林文龍'&&district===4&&number===9)&&n.length===name.length&&[...n].filter((v,i)=>v!==name[i]).length<=1))fail();
    matched++;
    next[number]={value:false,election_date:'1994-01-29',original_name:name,ballot_number:number,votes,
     source_url:"https://kmc.digital.th.gov.tw/application.php?act=getimg&file=012c-12-08/012c-12-08-1240.jpg",source_sha256:"ddfcb40c375efcd4d305f5437f2c0c8af91c644314261c1fd0b06383f8e0be0c",secondary_source:prior.records[2].url,secondary_source_sha256:prior.records[2].sha256,
     source_report:"sources/history-expansion/research/1994-keelung-council-three-rolls/evidence.json",source_locator:'基隆市议会第十二届议事录印1190、979–980、1290页及市志1990年1月20日当选名册',method:'complete_term_roll_and_bracketing_minutes',interpretation:"第十二届当选28人覆盖1993年9月、10–11月与1994年2月三份出席表全部27个姓名栏，另含陳亦文。核对全名及近名后，判定投票日非现任。"+({"陳德南":"第1区11号与同场第5区7号陳德生（3664票，已核为现任）为不同候选人。","林文祺":"2005年选举公报第3选区4号经历列第十二、十三届狮球里里长及第十三届市议员，另与第十二届林文龍区分。"}[name]||''),confidence:'inferred_from_official_election_records'};
   }
   return {...d,incumbent_sources:next};
  });
  if(matched!==40)fail();
  return {...archive,districts};
 }
 function apply1994TermExclusions(archive,config){
  const {county,count,seats,votes,total,size,returning,expected,names,targets,evidence}=config;
  const prior=new Set(names),ds=archive.districts.filter(d=>d.county===county),all=ds.flatMap(d=>d.candidates);
  const fail=()=>{throw Error('1994'+county+'议员完整名册对账失败')};
  if(ds.length!==count||new Set(ds.map(d=>d.number)).size!==count||all.length!==total||
     new Set(all.map(v=>v[1])).size!==total||all.filter(v=>v[5]).length!==seats||
     all.reduce((n,v)=>n+v[2],0)!==votes||prior.size!==size||
     all.filter(v=>prior.has(v[1])).length!==returning||targets.length!==expected)fail();
  const changes=new Map();
  let changed=0;
  for(const d of ds){
   if(d.candidates.reduce((n,v)=>n+v[2],0)!==d.valid_votes||d.candidates.filter(v=>v[5]).length!==d.seats)fail();
   const next={...d.incumbent_sources};
   for(const [district,kind,...tuple] of targets){
    if(d.number!==district||d.electorate!==kind)continue;
    const [number,name,votes]=tuple,hit=d.candidates.filter(v=>v[0]===number);
    if(hit.length!==1||JSON.stringify(hit[0])!==JSON.stringify(tuple)||Object.hasOwn(next,number)||
       names.some(n=>n.length===name.length&&[...n].filter((ch,i)=>ch!==name[i]).length<2))fail();
    next[number]={...evidence,value:false,election_date:'1994-01-29',original_name:name,ballot_number:number,votes,
     confidence:'inferred_from_official_election_records'};
    changed++;
   }
   if(Object.keys(next).length!==Object.keys(d.incumbent_sources||{}).length)changes.set(d,{...d,incumbent_sources:next});
  }
  if(changed!==expected)fail();
  return {...archive,districts:archive.districts.map(d=>changes.get(d)??d)};
 }
 function apply1994TaitungTerm(archive){
  const county='臺東縣',ds=archive.districts.filter(d=>d.county===county);
  const prior=new Map([["尤憲榮",1],["李榮福",1],["劉櫂漳",1],["陳芳雄",1],["謝明珠",1],["張戍金",1],["邱寶蘭",1],["毛可龍",1],["涂成財",1],["張卓然",2],["饒達奇",2],["李忠憲",3],["邱一郎",3],["李仁生",4],["葉寶山",4],["張水亦",4],["徐慶元",5],["郭玉明",6],["林昌榮",6],["王福源",7],["林三妹",7],["陽金元",8],["蘇冠銘",9],["陳建明",9],["高秋德",9],["胡武仁",10],["宋坤龍",11],["章進枝",12],["林正行",13],["廖班佳",14]]),evidence={"source_url":"https://tm.ncl.edu.tw/article?u=017_037_0000408362","source_sha256":"c7fafc87f67d2132f726914e371f1b6f236262ce25cf8e760f356ffb1fc2c4ed","secondary_source":"https://tm.ncl.edu.tw/article?u=017_037_0000408400","secondary_source_sha256":"9f4237d9473826b9951cd5cdebdb48f11a31cc67e45ecbe8e178140d1342e33f","source_report":"sources/history-expansion/research/1994-taitung-term-chronicle/evidence.json","method":"prior_elected_roll_and_term_chronicle","confidence":"inferred_from_official_election_records","election_date":"1994-01-29","limitation":"仅作名册推定，未获投票日任免簿。纪事不等于人事异动全册，未检出补选不能单独判否。发现任内异动、更名或更强证据须重审。"};
  const decisions=[
   [1,"regional",1,"鄭進權",1380,"中國國民黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [1,"regional",2,"張英松",2210,"無黨籍","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [1,"regional",3,"謝明珠",2338,"中國國民黨","女",false,true,null,"前届第1区同名当选，任期纪事未见其另任或离职证据，推定现任。2005年台东县第十六届议员选举公报第1区5号謝明珠经历栏，自述四届，未列届次，不能独立证明第十二届，仅辅助核对。"],
   [1,"regional",4,"陳芳雄",2412,"中國國民黨","男",true,true,null,"前届第1区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [1,"regional",5,"涂成財",2658,"中國國民黨","男",true,true,null,"前届第1区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [1,"regional",6,"邱弘照",1374,"民主進步黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [1,"regional",7,"鄭安定",2701,"中國國民黨","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。2005年台东县第十六届议员选举公报第1区6号鄭安定经历栏，自述第十三、十四、十五届县议员及台东市民代表，仅辅助核对。"],
   [1,"regional",8,"施向青",3370,"中國國民黨","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。2005年台东县第十六届议员选举公报第1区7号施向青经历栏，自述第十三、十四届县议员及台东市民代表，仅辅助核对。"],
   [1,"regional",9,"邱寶蘭",2115,"中國國民黨","女",false,true,null,"前届第1区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [1,"regional",10,"陳進丁",1939,"中國國民黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [1,"regional",11,"吳新榮",484,"民主進步黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [1,"regional",12,"王輝賢",2934,"無黨籍","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [1,"regional",13,"尤憲榮",3030,"中國國民黨","男",true,true,null,"前届第1区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [1,"regional",14,"林世明",2857,"無黨籍","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [1,"regional",17,"王百禕",585,"新黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [1,"regional",18,"陳明發",2079,"無黨籍","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [1,"regional",19,"楊樹勳",2057,"無黨籍","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [2,"regional",1,"邱慶華",2082,"中國國民黨","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [2,"regional",2,"吳進福",1510,"無黨籍","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [2,"regional",3,"馬賡蘭",1238,"中國國民黨","女",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [2,"regional",4,"張清忠",2556,"中國國民黨","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [2,"regional",5,"楊進源",280,"無黨籍","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [3,"regional",2,"楊瑞華",1608,"民主進步黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [4,"regional",4,"張水亦",2455,"中國國民黨","男",false,true,null,"前届第4区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [4,"regional",6,"張茂益",2506,"中國國民黨","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。2005年台东县第十六届议员选举公报第4区1号張茂益经历栏，自述第十三、十五届县议员，关山镇第十二、十三、十四届代表、主席，仅辅助核对。"],
   [5,"regional",1,"李錦慧",4232,"中國國民黨","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。2005年台东县第十六届议员选举公报第5区1号李錦慧经历栏，自述太麻里乡民代表及第十三、十四、十五届县议员，仅辅助核对。"],
   [5,"regional",2,"黃茂祥",2351,"民主進步黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [6,"plains",1,"胡玉月",257,"中國國民黨","女",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [6,"plains",2,"羅福慶",998,"中國國民黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [6,"plains",3,"江登輝",948,"中國國民黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [6,"plains",4,"郭玉明",1141,"中國國民黨","男",true,true,null,"前届第6区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [6,"plains",5,"郭吟蘭",599,"中國國民黨","女",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [6,"plains",6,"陳安稔",1073,"無黨籍","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [6,"plains",7,"高清峰",36,"中國國民黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [6,"plains",8,"洪玫璉",697,"中國國民黨","女",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。2005年台东县第十六届议员选举公报第6区2号洪玫璉经历栏，自述台东市民代表第四至七届及第十五届县议员，仅辅助核对。"],
   [7,"plains",1,"王福源",1598,"中國國民黨","男",true,true,null,"前届第7区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [7,"plains",2,"林三妹",1006,"中國國民黨","女",false,true,null,"前届第7区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [7,"plains",3,"謝進福",1474,"中國國民黨","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [8,"plains",1,"陽金元",450,"中國國民黨","男",false,true,null,"前届第8区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [8,"plains",2,"高源治",531,"中國國民黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [8,"plains",4,"楊天送",164,"中國國民黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [8,"plains",5,"林錦章",512,"中國國民黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [9,"plains",1,"嚴春雄",1274,"無黨籍","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [9,"plains",2,"陳建明",1201,"中國國民黨","男",false,true,null,"前届第9区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [9,"plains",4,"林秀妹",697,"中國國民黨","女",false,false,"林三妹","前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。近名林三妹本届另列第7区2号，独立参选。"],
   [9,"plains",5,"高秋德",1111,"中國國民黨","男",false,true,null,"前届第9区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [9,"plains",6,"楊繡穗",1372,"中國國民黨","女",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [9,"plains",7,"吳天福",1695,"中國國民黨","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [10,"mountain",1,"余金故",193,"無黨籍","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [10,"mountain",2,"胡武仁",1064,"中國國民黨","男",true,true,null,"前届第10区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [11,"mountain",1,"宋坤龍",1249,"中國國民黨","男",true,true,null,"前届第11区同名当选，任期纪事未见其另任或离职证据，推定现任。"],
   [12,"mountain",1,"陳建台",690,"無黨籍","男",true,false,"陳建明","前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。近名陳建明本届另列第9区2号，独立参选。"],
   [12,"mountain",2,"張秋明",530,"中國國民黨","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [12,"mountain",3,"胡昭青",214,"無黨籍","女",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [13,"mountain",1,"董進輝",1644,"中國國民黨","男",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [14,"mountain",1,"郭健平",683,"無黨籍","男",false,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"],
   [14,"mountain",2,"周雅雯",533,"中國國民黨","女",true,false,null,"前届全县30名当选人中无同名，结合就职及任内异动纪事核对后推定非现任。"]
  ];
  const fail=()=>{throw Error('1994台东县议员任职名册核验失败')};
  const all=ds.flatMap(d=>d.candidates),byName=new Map(all.map(v=>[v[1],v]));
  if(ds.length!==14||new Set(ds.map(d=>d.number)).size!==14||prior.size!==30||
     all.length!==69||byName.size!==69||all.filter(v=>v[5]).length!==30||
     all.reduce((sum,v)=>sum+v[2],0)!==107019||
     ds.some(d=>d.valid_votes!==d.candidates.reduce((sum,v)=>sum+v[2],0)||d.seats!==d.candidates.filter(v=>v[5]).length))fail();
  const updated=new Map();
  for(const [district,kind,number,name,votes,party,gender,elected,value,peer,reason] of decisions){
   const d=ds.find(d=>d.number===district&&d.electorate===kind);
   const v=byName.get(name);
   if(!d||!d.candidates.includes(v)||JSON.stringify(v)!==JSON.stringify([number,name,votes,party,gender,elected])||
      prior.has(name)!==value||(value&&prior.get(name)!==district))fail();
   const near=[...prior.keys()].filter(n=>n.length===name.length&&[...n].filter((ch,i)=>ch!==name[i]).length===1);
   if(near.length!==(peer?1:0)||(peer&&(near[0]!==peer||!byName.has(peer)||!decisions.some(r=>r[3]===peer&&r[8]===true))))fail();
   if(!updated.has(d))updated.set(d,{...d,incumbent_sources:{...d.incumbent_sources}});
   const sources=updated.get(d).incumbent_sources;
   if(Object.hasOwn(sources,number))fail();
   sources[number]={...evidence,original_name:name,ballot_number:number,votes,value,
    source_locator:'《臺東縣史》1990年1月20日当选名单、3月就职纪事及任内异动复核。'+reason};
  }
  return {...archive,districts:archive.districts.map(d=>updated.get(d)??d)};
 }
 function apply1994NearNameDecisions(archive){
  const evidence={"桃園縣":{"source_url":"https://tycc.digital.th.gov.tw/application.php?act=getimg&file=013z-12-01/013z-12-01-0068.jpg","source_sha256":"94dcdf410eff639ad8ee58a0d00f9bf948e29f87b5161ccd219163b216ad4920","secondary_source":"https://tycc.digital.th.gov.tw/application.php?act=getimg&file=013z-12-08/013z-12-08-1213.jpg","secondary_source_sha256":"39841ffc211cf31fbfa290fe66ef815492eb222635d0e5e59e7afb68857d9e98","source_report":"sources/history-expansion/research/1994-council-name-reconciliation/evidence.json","method":"cross_term_ballot_identity_review","confidence":"inferred_from_official_election_records","election_date":"1994-01-29"},"臺中縣":{"source_url":"https://www.tccc.gov.tw/wb_history02.asp?cno=152&zno=160","source_sha256":"d349ef44339cf197d7a4afcd05e0f7a1aacba4b067355e4a39fed2e6a305bca2","secondary_source":"https://www.tccc.gov.tw/wb_history02.asp?cno=153&zno=160","secondary_source_sha256":"6d9241d303cca38671436a157b56ad000b0cee4f02916e9807ed8371165ab2ac","source_report":"sources/history-expansion/research/1994-council-name-reconciliation/evidence.json","method":"cross_term_ballot_identity_review","confidence":"inferred_from_official_election_records","election_date":"1994-01-29"},"臺中市":{"source_url":"https://www.tccc.gov.tw/wb_history02.asp?cno=152&zno=161","source_sha256":"d7573c1e22f0c53c69b91103a7d3a1ac993912c518c4336a979c4bb90fcd1230","secondary_source":"https://www.tccc.gov.tw/wb_history02.asp?cno=153&zno=161","secondary_source_sha256":"b6d7a9ad3e3089d194e515da1926f4be97a2327f9803056ef13db8d87ef02d9b","source_report":"sources/history-expansion/research/1994-council-name-reconciliation/evidence.json","method":"cross_term_ballot_identity_review","confidence":"inferred_from_official_election_records","election_date":"1994-01-29"},"基隆市":{"source_url":"https://kmc.digital.th.gov.tw/application.php?act=getimg&file=012c-12-08/012c-12-08-1354.jpg","source_sha256":"40498862e5399f5ad5cba050c9e282a22e95a2a180bfc3600ff3fc1ab58a67d3","secondary_source":"https://kmc.digital.th.gov.tw/application.php?act=getimg&file=012c-13-01/012c-13-01-0972.jpg","secondary_source_sha256":"b47c4b31e4f6f81d8de97359f88a10fbd03a57da1d597c02a5067d7ae0a88a08","source_report":"sources/history-expansion/research/1994-council-name-reconciliation/evidence.json","method":"cross_term_ballot_identity_review","confidence":"inferred_from_official_election_records","election_date":"1994-01-29"}};
  const rules=[
   ["桃園縣",[1,"regional",23,"林山峰",7036,"無黨籍","男",true],[2,"regional",7,"林正峰",7383,"中國國民黨","男",true],"前届名册无同名，唯一近名议员林正峰另列本届第2区7号，得7383票。两笔独立，推定非现任。"],
   ["桃園縣",[3,"regional",13,"邱顯寶",2913,"無黨籍","男",false],[3,"regional",4,"邱顯國",4793,"中國國民黨","男",true],"前届名册无同名，唯一近名议员邱顯國另列本届第3区4号，得4793票。两笔独立，推定非现任。"],
   ["桃園縣",[6,"regional",11,"吳振槖",995,"民主進步黨","男",false],[1,"regional",25,"吳振寰",8093,"中國國民黨","男",true],"前届名册无同名，唯一近名议员吳振寰另列本届第1区25号，得8093票。两笔独立，推定非现任。"],
   ["桃園縣",[9,"regional",2,"黃仁杞",10230,"中國國民黨","男",true],[6,"regional",16,"黃仁杼",6014,"無黨籍","男",true],"前届名册无同名，唯一近名议员黃仁杼另列本届第6区16号，得6014票。两笔独立，推定非现任。"],
   ["桃園縣",[12,"mountain",3,"林誠榮",1809,"中國國民黨","男",true],[6,"regional",15,"林啟榮",5316,"新黨","男",false],"前届名册无同名，唯一近名议员林啟榮另列本届第6区15号，得5316票。两笔独立，推定非现任。"],
   ["臺中縣",[7,"regional",11,"陳文洲",3480,"無黨籍","男",false],[8,"plains",2,"陳文書",429,"中國國民黨","男",true],"前届名册无同名，唯一近名议员陳文書另列本届第8区2号，得429票。两笔独立，推定非现任。"],
   ["臺中市",[3,"regional",13,"張惠鵬",4227,"中國國民黨","男",false],[1,"regional",4,"張雪惠",3103,"中國國民黨","女",true],"前届43人无同名或仅差一字者，另核对女议员張雪惠另列本届第1区4号，得3103票。两笔独立，推定非现任。"],
   ["基隆市",[7,"regional",13,"楊永傳",2741,"中國國民黨","男",true],null,"第十二届当选人、任末第十九次临时会出席表印1290页和第十三届出席表印940页均作楊勇傳。基隆28席另27人逐名吻合，信义区3席唯一异文，认定现任。保留原转录，仅订正显示。"]
  ];
  const districts=archive.districts.slice();
  function locate(county,[district,electorate,...candidate]){
   const i=districts.findIndex(d=>d.county===county&&d.number===district&&d.electorate===electorate);
   const candidates=districts.filter(d=>d.county===county).flatMap(d=>d.candidates);
   if(i<0||candidates.filter(v=>v[1]===candidate[1]).length!==1||
      JSON.stringify(districts[i].candidates.find(v=>v[0]===candidate[0]))!==JSON.stringify(candidate))
    throw Error('1994近名核验：候选人或票数变化');
   return i;
  }
  for(const [county,target,other,reason] of rules){
   const i=locate(county,target),d=districts[i],[,,number,name,votes]=target;
   const prev=d.incumbent_sources?.[number],withdrawn=name==='黃仁杞';
   if(withdrawn?!(prev?.value===null&&prev.method==='identity_conflict_withdrawn'&&prev.original_name===name):Object.hasOwn(d.incumbent_sources||{},number))
    throw Error('1994近名核验：任职来源变化');
   const incumbent={...evidence[county],original_name:name,ballot_number:number,votes,source_locator:reason,value:other===null};
   if(withdrawn)incumbent.previous_review=prev;
   const next={...d,incumbent_sources:{...d.incumbent_sources,[number]:incumbent}};
   if(other){
    const peer=districts[locate(county,other)];
    if(peer.incumbent_sources?.[other[2]]?.value!==true)throw Error('1994近名核验：比对人身份变化');
   }else{
    const successors=new Set(["許財利","郭民通","江鑒育","張通榮","陳志成","李堃南","陳爾來","杜却","張芳麗","張漢土","鄭林清良","馬重五","莊榮欽","張阿月","林金水","楊勇傳","蘇仁和","陳德生","王東暉","詹春陽","何聖隆","王翔鐘","馬賢生","林家輝","張建華","林文祺","謝守男","黃景泰"]);
    const all=districts.filter(x=>x.county===county).flatMap(x=>x.candidates);
    const winners=all.filter(v=>v[5]).map(v=>v[1]);
    if(d.scope!=='信義區'||d.seats!==3||Object.hasOwn(d.name_sources||{},number)||all.some(v=>v[1]==='楊勇傳')||
       new Set(winners).size!==28||winners.length!==28||successors.size!==28||!successors.has('楊勇傳')||
       winners.filter(n=>!successors.has(n)).join(',')!=='楊永傳')throw Error('1994近名核验：基隆当选名册有变');
    incumbent.roster_name='楊勇傳';
    next.name_sources={...d.name_sources,[number]:{source_report:incumbent.source_report,source_locator:reason,
     source_url:incumbent.secondary_source,source_sha256:incumbent.secondary_source_sha256,original_name:name,display_name:'楊勇傳'}};
   }
   districts[i]=next;
  }
  return {...archive,districts};
 }
 function applyTainanCounty1994Roll(archive){
  const names=["周清文","吳木桐","楊清田","鄭鴻權","楊來勇","謝錦川","康嘉成","陳永昌","劉桂妙","鐘和邦","梁揚善","黃來鑑","洪德明","梁水上","謝清受","李登財","沈明賢","王國雄","李育全","黃耀湖","鄭仁義","林水吉","陳沛然","連清泰","王榮志","周五六","黃振隆","施清標","鐘明憲","廖昭猛","何麗華","岩順天","鄭碧琴","程雅雲","侯澄財","葉阿坤","陳謝麗珍","黃張阿利","陳寶珍","黃炎禎","何慶忠","楊金月","何謝秀好","林進旺","蔡登瀛","陳進財","方榮岳","林慶鎮","郭瑞南"],successors=new Set(["連清泰","周五六","陳慶泰","劉桂妙","何麗華","蔡登瀛","吳金松","龔吉本","張世賢","鄭鴻權","吳逢麟","賴美惠","陳沛然","楊麗玉","沈進忠","姜金堂","岩順天","黃其福","方隆盛","陳寶珍","黃振隆","余榮和","黃張阿利","謝銀行","楊清田","吳耀進","徐茂喬","林文定","楊登山","王文東","李全富","林丁燦","吳武勝","劉平和","洪德昆","陳特清","陳進財","吳吉雄","黃清沛","郭添寶","洪雪珠","林慶鎮","汪永福","鄭仁義","謝錦川","王敏星","施重男","陳富強","郭瑞南","陳秋萍"]);
  const result=apply1994TermExclusions(archive,{
   county:'臺南縣',count:10,seats:50,votes:556192,total:97,size:49,returning:26,expected:62,names,
   evidence:{"source_url":"https://tncc.digital.th.gov.tw/application.php?act=getimg&file=009c-12-01/009c-12-01-0933.jpg","source_sha256":"c78a74b2be0d55035e9cb2df635f2d4addda995bdb8d036d0078fb5b22741adf","secondary_source":"https://tncc.digital.th.gov.tw/application.php?act=getimg&file=009c-12-08/009c-12-08-1014.jpg","secondary_source_sha256":"c7ef0d28e09f3454b2083dd490b1e2fc9499b25492d4cdc720bdd97635185761","source_report":"sources/history-expansion/research/1994-tainan-county-full-roll/evidence.json","method":"full_term_roster_and_late_attendance","confidence":"inferred_from_official_election_records","source_locator":"原台南县议会第十二届第891页49席名册及任末第956–959页出缺席表，排除近名后推定非现任"},
   targets:[
    [1,"regional",1,"潘輝全",5182,"民主進步黨","男",false],
    [1,"regional",2,"沈春輝",4341,"民主進步黨","男",false],
    [1,"regional",3,"陳建興",2693,"民主進步黨","男",false],
    [1,"regional",5,"吳金松",5826,"無黨籍","男",true],
    [1,"regional",8,"徐國書",660,"中國國民黨","男",false],
    [1,"regional",11,"陳素玉",171,"無黨籍","女",false],
    [1,"regional",12,"王献彰",4539,"民主進步黨","男",false],
    [1,"regional",13,"陳慶泰",8422,"無黨籍","男",true],
    [2,"regional",2,"王錦鐘",698,"無黨籍","男",false],
    [2,"regional",4,"洪榮川",6473,"民主進步黨","男",false],
    [2,"regional",7,"吳逢麟",6994,"無黨籍","男",true],
    [2,"regional",8,"謝曄壽",317,"無黨籍","男",false],
    [2,"regional",9,"龔吉本",10772,"無黨籍","男",true],
    [3,"regional",2,"陳金興",4681,"民主進步黨","男",false],
    [3,"regional",3,"林金生",2709,"民主進步黨","男",false],
    [3,"regional",6,"方美州",152,"無黨籍","男",false],
    [3,"regional",8,"胡貴鳳",4964,"無黨籍","女",false],
    [3,"regional",9,"姜金堂",7595,"無黨籍","男",true],
    [3,"regional",10,"黃其福",6120,"中國國民黨","男",true],
    [3,"regional",11,"陳錄星",5567,"中國國民黨","男",false],
    [3,"regional",12,"沈進忠",7674,"無黨籍","男",true],
    [4,"regional",2,"黃金生",7037,"中國國民黨","男",false],
    [4,"regional",4,"謝永宗",6569,"中國國民黨","男",false],
    [4,"regional",5,"陳清勇",3035,"民主進步黨","男",false],
    [4,"regional",6,"方隆盛",9019,"民主進步黨","男",true],
    [4,"regional",8,"陳慧玲",3315,"無黨籍","女",false],
    [4,"regional",9,"余榮和",7884,"無黨籍","男",true],
    [5,"regional",2,"徐佳泰",7287,"中國國民黨","男",false],
    [5,"regional",3,"吳耀進",7783,"無黨籍","男",true],
    [5,"regional",4,"謝銀行",9997,"中國國民黨","男",true],
    [5,"regional",5,"陳金華",5325,"民主進步黨","男",false],
    [6,"regional",1,"楊登山",6728,"無黨籍","男",true],
    [6,"regional",2,"林文定",6782,"民主進步黨","男",true],
    [6,"regional",4,"徐茂喬",9748,"中國國民黨","男",true],
    [6,"regional",5,"楊世名",5411,"無黨籍","男",false],
    [7,"regional",1,"蔡清章",151,"工黨","男",false],
    [7,"regional",2,"李全富",7313,"中國國民黨","男",true],
    [7,"regional",3,"侯水盛",4814,"民主進步黨","男",false],
    [7,"regional",6,"王文東",12037,"中國國民黨","男",true],
    [7,"regional",7,"林丁燦",5185,"無黨籍","男",true],
    [8,"regional",1,"陳金城",6000,"中國國民黨","男",false],
    [8,"regional",2,"吳武勝",9129,"無黨籍","男",true],
    [9,"regional",1,"黃太平",3989,"民主進步黨","男",false],
    [9,"regional",2,"黃國照",2302,"民主進步黨","男",false],
    [9,"regional",3,"黃清沛",5083,"中國國民黨","男",true],
    [9,"regional",4,"劉平和",9952,"無黨籍","男",true],
    [9,"regional",6,"郭添寶",4941,"民主進步黨","男",true],
    [9,"regional",7,"張主明",4380,"無黨籍","男",false],
    [9,"regional",8,"李來基",2122,"無黨籍","男",false],
    [9,"regional",9,"洪雪珠",4709,"中國國民黨","女",true],
    [9,"regional",12,"林献隆",2299,"無黨籍","男",false],
    [9,"regional",13,"朱克陸",2263,"新黨","男",false],
    [9,"regional",15,"林岡欽",3936,"無黨籍","男",false],
    [9,"regional",18,"吳吉雄",5158,"中國國民黨","男",true],
    [9,"regional",19,"林任猛",3205,"民主進步黨","男",false],
    [10,"regional",6,"陳來助",2833,"民主進步黨","男",false],
    [10,"regional",7,"汪永福",8675,"無黨籍","男",true],
    [10,"regional",9,"楊明星",5217,"民主進步黨","男",false],
    [10,"regional",11,"李秀金",2162,"無黨籍","女",false],
    [10,"regional",12,"曹越英",1487,"中國國民黨","女",false],
    [10,"regional",13,"陳富強",6876,"中國國民黨","男",true],
    [10,"regional",15,"林正雄",2391,"無黨籍","男",false]
   ]
  });
  const ds=result.districts.filter(d=>d.county==='臺南縣'),d=ds.find(d=>d.number===1&&d.electorate==='regional');
  const all=ds.flatMap(x=>x.candidates),winners=all.filter(v=>v[5]).map(v=>v[1]);
  if(!d||d.seats!==6||d.scope!=='新營市、鹽水鎮、柳營鄉'||names[44]!=='蔡登瀛'||
     JSON.stringify(d.candidates.find(v=>v[0]===7))!==JSON.stringify([7,'蔡登贏',5968,'中國國民黨','男',true])||
     Object.hasOwn(d.incumbent_sources,7)||Object.hasOwn(d.name_sources||{},7)||
     successors.size!==50||!successors.has('蔡登瀛')||all.some(v=>v[1]==='蔡登瀛')||
     winners.filter(n=>!successors.has(n)).join(',')!=='蔡登贏'||
     ds.some(x=>x.candidates.some(v=>names.includes(v[1])&&x.incumbent_sources?.[v[0]]?.value!==true)))
    throw Error('1994原台南县第一选区姓名异文对账失败');
  const incumbent={"source_url":"https://tncc.digital.th.gov.tw/application.php?act=getimg&file=009c-12-08/009c-12-08-1017.jpg","source_sha256":"1e74f6b473cf16495d09648d845a60037ebf3256288f4f201579787174b50243","secondary_source":"https://tncc.digital.th.gov.tw/application.php?act=getimg&file=009c-13-01/009c-13-01-0020.jpg","secondary_source_sha256":"7897856dc9088c2899c16f757daae4623b00f820040b032f588d82814eb46ee1","source_report":"sources/history-expansion/research/1994-tainan-county-full-roll/evidence.json","source_locator":"第十二届第45席蔡登瀛，1994年1月12日、17日出席；第十三届议员简介扫描20左栏同名，六席唯一异文，与1998年同选区现任记录相符。","method":"dated_attendance_and_successor_profile","confidence":"inferred_from_official_election_records","election_date":"1994-01-29","original_name":"蔡登贏","roster_name":"蔡登瀛","ballot_number":7,"votes":5968,"value":true};
  const identity={source_url:incumbent.secondary_source,source_sha256:incumbent.secondary_source_sha256,
   source_report:incumbent.source_report,original_name:'蔡登贏',display_name:'蔡登瀛',source_locator:incumbent.source_locator};
  const corrected={...d,incumbent_sources:{...d.incumbent_sources,7:incumbent},name_sources:{...d.name_sources,7:identity}};
  return {...result,districts:result.districts.map(x=>x===d?corrected:x)};
 }
 function applyYunlin1994FullRoll(archive){
  return apply1994TermExclusions(archive,{
   county:'雲林縣',count:6,seats:43,votes:382150,total:77,size:43,returning:33,expected:39,
   names:["張榮味","陳國益","林錫華","林澄華","林振財","劉奇訓","劉淑卿","侯惠仙","張春連","王清貴","李壽全","丁金水","王麗萍","楊國寬","許水車","吳博忠","鍾任湶","陳憲中","蘇洪雪","林中西","陳清秀","王老榮","林文鴻","李日貴","曾誌文","林再添","謝俊煌","鍾淑娟","陳國松","黃良行","許清鎌","洪森陵","呂寶猜","蔡玉霜","丁深河","陳秀月","許石井","林慧如","林明義","黃淑媛","曾永裕","李俊昌","許振明"],
   evidence:{"source_url":"https://ylcc.digital.th.gov.tw/application.php?act=getimg&file=019z-12-01/019z-12-01-0012.jpg","source_sha256":"e22923d6dd2a5176358f83563db0954e63451fbf7c3757dc0085eb4c9b8107d5","secondary_source":"https://ylcc.digital.th.gov.tw/application.php?act=getimg&file=019z-12-08/019z-12-08-0047.jpg","secondary_source_sha256":"d6e164c320dfe863b15721e6bd2b429538fba9190b9e9f7e6887b5c37d0456e6","method":"full_term_roster_and_late_seating_chart","source_report":"sources/history-expansion/research/1994-yunlin-complete-term-replay/evidence.json","source_locator":"云林县第十二届第一次临时会第6页43人名册、第八次定期会第31页座位表，整届交叉比对，排除近名后推定非现任"},
   targets:[
    [1,"regional",2,"江春生",6005,"中國國民黨","男",true],
    [1,"regional",3,"鄭朝正",2950,"民主進步黨","男",false],
    [1,"regional",4,"林健雄",5954,"中國國民黨","男",true],
    [1,"regional",9,"張三龍",5140,"無黨籍","男",false],
    [1,"regional",10,"陳慶興",5849,"無黨籍","男",true],
    [1,"regional",12,"吳啓成",6127,"無黨籍","男",true],
    [2,"regional",2,"陳文山",1486,"無黨籍","男",false],
    [2,"regional",3,"林秀霞",5628,"中國國民黨","",false],
    [2,"regional",7,"林順正",1697,"民主進步黨","男",false],
    [2,"regional",8,"王秋杭",583,"中國國民黨","",false],
    [2,"regional",9,"張金坤",6843,"無黨籍","男",true],
    [2,"regional",11,"廖文皓",6235,"中國國民黨","男",true],
    [2,"regional",12,"黃清水",899,"民主進步黨","",false],
    [2,"regional",13,"張義雄",3435,"無黨籍","",false],
    [3,"regional",3,"陳振輝",6694,"無黨籍","男",true],
    [3,"regional",5,"楊高權",4313,"中國國民黨","",false],
    [3,"regional",7,"蔡桓生",394,"工黨","男",false],
    [3,"regional",8,"陳克盛",82,"中國國民黨","男",false],
    [3,"regional",9,"曾文武",72,"無黨籍","",false],
    [3,"regional",11,"周榮源",6604,"中國國民黨","男",true],
    [3,"regional",12,"吳明選",4387,"中國國民黨","男",false],
    [3,"regional",13,"黃水印",2385,"民主進步黨","",false],
    [3,"regional",14,"張覆龍",4375,"中國國民黨","",false],
    [3,"regional",15,"唐惠琴",1317,"無黨籍","",false],
    [4,"regional",2,"吳順豐",3950,"民主進步黨","男",false],
    [4,"regional",8,"陳明峰",406,"無黨籍","",false],
    [4,"regional",9,"邱鴻泳",2031,"民主進步黨","",false],
    [4,"regional",10,"蔡德福",7311,"無黨籍","男",true],
    [5,"regional",3,"許留賓",2790,"無黨籍","男",false],
    [5,"regional",8,"許有朋",348,"無黨籍","",false],
    [5,"regional",9,"林樹山",4781,"民主進步黨","男",false],
    [5,"regional",10,"張素蘭",5535,"中國國民黨","女",false],
    [5,"regional",11,"林萬象",233,"無黨籍","",false],
    [5,"regional",12,"蘇金志",8203,"中國國民黨","男",true],
    [6,"regional",1,"林錦山",679,"無黨籍","",false],
    [6,"regional",3,"洪崑龍",7327,"中國國民黨","男",true],
    [6,"regional",6,"李芳英",4760,"中國國民黨","",false],
    [6,"regional",7,"吳義道",7309,"無黨籍","男",true],
    [6,"regional",10,"徐忠徹",6449,"無黨籍","男",true]
   ]
  });
 }
 function applyHualien1994FullRoll(archive){
  return apply1994TermExclusions(archive,{
   county:'花蓮縣',count:10,seats:33,votes:148031,total:84,size:33,returning:23,expected:55,
   names:["魏東河","楊清風","楊文值","俞傳旺","蔡文景","蔣順榮","盧博基","林仁德","陳秀芬","郭順雄","徐松海","李傳芳","莊茂榮","吳勝復","邵金鳳","傅素嬌","張懷文","徐光榮","林信成","閻廷相","邱創瑞","涂丁財","高淑惠","林德華","曾玉霞","周廣輝","高金萬","張政治","周福生","林文賢","潘文山","溫木水","金弘謙"],
   evidence:{"source_url":"https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-12-09/024c-12-09-1072.jpg","source_sha256":"c0ad27bd65d5d4210a77659130e2de9ea02a6b810beb0e8639e5d429a20d7fb3","secondary_source":"https://hlcc.digital.th.gov.tw/application.php?act=getimg&file=024c-12-09/024c-12-09-1062.jpg","secondary_source_sha256":"fc7bd75cdb408a5e369b6f10ad4e3b41aff3cb8008e343ca6b402a627991834b","method":"full_term_roster_and_bracketing_registers","source_report":"sources/history-expansion/research/1994-hualien-council-complete-roll/evidence.json","source_locator":"花莲县议会第十二届第十九、二十次临时大会第975–976、979、1103–1104页，选前后33人完整名册逐名比对，推定非现任"},
   targets:[
    [1,"regional",1,"黃照平",2764,"中國國民黨","男",true],
    [1,"regional",4,"葉蔚洲",308,"無黨籍","男",false],
    [1,"regional",6,"蘇美珠",1095,"中國國民黨","女",false],
    [1,"regional",7,"栗國軫",1487,"中國國民黨","男",false],
    [1,"regional",9,"許家琛",224,"無黨籍","男",false],
    [1,"regional",10,"羅明峯",728,"新黨","男",false],
    [1,"regional",12,"曾劍琪",1512,"中國國民黨","男",false],
    [1,"regional",15,"林若如",1278,"中國國民黨","女",false],
    [1,"regional",16,"鍾逸文",1492,"無黨籍","男",false],
    [1,"regional",17,"黃耀輝",1153,"民主進步黨","男",false],
    [1,"regional",19,"熊尚武",252,"無黨籍","男",false],
    [1,"regional",20,"廖芳卿",850,"民主進步黨","女",false],
    [1,"regional",21,"林鳳旋",3239,"中國國民黨","女",true],
    [1,"regional",22,"林玉祝",59,"無黨籍","女",false],
    [1,"regional",23,"黃聰明",1509,"中國國民黨","男",false],
    [1,"regional",24,"陳俊華",2724,"中國國民黨","男",true],
    [2,"regional",1,"林滄淯",636,"民主進步黨","男",false],
    [2,"regional",2,"徐健福",866,"中國國民黨","男",false],
    [2,"regional",4,"游照春",1529,"中國國民黨","男",false],
    [2,"regional",5,"林榮亮",1970,"中國國民黨","男",true],
    [2,"regional",6,"詹益助",1857,"中國國民黨","男",false],
    [3,"regional",2,"張進龍",450,"無黨籍","男",false],
    [3,"regional",3,"饒瑞銅",3983,"無黨籍","男",true],
    [3,"regional",4,"彭武松",1256,"無黨籍","男",false],
    [3,"regional",6,"劉桂佑",2179,"無黨籍","男",false],
    [3,"regional",7,"陳朝松",2720,"中國國民黨","男",false],
    [3,"regional",9,"張德騫",3929,"無黨籍","男",true],
    [3,"regional",11,"呂春成",1123,"無黨籍","男",false],
    [3,"regional",12,"何永裕",2219,"中國國民黨","男",false],
    [4,"regional",1,"王燕美",2119,"民主進步黨","女",false],
    [4,"regional",4,"鄧國祥",3743,"無黨籍","男",true],
    [4,"regional",5,"徐玉珠",2442,"中國國民黨","女",false],
    [4,"regional",6,"葉王通",88,"中國國民黨","男",false],
    [5,"plains",1,"林永昌",570,"中國國民黨","男",false],
    [5,"plains",3,"謝寶玉",480,"無黨籍","女",false],
    [5,"plains",4,"周金正",1189,"中國國民黨","男",false],
    [5,"plains",6,"林清照",936,"中國國民黨","男",false],
    [6,"plains",2,"吳美亭",377,"中國國民黨","女",false],
    [6,"plains",6,"王德三",809,"無黨籍","男",false],
    [6,"plains",8,"洪天盛",419,"中國國民黨","男",false],
    [6,"plains",9,"陳忠祥",1080,"中國國民黨","男",false],
    [7,"plains",1,"陳文良",703,"中國國民黨","男",false],
    [7,"plains",2,"陳慶福",1104,"中國國民黨","男",true],
    [7,"plains",3,"葉志生",1284,"中國國民黨","男",true],
    [8,"mountain",1,"游炳龍",1596,"中國國民黨","男",true],
    [8,"mountain",2,"劉信義",531,"中國國民黨","男",false],
    [8,"mountain",3,"李勝利",753,"中國國民黨","男",false],
    [8,"mountain",4,"田敏榮",550,"中國國民黨","男",false],
    [8,"mountain",5,"陳孝誠",1367,"中國國民黨","男",false],
    [8,"mountain",6,"田貴實",1035,"中國國民黨","男",false],
    [9,"mountain",2,"林榮輝",1372,"中國國民黨","男",true],
    [10,"mountain",1,"宋登順",831,"中國國民黨","男",false],
    [10,"mountain",2,"陳子榮",596,"中國國民黨","男",false],
    [10,"mountain",3,"柯真珠",893,"無黨籍","女",true],
    [10,"mountain",4,"高小成",321,"無黨籍","男",false]
   ]
  });
 }
 function applyTainanCity1994FullRoll(archive){
  return apply1994TermExclusions(archive,{
   county:'臺南市',count:6,seats:41,votes:319048,total:82,size:40,returning:22,expected:39,
   names:["王建益","林南生","蘇欣榮","馬樹楷","吳振福","楊明珠","王淑美","楊其清","黃鎗","蔡宗成","陳文隆","陳崇南","陳復輝","蘇徐瓊枝","楊信雄","郭榮豐","吳名芳","王國清","蔡武義","吳朝安","郭華宗","黃玉雲","蔣明東","郭得福","施台生","高正明","徐守志","莊清森","王進福","唐瑞明","薛瑞源","陳佳照","江秋香","黃有利","蔡森南","郭朝武","邱文明","周明德","蘇囿戩","李天佑"],
   evidence:{"source_url":"https://digital.th.gov.tw/app.php?act=getimg&file=008c-12-01/008c-12-01-0230.jpg","source_sha256":"726c8490eb698428bf7d765409953713dc441b6a2159cb164ec9b2c390cff29e","secondary_source":"https://tncc.digital.th.gov.tw/application.php?act=getimg&file=008c-12-08/008c-12-08-0502.jpg","secondary_source_sha256":"59e009396802695c1267e74edb61d1373d6f3dbc96920f14176902f613a494ef","method":"full_term_roster_and_two_late_seating_charts","source_report":"sources/history-expansion/research/1994-tainan-city-term-replay/evidence.json","source_locator":"原台南市议会第十二届名录第180–199页40人，届末第874、476页两份座次均为同36人。完整名录及座次均未列名，排除近名后推定非现任"},
   targets:[
    [1,"regional",5,"陳坤料",337,"","",false],
    [1,"regional",6,"紀乃禎",338,"","",false],
    [1,"regional",8,"吳明山",4890,"","男",true],
    [1,"regional",9,"林月香",3412,"","女",false],
    [1,"regional",11,"鄭面章",793,"","",false],
    [1,"regional",12,"高明山",803,"","",false],
    [1,"regional",18,"杜政良",5188,"","男",true],
    [1,"regional",19,"陳惠美",112,"","",false],
    [2,"regional",10,"曾俊仁",1213,"無黨籍","男",false],
    [2,"regional",11,"莊金山",411,"","",false],
    [2,"regional",12,"陳海水",5349,"","男",true],
    [2,"regional",13,"李雲溥",6088,"","男",true],
    [3,"regional",1,"郭武雄",3077,"","",false],
    [3,"regional",3,"蔡三福",2088,"","男",false],
    [3,"regional",4,"陳順治",518,"","",false],
    [3,"regional",5,"楊碧華",3352,"","女",false],
    [3,"regional",10,"吳美杏",6657,"","女",true],
    [3,"regional",11,"謝益輝",2752,"","",false],
    [3,"regional",12,"林永祥",2229,"","",false],
    [3,"regional",13,"莊正棟",90,"","男",false],
    [4,"regional",4,"趙廣生",5792,"中國國民黨","男",true],
    [4,"regional",7,"楊松飛",1482,"民主進步黨","男",false],
    [4,"regional",9,"吳福順",2577,"民主進步黨","男",false],
    [4,"regional",10,"胡漢書",129,"無黨籍","男",false],
    [4,"regional",12,"黃丁川",4572,"","男",true],
    [4,"regional",13,"翁榮一",4622,"中國國民黨","男",true],
    [4,"regional",14,"鄭偉銘",433,"","",false],
    [4,"regional",15,"徐富美",4618,"","女",true],
    [4,"regional",16,"陳寶湶",909,"","",false],
    [4,"regional",17,"吳峰昌",291,"","",false],
    [5,"regional",3,"方金海",8001,"","男",true],
    [5,"regional",4,"謝艷德",7808,"","男",true],
    [5,"regional",5,"王受祿",1248,"","",false],
    [5,"regional",6,"吳碧秋",4345,"","",false],
    [5,"regional",7,"高盈富",4710,"","男",false],
    [5,"regional",12,"吳清遊",7642,"","男",true],
    [6,"regional",1,"張聯鄉",1495,"","",false],
    [6,"regional",4,"陳坤鐵",1706,"","男",false],
    [6,"regional",6,"歐炳長",1411,"","男",false]
   ]
  });
 }
 function applyYunlin1994TermReview(archive){
  const next=applyYunlin1994FullRoll(archive);
  const d=next.districts.find(d=>d.county==='雲林縣'&&d.electorate==='regional'&&d.number===2);
  const old=d.incumbent_sources[4],ballot=d.candidates.find(c=>c[0]===4);
  if(JSON.stringify(ballot)!==JSON.stringify([4,'鍾俊興',6418,'中國國民黨','男',true])||
     old?.value!==true||old.original_name!=='鍾俊興'||old.votes!==6418||
     old.method!=='official_bulletin_previous_term_variant_name'||!old.source_locator.includes('第12、14、15')||
     old.source_url!=="https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/06%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1/094%E5%B9%B4/17%E9%9B%B2%E6%9E%97%E7%B8%A3/%E9%9B%B2%E6%9E%97%E7%B8%A3%E7%AC%AC2%E9%81%B8%E5%8D%80%E8%AD%B0%E5%93%A1.pdf")throw Error('1994云林第二区钟俊兴公报校对失败');
  const correction={value:false,original_name:'鍾俊興',roster_name:'鐘俊興',election_date:'1994-01-29',
   ballot_number:4,votes:6418,source_url:old.source_url,source_report:'sources/history-expansion/research/1994-yunlin-complete-term-replay/evidence.json',
   source_locator:'2005年云林议员第二选区选举公报第1页5号经历第2条为第十三、十四、十五届。第十二届期初43人名册及届末座位表均无鍾俊興或鐘俊興，原第十二届转录有误。',
   secondary_source:'https://ylcc.digital.th.gov.tw/application.php?act=getimg&file=019z-12-01/019z-12-01-0012.jpg',secondary_source_sha256:'e22923d6dd2a5176358f83563db0954e63451fbf7c3757dc0085eb4c9b8107d5',
   method:'corrected_bulletin_and_complete_term_roll',confidence:'inferred_from_official_election_records'};
  return {...next,districts:next.districts.map(x=>x===d?{...x,incumbent_sources:{...x.incumbent_sources,4:correction}}:x)};
 }
 function apply1994TaoyuanPingtungTerms(archive){
  const decisions=[["opening",1,"regional",1,"王黃秀雲",1357,"中國國民黨","女",false],["opening",1,"regional",2,"許睿致",2038,"民主進步黨","男",false],["opening",1,"regional",4,"郭健章",5118,"無黨籍","男",false],["opening",1,"regional",5,"邱創勳",1261,"無黨籍","男",false],["opening",1,"regional",6,"余惠南",1096,"無黨籍","男",false],["opening",1,"regional",7,"林瑞明",1817,"民主進步黨","男",false],["opening",1,"regional",8,"段建台",236,"中國國民黨","男",false],["opening",1,"regional",10,"王榮宏",242,"無黨籍","男",false],["opening",1,"regional",11,"卓德樹",7272,"無黨籍","男",true],["opening",1,"regional",13,"楊添丁",5271,"民主進步黨","男",false],["opening",1,"regional",14,"鍾德財",2211,"無黨籍","男",false],["opening",1,"regional",20,"許振澐",7181,"中國國民黨","男",true],["opening",1,"regional",21,"江新田",727,"無黨籍","男",false],["opening",1,"regional",22,"蕭豐湧",5829,"中國國民黨","男",true],["opening",1,"regional",24,"郭雲輝",2644,"中國國民黨","男",false],["opening",1,"regional",26,"熊有成",2451,"無黨籍","男",false],["opening",2,"regional",1,"黃長材",3261,"中國國民黨","男",false],["opening",2,"regional",3,"簡煌賓",449,"無黨籍","男",false],["opening",2,"regional",5,"龍應達",4127,"中國國民黨","男",false],["opening",2,"regional",6,"呂傳輝",1142,"無黨籍","男",false],["opening",2,"regional",8,"李春融",5259,"中國國民黨","男",true],["opening",2,"regional",9,"牛廉",3077,"新黨","男",false],["opening",2,"regional",10,"曾能芳",5321,"中國國民黨","男",true],["opening",3,"regional",1,"黃光月",4766,"中國國民黨","男",false],["opening",3,"regional",2,"鄭銀福",3148,"中國國民黨","男",false],["opening",3,"regional",3,"唐鴻鑑",628,"中國國民黨","男",false],["opening",3,"regional",6,"陳銘綑",1376,"中國國民黨","男",false],["opening",3,"regional",8,"呂芳義",7015,"中國國民黨","男",true],["opening",3,"regional",9,"張啟雄",1702,"民主進步黨","男",false],["opening",3,"regional",10,"蔡達謀",881,"中國國民黨","男",false],["opening",3,"regional",12,"朱英濠",2599,"新黨","男",false],["opening",3,"regional",14,"王國棟",2314,"中國國民黨","男",false],["opening",4,"regional",1,"陳邱素月",6522,"無黨籍","女",false],["opening",4,"regional",2,"林清松",8214,"中國國民黨","男",true],["opening",4,"regional",5,"許文來",6730,"中國國民黨","男",false],["opening",4,"regional",7,"林晉祿",7499,"民主進步黨","男",true],["opening",5,"regional",2,"呂芳鎮",7364,"中國國民黨","男",true],["opening",5,"regional",4,"周吉村",5583,"民主進步黨","男",false],["opening",6,"regional",1,"陳秀嬌",6631,"中國國民黨","女",true],["opening",6,"regional",2,"洪奕巔",6424,"中國國民黨","男",true],["opening",6,"regional",3,"鄧文昌",7213,"中國國民黨","男",true],["opening",6,"regional",4,"呂誠誼",6584,"民主進步黨","男",true],["opening",6,"regional",5,"劉邦根",3630,"無黨籍","男",false],["opening",6,"regional",7,"莊永晰",888,"無黨籍","男",false],["opening",6,"regional",8,"陳智慧",306,"無黨籍","女",false],["opening",6,"regional",9,"林玉賢",5386,"中國國民黨","男",false],["opening",6,"regional",12,"黎萬煥",4869,"無黨籍","男",false],["opening",6,"regional",17,"李振國",1659,"新黨","男",false],["opening",6,"regional",18,"徐建實",1549,"中國國民黨","男",false],["opening",6,"regional",19,"許學士",4874,"民主進步黨","男",false],["opening",6,"regional",20,"童永康",2293,"中國國民黨","男",false],["opening",6,"regional",22,"鍾珮珍",3265,"無黨籍","女",false],["opening",6,"regional",23,"高志宏",5329,"中國國民黨","男",false],["opening",6,"regional",24,"蔣中千",3443,"中國國民黨","男",false],["opening",6,"regional",25,"陳秋隆",4940,"中國國民黨","男",false],["opening",7,"regional",1,"沈文生",6275,"中國國民黨","男",true],["opening",7,"regional",3,"莊順興",6961,"中國國民黨","男",true],["opening",7,"regional",4,"葉步來",9010,"中國國民黨","男",true],["opening",7,"regional",5,"黎煥春",360,"無黨籍","男",false],["opening",7,"regional",6,"黃美麗",2632,"新黨","女",false],["opening",7,"regional",7,"周北海",448,"無黨籍","男",false],["opening",7,"regional",8,"林長松",5736,"無黨籍","男",true],["opening",7,"regional",10,"陳美玲",4781,"無黨籍","女",false],["opening",7,"regional",13,"江永豐",4238,"中國國民黨","男",false],["opening",7,"regional",14,"黃雲機",3125,"民主進步黨","男",false],["opening",7,"regional",15,"盧朝財",758,"民主進步黨","男",false],["opening",8,"regional",1,"傅燈箕",5285,"民主進步黨","男",true],["opening",8,"regional",2,"段李瑞淵",3447,"中國國民黨","女",false],["opening",8,"regional",3,"盧立強",1749,"無黨籍","男",false],["opening",8,"regional",4,"姜水浪",4564,"無黨籍","男",false],["opening",8,"regional",5,"劉家聲",2513,"民主進步黨","男",false],["opening",8,"regional",6,"張火鑪",3522,"中國國民黨","男",false],["opening",8,"regional",7,"彭基原",7138,"中國國民黨","男",true],["opening",8,"regional",8,"張馨文",5013,"中國國民黨","女",false],["opening",8,"regional",10,"林羅春",5822,"中國國民黨","男",true],["opening",9,"regional",1,"葉發海",9200,"中國國民黨","男",true],["opening",9,"regional",4,"徐文濱",5545,"民主進步黨","男",false],["opening",10,"regional",1,"黃世奇",7378,"無黨籍","男",false],["opening",10,"regional",2,"洪坤地",8780,"中國國民黨","男",true],["opening",10,"regional",4,"彭勝銘",10802,"中國國民黨","男",true],["opening",10,"regional",5,"張永輝",10098,"中國國民黨","男",true],["opening",10,"regional",6,"梁新武",5849,"民主進步黨","男",false],["opening",11,"plains",1,"林明德",582,"中國國民黨","男",true],["opening",11,"plains",2,"林勇義",443,"中國國民黨","男",false],["opening",11,"plains",3,"吳金一",526,"中國國民黨","男",false],["opening",11,"plains",5,"林致百",571,"無黨籍","男",false],["opening",11,"plains",6,"吳光雄",276,"無黨籍","男",false],["opening",12,"mountain",2,"高春生",1297,"中國國民黨","男",false],["opening",12,"mountain",4,"黃文吉",119,"中國國民黨","男",false],["dong",6,"regional",3,"董啟智",4152,"中國國民黨","男",true],["hsu",9,"mountain",2,"許阿桃",1832,"中國國民黨","女",true]];
  const prior=["何政雄","傅鑫福","劉正順","劉興村","劉金川","吳俊標","吳建德","吳振寰","吳達民","吳餘東","呂健治","呂松齡","呂榮華","呂邱葉","廖金海","張兆路","張克安","張蘭萩","張運炳","徐新源","徐逢麒","曾榮鑑","朱樟興","李秋蓉","林?模","林傳國","林光華","林啟榮","林忠正","林正峰","楊建安","王惟任","王木喜","羅煥鑪","藍勝民","許林翠粉","謝彩清","謝彰文","邱垂境","邱德順","邱顯國","郭春成","鄧善松","鄭金玲","陳寶長","陳榮貴","陳江順","陳炎坤","陳盛勳","陳長明","陳長銓","黃仁杼","黃婉如","黃教文","黃智銘","黃金德"];
  const evidence={"opening":{"url":"https://tycc.digital.th.gov.tw/application.php?act=getimg&file=013z-12-01/013z-12-01-0068.jpg","locator":"桃園縣議會第十二屆第一次大會印64页，1990-05-05预备会议，出席56名，非列席人员","sha256":"94dcdf410eff639ad8ee58a0d00f9bf948e29f87b5161ccd219163b216ad4920","access":"已读原件"},"last":{"url":"https://tycc.digital.th.gov.tw/application.php?act=getimg&file=013z-12-08/013z-12-08-1213.jpg","locator":"同届1993-12-17印1203页，出席栏，距投票43天","sha256":"39841ffc211cf31fbfa290fe66ef815492eb222635d0e5e59e7afb68857d9e98","access":"已读原件"},"dong":{"url":"https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/06%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1/094%E5%B9%B4/23%E5%B1%8F%E6%9D%B1%E7%B8%A3/%E5%B1%8F%E6%9D%B1%E7%B8%A3%E7%AC%AC6%E9%81%B8%E8%88%89%E5%8D%80%E8%AD%B0%E5%93%A1.pdf","locator":"屏东县2005年第6区第1页4号董啟智，经历第五项列第10、11、12、13届县议员","sha256":"c925af5032e8be688bccf4d5d720e31944ee73bbd5e1d42919398e7282f6fb38","access":"已读原件"},"hsu":{"url":"https://bulletin.cec.gov.tw/01%E9%81%B8%E8%88%89%E5%85%AC%E5%A0%B1/06%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1/094%E5%B9%B4/23%E5%B1%8F%E6%9D%B1%E7%B8%A3/%E5%B1%8F%E6%9D%B1%E7%B8%A3%E7%AC%AC7%E9%81%B8%E8%88%89%E5%8D%80%E8%AD%B0%E5%93%A1.pdf","locator":"屏东县2005年合刊第2页第9区2号許阿桃，经历列第12、13、14届县议员","sha256":"62d55da338d15863f95493b0aea539d6dd37e89a2e595531cfcbca2fd7f0282b","access":"已读原件"}};
  const fail=()=>{throw Error('1994桃园屏东议员任职资料不一致')};
  const result=new Map();
  for(const [county,count,total,votes,seats] of [['桃園縣',12,137,634634,60],['屏東縣',16,116,466616,55]]){
   const ds=archive.districts.filter(d=>d.county===county),all=ds.flatMap(d=>d.candidates);
   if(ds.length!==count||new Set(ds.map(d=>d.number)).size!==count||all.length!==total||
      all.filter(c=>c[5]).length!==seats||ds.reduce((s,d)=>s+d.valid_votes,0)!==votes||
      ds.some(d=>d.candidates.reduce((s,c)=>s+c[2],0)!==d.valid_votes))fail();
   if(county==='桃園縣'&&(new Set(prior).size!==56||all.filter(c=>prior.includes(c[1])).length!==38))fail();
   for(const [key,district,electorate,...tuple] of decisions){
    const value=key!=='opening';
    if(value!==(county==='屏東縣'))continue;
    const d=ds.find(d=>d.number===district&&d.electorate===electorate),[number,name,ballots]=tuple;
    if(!d||JSON.stringify(d.candidates.find(c=>c[0]===number))!==JSON.stringify(tuple)||all.filter(c=>c[1]===name).length!==1)fail();
    if(!value&&(/^林.模$/.test(name)||prior.some(n=>n.length===name.length&&[...n].filter((v,i)=>v!==name[i]).length<=1)))fail();
    const next=result.get(d)||{...d.incumbent_sources},src=evidence[key];
    if(next[number]!=null||!src||!src.locator.includes(value?name:'56'))fail();
    next[number]={value,election_date:'1994-01-29',original_name:name,ballot_number:number,votes:ballots,
     method:value?'explicit_consecutive_terms_biography':'full_term_roll_and_late_attendance',
     source_url:src.url,source_sha256:src.sha256,source_locator:src.locator,source_report:"sources/history-expansion/research/1994-taoyuan-pingtung-term-replay/evidence.json",
     ...(value?{}:{secondary_source:evidence.last.url,secondary_source_sha256:evidence.last.sha256})};
    result.set(d,next);
   }
  }
  if(decisions.length!==91||decisions.filter(r=>r[0]==='opening').length!==89)fail();
  return {...archive,districts:archive.districts.map(d=>result.has(d)?{...d,incumbent_sources:result.get(d)}:d)};
 }
 const yunlin1994LiaoProof={"schemaVersion":1,"scope":"1994-01-29 雲林縣第四選區縣議員","rawBlob":"1851e506156246e3378605ea2524cb2736165f3e","candidate":[6,"廖朝魁",7027,"中國國民黨","男",true],"prior":null,"decision":false,"official":{"url":"https://eebulletin.cec.gov.tw/103/12%E9%9B%B2%E6%9E%97%E7%B8%A3/%E7%B8%A3%E8%AD%B0%E5%93%A1/%E7%AC%AC4%E9%81%B8%E5%8D%80.pdf","bytes":847602,"sha256":"939506aef5ac3775a93758bcecf3eddad65aad47faa3708f28359f0853a3b590","page":1,"number":1,"exactCareer":"雲林縣第13、14、15屆縣議員","subsequent":"雲林縣二崙鄉第15、16屆鄉長","access":"direct HTTP200, pdftotext -layout actual original p1"},"secondary":{"url":"https://news.tnn.tw/news.html?c=2&id=91141","observed":"省府林政則主席公開表揚時指出曾擔任三屆雲林縣議會議員、兩任鄉長","access":"public search indexed full text; direct HTTP403, no current raw hash"},"crosschecks":[{"year":1998,"path":"assets/history-local-1998.json","blob":"c48d770280f510f24869cc3ca72f2f878215abdc","candidateId":"1998-council:云林县:regional:第4选举区:6","party":"中國國民黨","votes":7205,"elected":true,"incumbent":true,"nccu":"https://vote.nccu.edu.tw/cec/vote3.asp?pass1=O9AA%408%3E%3A8A888888iii%28%28"},{"year":2002,"path":"assets/history-local-2002.json","blob":"9c25813d230886641d87b3914c833bc3b3d6869b","candidateId":"2002-council:云林县:regional:第4选举区:2","party":"中國國民黨","votes":9270,"elected":true,"incumbent":true}],"limitations":["1994 第13屆原公報未取得；此次狹義以後屆官方候選履歷明列13、14、15三屆，獨立公開表揚同一三屆總數及後續同名同區候選得票/勝負核對。","1998/2002舊鏡像出生年與2014官方出生年月有一年異文，保留且不新增、修改出生字段；跨屆對應來自同縣同選區、獨特姓名、政黨及連續任職明證。","1994其他39人仍待核，不能由會期資料未出現或選舉結果倒推。"]};
 function applyYunlin1994LiaoEvidence(archive){
  const p=yunlin1994LiaoProof,ds=archive.districts.filter(d=>d.county==='雲林縣'),all=ds.flatMap(d=>d.candidates),d=ds.find(d=>d.number===4&&d.electorate==='regional'),c=d?.candidates.find(c=>c[0]===6),v=d?.incumbent_sources?.[6]?.value??null;
  if(ds.length!==6||all.length!==77||d?.scope!=='西螺鎮、二崙鄉、崙背鄉'||JSON.stringify(c)!==JSON.stringify(p.candidate)||v!==null||all.filter(c=>c[1]==='廖朝魁').length!==1)throw Error('1994雲林縣廖朝魁原件逐人對帳失敗');
  const source={value:false,source_url:p.official.url,source_sha256:p.official.sha256,secondary_source:p.secondary.url,source_locator:'2014年雲林縣第4選舉區選舉公報第1頁第1號履歷明印「雲林縣第13、14、15屆縣議員」；獨立報導省府表揚明確三屆總數，與1998/2002同名同區正式結果交叉。',method:'official_enumerated_career_and_independent_term_count',confidence:'crosschecked_official_biography',election_date:'1994-01-29',original_name:c[1],ballot_number:c[0],votes:c[2],source_report:'sources/history-expansion/research/1994-yunlin-council-liao-chao-kuei-career/evidence.json'};
  return {...archive,districts:archive.districts.map(x=>x===d?{...x,incumbent_sources:{...x.incumbent_sources,6:source}}:x)};
 }
 const tainan1994FourBiographies=[ [3,7,'楊麗玉',8024,'無黨籍','女','068b7d69aac14249e168ff06418a7e920b65e18cdfe7740577acf34b02191912','c1870c4c6b82607b2fa056f2d475bea83582fe96620ba937cce6fc3b9b8c455a'], [9,17,'陳特清',6487,'中國國民黨','男','d27a220799a371a09f0b3d3496f876de3ac3efb5756857933a6d14263cdc0424','0f410a1b891855fd1474b44eddcb9a992448c408ef3a36109ee760b2b64fde27'], [10,2,'施重男',7205,'中國國民黨','男','fe79a31bd88571376834bddf2bfd6af5955d01ea39c8359b4801ecee819bef14','b3525e5cad35c067199c32ce3745c6d7fbeeed918557d82cecdd4c506b761447'], [10,4,'王敏星',7429,'中國國民黨','男','fe79a31bd88571376834bddf2bfd6af5955d01ea39c8359b4801ecee819bef14','b3525e5cad35c067199c32ce3745c6d7fbeeed918557d82cecdd4c506b761447'] ];
 function validateTainan1994FourBiographies(archive){
  const ds=archive.districts.filter(d=>d.county==='臺南縣'),all=ds.flatMap(d=>d.candidates),fail=()=>{throw Error('1994台南县四名议员任期身份原件对账失败')};
  if(ds.length!==10||all.length!==97)fail();
  for(const [district,ballot,name,votes,party,gender,primaryHash,secondaryHash] of tainan1994FourBiographies){
   const d=ds.find(d=>d.number===district&&d.electorate==='regional'),c=d?.candidates.find(c=>c[0]===ballot),p=d?.incumbent_sources?.[ballot];
   if(JSON.stringify(c)!==JSON.stringify([ballot,name,votes,party,gender,true])||all.filter(c=>c[1]===name).length!==1||p?.value!==false||p.original_name!==name||p.ballot_number!==ballot||p.votes!==votes||p.election_date!=='1994-01-29'||p.source_sha256!==primaryHash||p.secondary_source_sha256!==secondaryHash||!p.source_url?.startsWith('https://')||!p.secondary_source?.startsWith('https://'))fail();
  }
  return archive;
 }
 // Election day falls inside term 12. Use the entire sitting council,
 // not just elected candidates, matched across all six districts.
 function applyPenghu1994CouncilTerm(archive){
  const fail=()=>{throw Error('1994澎湖县议员任期名册与票表不符')};
  const term='黃建築 劉陳昭玲 張再扶 林敬欽 蘇崑雄 許南豐 洪榮郎 呂春茶 藍俊昇 許麗音 陳海山 陳進兩 李毓璋 黃宗妙 方榮一 許永春 歐中慨 許龍富 陳友志'.split(' ');
  const patch=[
   [ 1, "許源聰", 1035, "無黨籍", "男", false],
   [ 5, "高啟煌", 467, "無黨籍", "男", false],
   [ 7, "林興傑", 440, "民主進步黨", "男", false],
   [ 8, "呂清演", 1089, "中國國民黨", "男", false],
   [ 10, "詹廷龍", 865, "中國國民黨", "男", false],
   [ 11, "高孔交", 452, "無黨籍", "男", false],
   [ 12, "吳耀湻", 575, "無黨籍", "男", false],
   [ 18, "吳順源", 475, "民主進步黨", "男", false],
   [ 19, "李愛華", 549, "無黨籍", "女", false],
   [ 20, "李銘三", 650, "無黨籍", "男", false]
  ];
  const districts=archive.districts.filter(d=>d.county==='澎湖縣'),first=districts.find(d=>d.number===1);
  if(districts.length!==6||new Set(districts.map(d=>d.number)).size!==6||first?.scope!=='馬公市'||first.candidates.length!==21||new Set(term).size!==19)fail();
  const names=new Set(),pending=new Set();
  let elected=0,running=0,reElected=0;
  for(const d of districts){
   if(d.electorate!=='regional'||d.valid_votes!==[25472,6859,4931,4722,1973,1772][d.number-1]||
      d.candidates.reduce((s,c)=>s+c[2],0)!==d.valid_votes||new Set(d.candidates.map(c=>c[0])).size!==d.candidates.length)fail();
   for(const [number,name,,,,won] of d.candidates){
    const prior=d.incumbent_sources?.[number],inTerm=term.includes(name);
    if(names.has(name)||typeof won!=='boolean')fail();
    names.add(name);
    if(prior===undefined){if(d!==first||won||inTerm)fail();pending.add(number);}
    else if(prior.value!==inTerm)fail();
    if(won)elected++;
    if(inTerm){running++;if(won)reElected++;}
   }
  }
  if(names.size!==42||pending.size!==10||running!==14||elected!==19||reElected!==11)fail();
  const next={...first.incumbent_sources};
  for(const row of patch){
   const [number,name,votes]=row,actual=first.candidates.find(c=>c[0]===number);
   if(!pending.delete(number)||JSON.stringify(actual)!==JSON.stringify(row)||
      term.some(n=>[...name].filter((c,i)=>c!==n[i]).length<2))fail();
   next[number]={value:false,election_date:'1994-01-29',original_name:name,ballot_number:number,votes,
    source_url:'https://www.phcouncil.gov.tw/show/history.php?no=N06050012',source_sha256:'a1f7154af993f0e4a86606fd5a346ea94a66f758dd9e8bc3cf8e065afc84e35a',
    secondary_source:'https://penghu-info.jp-tyo-1.linodeobjects.com/Book/22/12/0041/0041_108.jpg',secondary_source_sha256:'ce31c6a580abbfba30d8a129ea20265d54b53aa02db1a7575df058610a9384a8',
    source_report:'sources/history-expansion/research/1994-penghu-council-term12/evidence.json',
    source_locator:'县议会第十二届任期至1994年2月28日，19席与县志表2-23及同期当选人一致。全县14人再参选、11人连任，按完整名册及逐人票表核定非现任。',
    method:'complete_term_roll_and_contemporary_returns',confidence:'crosschecked_term_roster'};
  }
  if(pending.size)fail();
  return {...archive,districts:archive.districts.map(d=>d===first?{...d,incumbent_sources:next}:d)};
 }
 function loadLegacyCouncil(fetcher){
  if(!legacyCouncilRequest)legacyCouncilRequest=(async()=>{
   const response=await fetcher(legacyCouncilUrl);
   if(!response.ok)throw Error('1994县市议员补充资料 HTTP '+response.status);
   const archive=await response.json();
   if(archive.version!==1||!archive.districts?.length)throw Error('1994县市议员补充资料不完整');
   validateTainan1994FourBiographies(archive);
   const changhuaResponse=await fetcher(legacyProfileUrl);
   if(!changhuaResponse.ok)throw Error('1994彰化县议员县级统计 HTTP '+changhuaResponse.status);
   const changhua=await changhuaResponse.json();
   const districts=archive.districts.filter(d=>d.county==='彰化縣');
   if(changhua.county!=='彰化縣'||districts.length!==8||
      districts.reduce((n,d)=>n+d.valid_votes,0)!==changhua.valid_votes||
      districts.reduce((n,d)=>n+d.candidates.length,0)!==changhua.candidate_count||
      districts.reduce((n,d)=>n+d.candidates.filter(c=>c[5]).length,0)!==changhua.elected_count||
      changhua.ballots_cast!==changhua.valid_votes+changhua.invalid_votes){
    throw Error('1994彰化县议员县级统计与选区资料不符');
   }
   const profiles=archive.verified_county_profiles||[];
   const existing=profiles.filter(p=>p.county===changhua.county);
   if(existing.length>1||existing.some(p=>['registered_voters','ballots_cast','valid_votes','invalid_votes','candidate_count','male_candidates','female_candidates','elected_count','male_elected','female_elected'].some(k=>p[k]!==changhua[k])))throw Error('1994彰化县议员县级统计来源冲突');
   archive.verified_county_profiles=existing.length?profiles:[...profiles,changhua];
   const refs=await Promise.allSettled([load(1998,fetcher),load(2002,fetcher)]);
   return enrichLegacyGender(apply1994TaitungTerm(apply1994NearNameDecisions(applyLienchiang1994CouncilGenderEvidence(applyLienchiang1994CouncilEvidence(applyHualien1994CouncilEvidence(applyHsinchu1994CouncilEvidence(applyYunlin1994LiaoEvidence(apply1994TaoyuanPingtungTerms(applyKeelung1994TermRoll(applyKeelung1994NonincumbentEvidence(applyTainanCounty1994Roll(applyTainanCity1994FullRoll(applyHualien1994FullRoll(applyYunlin1994TermReview(applyPenghu1994CouncilTerm(archive))))))))))))))),refs.map(r=>r.status==='fulfilled'?r.value:null));
  })().catch(error=>{legacyCouncilRequest=null;throw error});
  return legacyCouncilRequest;
 }
 // 1994 Yilan official return, PDF p.3: districts 7/8 include non-mountain
 // electors in Datong/Nanao respectively. Keep original archive and district
 // totals; do not treat those totals as single-town subtotals.
 const yilan1994MixedScope={
  7:{towns:['三星鄉','大同鄉'],label:'三星乡及大同乡非山地少数民族',count:4,valid:11976},
  8:{towns:['蘇澳鎮','南澳鄉'],label:'苏澳镇及南澳乡非山地少数民族',count:8,valid:24894}
 };
 const yilan1994ScopeSource='https://web.cec.gov.tw/api/file/8c0c7bea-1128-43b9-aec7-47e7f5c1bfd9.pdf#page=3';
 function addLegacyCouncil(shard,archive){
  const convert=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null)).Converter({from:'t',to:'cn'});
  const normalize=value=>convert(String(value||'')).replaceAll('臺','台');
  const electionId='1994-council-counties';
  const contests=[],candidacies=[],rows=[];
  for(const item of archive.districts){
   const county=normalize(item.county),district='第'+item.number+'选举区';
   const id=electionId+':'+county+':'+item.electorate+':'+district;
   const {seats,reserved_seats,registered_voters,ballots_cast,valid_votes,invalid_votes,electorate,source_url}=item;
   const mixed=item.county==='宜蘭縣'&&item.electorate==='regional'?yilan1994MixedScope[item.number]:null;
   if(mixed&&(item.candidates.length!==mixed.count||valid_votes!==mixed.valid||item.scope_names.length!==1||normalize(item.scope_names[0])!==normalize(mixed.towns[0])))throw Error('1994宜兰混合范围源档不符');
   const scope_names=(mixed?mixed.towns:item.scope_names).map(normalize);
   contests.push({
    contest_id:id,election_id:electionId,county_id:county,county_name:county,county_name_official:item.county,
    district_id:id,district_name:district,district_name_official:'第'+item.number+'選舉區',
    district_number:item.number,election_date:'1994-01-29',source_url,scope_names,...(item.county==='新竹市'&&item.printed_villages?{printed_villages:item.printed_villages}:{}),scope_label:item.county==='新竹市'&&item.printed_villages?normalize(item.scope_evidence.administrative_district)+'（'+item.printed_villages.length+'里）'+hsinchu1994Display[item.number-1].join('、'):mixed?mixed.label:normalize(item.scope).replaceAll('山胞','少数民族'),...(mixed?{scope_source:yilan1994ScopeSource,scope_geometry_note:'按乡镇范围示意；山地少数民族选民另属专门选区，不代表所有选民均属区域选区。'}:item.scope_source?{scope_source:item.scope_source,scope_geometry_note:item.scope_geometry_note,...(item.scope_evidence?{scope_evidence:item.scope_evidence}:{})}:{}),
    electorate,seats,reserved_seats,registered_voters,ballots_cast,valid_votes,invalid_votes,
    ...Object.fromEntries(['issued_not_cast','issued_ballots','unused_ballots','ballot_accounting_source_url','ballot_accounting_source_locator'].filter(k=>item[k]!=null).map(k=>[k,item[k]]))
   });
   for(const [ballot,originalName,votes,originalParty,gender,elected] of item.candidates){
    const number=String(ballot),display=item.name_sources?.[number]?.display_name??originalName;
    const name=display.split('乾').map(normalize).join('乾');
    const party=normalize(originalParty)||'政党资料缺失';
    const incumbentSource=item.incumbent_sources?.[number],incumbent=typeof incumbentSource?.value==='boolean'?incumbentSource.value:null;
    candidacies.push({
     candidacy_id:id+':'+number,contest_id:id,ballot_number:number,candidate_name:name,candidate_name_official:originalName,...(item.name_sources?.[number]?{name_source:item.name_sources[number]}:{}),
     party_name:party,party_name_official:originalParty,party_source:item.party_sources?.[number]||null,gender,gender_source:item.gender_sources?.[number]||null,incumbent_at_election:incumbent,incumbent_source:incumbentSource||null,votes,
     vote_share:valid_votes?100*votes/valid_votes:0,elected_official:elected
    });
    rows.push({type:'council',level:'district',county,district,electorate,number,name,party,gender,votes,elected,incumbent,town:''});
   }
  }
  const election={election_id:electionId,year:1994,office:'council',source_url:archive.source_url,source_name:'地方选务档案转录'};
  return {...shard,elections:[...shard.elections,election],contests:[...shard.contests,...contests],
   candidacies:[...shard.candidacies,...candidacies],rows:[...shard.rows,...rows]};
 }
 async function loadSupplement(fetcher){
  if(!supplementRequest){
   supplementRequest=(async()=>{
    const response=await fetcher(supplementUrl+'&provenance=20261217-chiayi-2014-quota');
    if(!response.ok)throw Error('历史议员补充资料 HTTP '+response.status);
    const supplement=await response.json();
    if(supplement.version!==1||!Array.isArray(supplement.paths)||!supplement.years)throw Error('历史议员补充资料不完整');
    return supplement;
   })().catch(error=>{supplementRequest=null;throw error});
  }
  return supplementRequest;
 }
 // 1999-01-25 local-government rules, Article 33: a regional council
 // constituency has one reserved women's seat per four allocated seats.
 // Do not infer earlier-era quotas or indigenous identity-wide allocations.
 const QUOTA_RULE_SOURCE='https://web.cec.gov.tw/api/file/e516071d-517a-4dcf-bbac-9a1e4137fd3f.pdf';
 const PRE1999_QUOTA_SOURCE='https://scups.ppo.scu.edu.tw/upload/f20220531154448sytdj1.pdf';
 function fillRegionalCouncilQuotas(shard){
  const councilIds=new Set(shard.elections.filter(e=>e.office==='council').map(e=>e.election_id));
  const pre1999=shard.year<1999;
  return {...shard,contests:shard.contests.map(c=>councilIds.has(c.election_id)&&c.electorate==='regional'&&
   c.reserved_seats==null&&Number.isInteger(c.seats)&&c.seats>0?
   {...c,reserved_seats:pre1999?Math.floor((c.seats+5)/10):Math.floor(c.seats/4),
    reserved_seats_source:pre1999?PRE1999_QUOTA_SOURCE:QUOTA_RULE_SOURCE,reserved_seats_method:'statutory'}:c)};
 }
 function applyCouncilSupplement(shard,supplement){
  const addition=supplement?.years[shard.year];
  if(!addition)return shard;
  const quotas=addition.quotas||{},shared=new Map();
  for(const group of addition.sharedQuotaGroups||[]){
   if(!Number.isInteger(group.reserved)||group.reserved<0||!Array.isArray(group.contestIds)||group.contestIds.length<2||!group.source)throw Error('历史共享妇保名额资料错误');
   const members=group.contestIds.map(id=>shard.contests.find(c=>c.contest_id===id));
   if(members.some(c=>!c||c.county_name!==group.county||c.electorate!==group.electorate)||group.reserved>members.reduce((n,c)=>n+c.seats,0))throw Error('历史共享妇保选区对应错误：'+group.id);
   for(const id of group.contestIds){if(shared.has(id))throw Error('重复共享妇保选区：'+id);shared.set(id,group)}
  }
  return {...shard,contests:shard.contests.map(contest=>{
   const group=shared.get(contest.contest_id);
   if(group)return {...contest,reserved_seats:group.reserved===0?0:null,reserved_seats_group:group,reserved_seats_source:group.source,reserved_seats_method:group.method==='statutory'?'statutory_shared_group':'official_shared_group'};
   const source=addition.quotaSources?.[contest.contest_id];
   return Object.hasOwn(quotas,contest.contest_id)?{...contest,reserved_seats:quotas[contest.contest_id],...(source?{reserved_seats_source:source,reserved_seats_method:addition.quotaMethods?.[contest.contest_id]||'statutory'}:{})}:contest;
  }),councilDistrictGeometry:Object.fromEntries(
   Object.entries(addition.districts||{}).map(([id,entry])=>[id,{...supplement.paths[entry.path],villages:entry.villages,
    boundaryNote:entry.boundaryNote,source:entry.source}]))};
 }
 function years(office,include2026=false){
  const list=groupedOffice(office)?[...Object.keys(CYCLES).map(Number),2014,2018,2022]:YEARS[office]||[2022];
  return include2026?[...list,2026]:list;
 }
 async function loadCycle(year,office,fetcher=root.fetch){
  year=cycleYear(year,office);
  const earlier=groupedOffice(office)&&CYCLES[year];
  if(!earlier)return load(year,fetcher);
  const [first,second,legacy]=await Promise.all([load(earlier,fetcher),load(year,fetcher),
   year===1994&&office==='council'?loadLegacyCouncil(fetcher):null]);
  const shards=[first,legacy?addLegacyCouncil(second,legacy):second];
  const elections=shards.flatMap(shard=>shard.elections.filter(item=>groupedOffice(item.office)));
  const electionIds=new Set(elections.map(item=>item.election_id));
  const contests=shards.flatMap(shard=>shard.contests.filter(item=>electionIds.has(item.election_id)));
  const contestIds=new Set(contests.map(item=>item.contest_id));
  return {
   schemaVersion:2,year,cycleYears:[earlier,year],elections,contests,
   partialCouncilReturns:legacy?.partial_returns||[],
   verifiedCouncilCountyProfiles:legacy?.verified_county_profiles||[],
   candidacies:shards.flatMap(shard=>shard.candidacies.filter(item=>contestIds.has(item.contest_id))),
   rows:shards.flatMap(shard=>shard.rows.filter(item=>groupedOffice(item.type))),
   townProfiles:shards.flatMap(shard=>(shard.townProfiles||[]).filter(item=>groupedOffice(item.office))),
   councilDistrictGeometry:Object.assign({},...shards.map(shard=>shard.councilDistrictGeometry))
  };
 }
 // Verified 2002 metadata only; vote totals and candidate IDs are unchanged.
 const verified2002Incumbency=[{"id":"2002-council:桃园县:regional:第7选举区:21","name":"黄仁杼","votes":5532,"office":"council","county":"桃园县","district":"第7选举区","number":21,"source":"https://www.ly.gov.tw/Pages/List.aspx?nodeid=1682","corroboration":"https://votetw.com/data/candidate/%E9%BB%83%E4%BB%81%E6%9D%BC","note":"官方履历列第12、13、15、16届议员，缺第14届；当届候选人明细明确列非现任。"},{"id":"2002-council:台中县:regional:第2选举区:3","name":"王加佳","votes":6358,"office":"council","county":"台中县","district":"第2选举区","number":3,"source":"https://news.tvbs.com.tw/politics/332172","corroboration":"https://votetw.com/data/candidate/%E7%8E%8B%E5%8A%A0%E4%BD%B3","note":"同期后续报道证实第一次参选即当选；当届为2002年。"},{"id":"2002-township:金门县:regional:金宁乡:2","name":"翁自然","votes":1081,"office":"township","county":"金门县","district":"金宁乡","number":2,"source":"https://www.kmdn.gov.tw/1117/1271/1272/108008/?cprint=pt","corroboration":"https://votetw.com/data/candidate/%E6%9D%8E%E6%96%87%E4%BF%8A","note":"2002年交接报道确认原任乡长吴怡跑连任两届，新任李文俊；候选人翁自然非现任。"},{"id":"2002-council:台南县:regional:第1选举区:6","name":"杨振基","votes":505,"office":"council","county":"台南县","district":"第1选举区","number":6,"source":"https://votetw.com/data/candidate/%E9%BB%83%E9%87%91%E9%8F%9E","corroboration":"https://whoareyou.readr.tw/election?area=%E8%87%BA%E5%8D%97%E7%B8%A3&type=%E7%B8%A3%E5%B8%82%E8%AD%B0%E5%93%A1&year=1998","original_source":"https://vote.nccu.edu.tw/cec/vote3.asp?pass1=O%3A88%3A8%3E%3A99888888iii%28%28","original_incumbency_code":"M","method":"secondary_crosscheck_prior_election","note":"2002年候选人表号次6、1937年出生、505票一致；政大现任代码M异常，votetw显示否；READr前届完整参选表无此人。按交叉资料补非现任，非投票日原件直接确认。"},{"id":"2002-council:花莲县:regional:第4选举区:8","name":"郭远华","votes":511,"office":"council","county":"花莲县","district":"第4选举区","number":8,"source":"https://votetw.com/data/candidate/%E9%99%B3%E6%A6%AE%E8%B2%A1","corroboration":"https://zh.wikipedia.org/wiki/%E8%8A%B1%E8%93%AE%E7%B8%A3%E8%AD%B0%E6%9C%83%E7%AC%AC%E5%8D%81%E5%9B%9B%E5%B1%86%E8%AD%B0%E5%93%A1%E5%88%97%E8%A1%A8","method":"secondary_crosscheck_prior_election","note":"同一资料页列2002年8号1956年出生511票且非现任，1998年同区完整候选人及当选人名单均无此人；前届名单交叉验证，非投票日原件直接确认。"}];
 function enrich2002Incumbency(shard){
  if(shard.year!==2002)return shard;
  const fixes=new Map(verified2002Incumbency.map(x=>[x.id,x]));
  const norm=v=>String(v??'').replaceAll('臺','台').replaceAll('縣','县').replaceAll('選','选').replaceAll('區','区').replaceAll('鄉','乡').replaceAll('黃','黄').replaceAll('寧','宁');
  const matches=new Map();
  const candidacies=shard.candidacies.map(c=>{
   const fix=fixes.get(c.candidacy_id);
   if(!fix)return c;
   if(norm(c.candidate_name)!==fix.name||Number(c.ballot_number)!==fix.number||c.votes!==fix.votes||c.incumbent_at_election===true)throw Error('2002年候选人现任资料核验不符：'+fix.id);
   matches.set(fix.id,fix);
   return {...c,incumbent_at_election:false,incumbent_source:{method:fix.method||'contemporaneous_or_official_roster_crosscheck',source_url:fix.source,corroboration_url:fix.corroboration,original_source:fix.original_source||null,original_incumbency_code:fix.original_incumbency_code||null,note:fix.note}};
  });
  if(matches.size!==fixes.size)throw Error('2002年候选人补充资料对应不完整');
  const rows=shard.rows.map(row=>{
   const fix=[...matches.values()].find(x=>row.type===x.office&&norm(row.county)===x.county&&norm(row.name)===x.name&&Number(row.number)===x.number&&(x.office==='township'?norm(row.town)===x.district: norm(row.district)===x.district||norm(row.district).replace('选举区','选区')===x.district.replace('选举区','选区')));
   return fix?{...row,incumbent:false}:row;
  });
  return {...shard,candidacies,rows};
 }

 // Original 1994-12-03 Kaohsiung city council certified returns, printed p.570.
 // Blank recommendation on ballot 1 means no party recommendation. Votes and winner unchanged.
 const kaohsiung1994Official=[[1,"高玉生","高玉生",481,"无党籍","無黨籍","男",true],[2,"吴明生","吳明生",286,"中国国民党","中國國民黨","男",false],[3,"潘阿木","潘阿木",304,"中国国民党","中國國民黨","男",false],[4,"张金水","張金水",262,"中国国民党","中國國民黨","男",false],[5,"吴福祥","吳福祥",252,"中国国民党","中國國民黨","男",false],[6,"张美惠","張美惠",120,"中国国民党","中國國民黨","女",false]];
 const kaohsiung1994Source="https://web.cec.gov.tw/api/file/6522ae3a-d8cb-48eb-9fc8-c82ddccf1d99.pdf#page=9";
 function reconcile1994KaohsiungIndigenous(shard){
  if(shard.year!==1994)return shard;
  const ds=shard.contests.filter(d=>d.election_id==='1994-council'&&d.county_name==='高雄市'&&d.electorate==='indigenous');
  if(ds.length!==1||ds[0].valid_votes!==1705||ds[0].seats!==1)throw Error('1994高雄市合设少数民族原表选区不符');
  const id=ds[0].contest_id,cs=shard.candidacies.filter(c=>c.contest_id===id),byId=new Map(),byName=new Map();
  if(cs.length!==kaohsiung1994Official.length)throw Error('1994高雄市合设少数民族名录不符');
  for(const [number,name,officialName,votes,party,officialParty,gender,elected] of kaohsiung1994Official){
   const matches=cs.filter(c=>Number(c.ballot_number)===number&&(c.candidate_name===name||c.candidate_name_official===officialName));
   if(matches.length!==1||matches[0].votes!==votes||matches[0].elected_official!==elected)throw Error('1994高雄市合设少数民族原表票数／当选人不符：'+name);
   const fix={party_name:party,party_name_official:officialParty,gender,party_source:{method:'official_certified_return',source_url:kaohsiung1994Source,printed_page:570},gender_source:{method:'official_certified_return',source_url:kaohsiung1994Source,printed_page:570}};
   byId.set(matches[0].candidacy_id,fix);byName.set(name+'|'+number,fix);byName.set(officialName+'|'+number,fix);
  }
  return {...shard,candidacies:shard.candidacies.map(c=>byId.has(c.candidacy_id)?{...c,...byId.get(c.candidacy_id)}:c),
   rows:shard.rows.map(r=>{
    if(r.type!=='council'||r.county!=='高雄市'||r.electorate!=='indigenous')return r;
    const fix=byName.get((r.name||r.candidate)+'|'+Number(r.number));
    return fix?{...r,party:fix.party_name,gender:fix.gender}:r;
   })};
 }
 // Kaohsiung 2006 official polling station return, page 36. Preserve original shard.
 const kaohsiung2006Source='https://web.cec.gov.tw/api/file/12577e11-58ce-4658-b67c-079f88272858.pdf#page=36';
 const kaohsiung2006Id='2006-council:高雄市:indigenous:原住民选区';
 // town, polling station, ballot 1..4, valid, invalid, cast, electorate
 const kaohsiung2006Stations=[["盐埕区",10,19,0,4,9,32,0,32,56],["鼓山区",65,50,16,20,25,111,0,111,196],["鼓山区",75,25,9,6,12,52,3,55,125],["旗津区",93,21,3,1,10,35,0,35,77],["左营区",112,88,35,4,26,153,1,154,230],["左营区",117,75,29,5,30,139,3,142,214],["左营区",155,38,4,10,23,75,2,77,151],["左营区",185,88,6,16,32,142,5,147,276],["楠梓区",207,48,17,5,32,102,2,104,226],["楠梓区",242,65,7,8,41,121,1,122,213],["楠梓区",257,103,19,8,72,202,3,205,364],["三民区",283,56,4,6,25,91,1,92,189],["三民区",339,76,15,13,42,146,0,146,281],["三民区",438,28,11,7,12,58,3,61,125],["新兴区",490,15,5,5,11,36,1,37,80],["前金区",521,6,2,1,5,14,0,14,32],["苓雅区",563,77,6,13,70,166,2,168,334],["前镇区",649,68,0,2,165,235,1,236,417],["前镇区",650,46,0,2,55,103,2,105,192],["前镇区",682,119,3,17,119,258,7,265,457],["前镇区",713,48,8,7,27,90,6,96,198],["小港区",765,81,10,13,206,310,9,319,549],["小港区",790,108,13,34,120,275,5,280,532],["小港区",813,156,10,42,161,369,7,376,639],["小港区",833,2,1,1,6,10,0,10,34]];
 function kaohsiung2006Profiles(){
  const grouped=new Map(),stationIds=new Set();
  for(const [town,station,...v] of kaohsiung2006Stations){
   if(stationIds.has(station)||v.some(n=>!Number.isSafeInteger(n)||n<0)||v.slice(0,4).reduce((s,n)=>s+n,0)!==v[4]||v[4]+v[5]!==v[6]||v[6]>v[7])throw Error('2006高雄市合设少数民族原表投票所不符');
   stationIds.add(station);const p=grouped.get(town)||{town,candidate_votes:[0,0,0,0],valid_votes:0,invalid_votes:0,ballots_cast:0,registered_voters:0,stations:[],source_url:kaohsiung2006Source};
   p.candidate_votes=p.candidate_votes.map((n,i)=>n+v[i]);p.valid_votes+=v[4];p.invalid_votes+=v[5];p.ballots_cast+=v[6];p.registered_voters+=v[7];p.stations.push(station);grouped.set(town,p);
  }
  const profiles=[...grouped.values()],fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
  if(stationIds.size!==25||profiles.length!==11||fields.some((f,i)=>profiles.reduce((n,p)=>n+p[f],0)!==[3325,64,3389,6187][i]))throw Error('2006高雄市合设少数民族原表汇总不符');
  return profiles;
 }
 function reconcile2006KaohsiungIndigenous(shard){
  if(shard.year!==2006)return shard;
  const d=shard.contests.find(x=>x.contest_id===kaohsiung2006Id);
  if(!d||d.valid_votes!==3325||d.invalid_votes!==64||d.ballots_cast!==3389||d.registered_voters!==6189)return shard;
  const cs=shard.candidacies.filter(x=>x.contest_id===kaohsiung2006Id),profiles=kaohsiung2006Profiles();
  if(cs.length!==4||[1506,233,250,1336].some((v,i)=>cs.filter(x=>Number(x.ballot_number)===i+1&&x.votes===v).length!==1||profiles.reduce((n,p)=>n+p.candidate_votes[i],0)!==v))return shard;
  return {...shard,contests:shard.contests.map(x=>x===d?{...x,registered_voters:6187,registered_voters_original:6189,registered_voters_source:{source_url:kaohsiung2006Source,method:'official polling station return total, 25 stations; original electronic total differs by 2'}}:x)};
 }
 function merge2006KaohsiungCouncilTownProfiles(shard,byContest){
  if(shard.year!==2006)return byContest;
  const d=shard.contests.find(x=>x.contest_id===kaohsiung2006Id),current=byContest[kaohsiung2006Id];
  if(!d||!current||current.town_profiles?.length||d.registered_voters!==6187||!Array.isArray(current.rows))return byContest;
  const profiles=kaohsiung2006Profiles(),fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
  const towns=new Set(current.rows.map(r=>r.town));
  if(towns.size!==profiles.length||current.rows.length!==profiles.length*4||profiles.some(p=>!towns.has(p.town)||p.candidate_votes.some((v,i)=>current.rows.filter(r=>r.town===p.town&&Number(r.ballot_number)===i+1&&r.votes===v).length!==1))||fields.some(f=>profiles.reduce((n,p)=>n+p[f],0)!==d[f]))return byContest;
  return {...byContest,[kaohsiung2006Id]:{...current,town_profiles:profiles,town_profile_source_url:kaohsiung2006Source,town_profile_evidence:'Original 25 polling station returns, each candidate-town and four district totals reconciled'}};
 }
 // NCCU's 2002 candidate row and a contemporary 2002-11-22 election report
 // both identify Taiwan Solidarity Union. Preserve the mistaken raw bulk row.
 function reconcile2002KaohsiungParty(shard){
  if(shard.year!==2002)return shard;
  const id='2002-council:高雄市:indigenous:原住民选区:5';
  const cs=shard.candidacies.filter(c=>c.candidacy_id===id);
  if(cs.length!==1||cs[0].candidate_name!=='洪林雨萍'||cs[0].votes!==240||cs[0].elected_official!==false||!['无党团结联盟','台湾团结联盟'].includes(cs[0].party_name))throw Error('2002高雄市候选人政党更正依据不符');
  const party_source={method:'nccu_candidate_and_contemporary_election_report',source_url:'https://vote.nccu.edu.tw/cec/vote3.asp?pass1=M:88:J><88888888iii((',corroboration:'https://www.nsysu.edu.tw/p/404-1000-51741.php?Lang=zh-tw',source_date:'2002-11-22'};
  return {...shard,candidacies:shard.candidacies.map(c=>c.candidacy_id===id?{...c,party_name:'台湾团结联盟',party_name_official:'台灣團結聯盟',party_source}:c),rows:shard.rows.map(r=>r.type==='council'&&r.county==='高雄市'&&r.electorate==='indigenous'&&Number(r.number)===5&&(r.name||r.candidate)==='洪林雨萍'?{...r,party:'台湾团结联盟'}:r)};
 }
 // PR #535: candidate metadata only; raw mirror and original false values remain intact.
 const lien1998Evidence='sources/history-expansion/research/1998-lienchiang-hualien-council-scope/contemporary-returns.json';
 const lien1998Pre='https://client.matsu.idv.tw/literature/matsunews/1997_12.pdf#page=30';
 const lien1998Council='https://www.mtcc.gov.tw/ch/content/7229?mcid=108559';
 const lien1998Dongyin='https://www.dongyin.gov.tw/chhtml/Detail/2537?mcid=97270';
 function enrich1998LienchiangIncumbency(shard){
  if(shard.year!==1998)return shard;
  const fixes=[
   ['council','第1选举区',4,'葉世福','叶世福',113,lien1998Pre,'投票前报道记载时任议员，第一届县议会名录同人'],
   ['council','第1选举区',9,'陳書建','陈书建',300,lien1998Pre,'投票前报道明确为现任议员'],
   ['council','第1选举区',10,'陳振清','陈振清',481,lien1998Council,'第二届就职记录记载上届议长以竞选连任身份主持'],
   ['council','第2选举区',2,'陳功漢','陈功汉',323,lien1998Pre,'投票前报道明确为两名获提名谋求连任的在任议员之一'],
   ['council','第2选举区',3,'陳貴忠','陈贵忠',384,lien1998Pre,'投票前报道明确为两名获提名谋求连任的在任议员之一'],
   ['council','第3选举区',1,'陳寶官','陈宝官',394,lien1998Pre,'投票前报道明确为副议长，第一届任职资料吻合'],
   ['council','第4选举区',2,'陳杭輝','陈杭辉',155,lien1998Pre,'投票前报道明确称现任议员'],
   ['township','东引乡',1,'林日福','林日福',328,lien1998Dongyin,'乡公所历任表记1994-03-01至2001-06-20连续任职，覆盖投票日']
  ];
  const corrections=new Map(),rowCorrections=new Map();
  for(const [office,district,number,originalName,name,votes,source,note] of fixes){
   const id='1998-'+office+':连江县:regional:'+district+':'+number;
   const matches=shard.candidacies.filter(c=>c.candidacy_id===id);
   const rs=shard.rows.filter(r=>r.type===office&&r.county==='连江县'&&r.electorate==='regional'&&r.name===name&&Number(r.number)===number&&(office==='township'?r.town===district:r.district===district));
   if(matches.length!==1||rs.length!==1||matches[0].candidate_name_official!==originalName||matches[0].votes!==votes||matches[0].incumbent_at_election!==false||rs[0].votes!==votes||rs[0].incumbent!==false)throw Error('1998连江现任证据与原始快照不符：'+id);
   corrections.set(id,{incumbent_at_election:true,incumbent_at_election_original:false,incumbent_source:{source_url:source,source_report:lien1998Evidence,corroboration_url:office==='township'?lien1998Pre:lien1998Council,method:'contemporary_officeholder_and_term_crosscheck',election_date:'1998-01-24',note,limitation:office==='township'?'主聊天重阅官方连续任期表':'同期报纸或议会就职记录依据研究转录；本轮主聊天未能重取原页，不以两届当选名单推现任'}});
   rowCorrections.set(rs[0],true);
  }
  const quotaId='1998-council:连江县:regional:第1选举区';
  const quota=shard.contests.find(c=>c.contest_id===quotaId);
  if(!quota||quota.seats!==5||quota.reserved_seats!==1)throw Error('1998南竿妇保证据与法定推导不符');
  return {...shard,candidacies:shard.candidacies.map(c=>corrections.has(c.candidacy_id)?{...c,...corrections.get(c.candidacy_id)}:c),rows:shard.rows.map(r=>rowCorrections.has(r)?{...r,incumbent:true}:r),contests:shard.contests.map(c=>c===quota?{...c,reserved_seats_corroboration:{source_url:lien1998Pre,source_report:lien1998Evidence,method:'contemporary_explicit_quota_report',original_notice_verified:false}}:c)};
 }

 // 1998 Hsinchu: keep the unmodified CEC snapshot and adjudicate only the documented incumbent.
 function enrich1998HsinchuIncumbency(shard){
  if(shard.year!==1998)return shard;
  const id='1998-council:新竹县:regional:第1选举区:7',sourceReport='sources/history-expansion/research/20261211-1998-hsinchu-council-incumbency/evidence.json',source='https://www.hcc.gov.tw/member-detail?C=254&S=21&program=190';
  const cs=shard.candidacies.filter(x=>x.candidacy_id===id),rs=shard.rows.filter(x=>x.type==='council'&&x.electorate==='regional'&&x.county==='新竹县'&&x.district==='第1选举区'&&Number(x.number)===7&&x.name==='郑美琴'&&x.level==='district');
  if(cs.length!==1||rs.length!==1||cs[0].candidate_name_official!=='鄭美琴'||cs[0].votes!==2797||cs[0].incumbent_at_election!==false||rs[0].votes!==2797||rs[0].incumbent!==false)throw Error('1998新竹郑美琴现任证据与原始快照不符');
  const proof={source_url:source,source_report:sourceReport,corroboration_url:'https://www.hchcc.gov.tw/Tw/common/Downloader?id=60d323ae-0baa-40b7-b020-2a25c29f69b8',method:'council_continuous_term_roster_and_official_biography',election_date:'1998-01-24',note:'议会官网本人履历明确第十三至十九届连续任职；县志第13届名册任期1994-03-01至1998-03-01跨投票日，原中选会false留存。此条只记录郑美琴。'};
  const yuId='1998-council:新竹县:regional:第8选举区:17';
  const yuCs=shard.candidacies.filter(x=>x.candidacy_id===yuId);
  const yuRs=shard.rows.filter(x=>x.type==='council'&&x.electorate==='regional'&&x.county==='新竹县'&&x.district==='第8选举区'&&Number(x.number)===17&&x.name==='余添栋'&&x.level==='district');
  if(yuCs.length!==1||yuRs.length!==1||yuCs[0].candidate_name_official!=='余添棟'||Number(yuCs[0].ballot_number)!==17||yuCs[0].votes!==3146||yuCs[0].incumbent_at_election!==false||yuRs[0].votes!==3146||yuRs[0].incumbent!==false)throw Error('1998新竹余添栋现任证据与原始快照不符');
  const yuProof={source_url:'https://www.hcc.gov.tw/history-member-detail?C=15&program=191',source_locator:'第13屆任期及余添棟名錄',source_report:'reports/research-handoffs/20261218-637-yu-incumbency.json',corroboration_url:'https://www.hchcc.gov.tw/Tw/common/Downloader?id=60d323ae-0baa-40b7-b020-2a25c29f69b8',method:'official_continuous_term_contains_polling_date',term_start:'1994-03-01',term_end:'1998-03-01',election_date:'1998-01-24'};
  return {...shard,candidacies:shard.candidacies.map(x=>x===cs[0]?{...x,incumbent_at_election:true,incumbent_at_election_original:false,incumbent_source:proof}:x===yuCs[0]?{...x,incumbent_at_election:true,incumbent_at_election_original:false,incumbent_source:yuProof}:x),rows:shard.rows.map(x=>x===rs[0]||x===yuRs[0]?{...x,incumbent:true}:x)};
 }

 const lienchiangTownshipTenureFixes=[{"year":1998,"date":"1998-01-24","name":"王大捷","town":"莒光乡","number":2,"votes":380,"start":"1994-03-01","end":"1998-02-28","url":"https://www.chukuang.gov.tw/Chhtml/Detail/2579?mcid=52317","locator":"第八节莒光乡公所，第五届任期"},{"year":2002,"date":"2002-01-26","name":"王朝生","town":"北竿乡","number":1,"votes":450,"start":"1998-03-01","end":"2006-03-01","url":"https://www.beigan.gov.tw/Chhtml/content/2199","locator":"历任乡长王朝生条","corroboration":"https://www.beigan.gov.tw/chhtml/Detail/2347?mcid=32449"}];
 function enrichLienchiangTownshipTenure(shard){
  const fix=lienchiangTownshipTenureFixes.find(f=>f.year===shard.year);if(!fix)return shard;
  const contestId=fix.year+'-township:连江县:regional:'+fix.town,id=contestId+':'+fix.number;
  const cs=shard.candidacies.filter(c=>c.candidacy_id===id),ds=shard.contests.filter(c=>c.contest_id===contestId),rs=shard.rows.filter(r=>r.type==='township'&&r.level==='town'&&r.county==='连江县'&&r.electorate==='regional'&&r.town===fix.town&&Number(r.number)===fix.number&&r.name===fix.name);
  if(cs.length!==1||rs.length!==1||ds.length!==1||ds[0].election_date!==fix.date||!(fix.start<=fix.date&&fix.date<fix.end)||cs[0].contest_id!==contestId||cs[0].candidate_name!==fix.name||cs[0].candidate_name_official!==fix.name||Number(cs[0].ballot_number)!==fix.number||cs[0].votes!==fix.votes||rs[0].votes!==fix.votes||cs[0].incumbent_at_election!==false||rs[0].incumbent!==false)throw Error('连江县乡镇首长任期证据与原快照不符：'+id);
  const proof={source_url:fix.url,source_locator:fix.locator,corroboration_url:fix.corroboration||null,source_report:'sources/history-expansion/research/lienchiang-township-1990-2005-tenure/incumbency-sources.json',source_head:'7bcbe71a47acbb288f581e7828d2082a1934fc2b',method:'official_continuous_term_contains_polling_date',election_date:fix.date,term_start:fix.start,term_end:fix.end,note:'公所明确任期跨投票日；旧中选会布尔值保留，三源同口径仍待核；同机构传略非独立第二源。'};
  return {...shard,candidacies:shard.candidacies.map(c=>c===cs[0]?{...c,incumbent_at_election:true,incumbent_at_election_original:false,incumbent_source:proof}:c),rows:shard.rows.map(r=>r===rs[0]?{...r,incumbent:true}:r)};
 }

 // 1998 Kinmen: keep CEC raw vote and incumbent N, adjudicate only one explicitly continuous term.
 function enrich1998KinmenTownshipIncumbency(shard){
  if(shard.year!==1998)return shard;
  const id="1998-township:金门县:regional:金沙镇:1",contestId='1998-township:金门县:regional:金沙镇';
  const cs=shard.candidacies.filter(c=>c.candidacy_id===id),ds=shard.contests.filter(d=>d.contest_id===contestId),rs=shard.rows.filter(r=>r.type==='township'&&r.level==='town'&&r.county==='金门县'&&r.electorate==='regional'&&r.town==='金沙镇'&&Number(r.number)===1&&r.name==='黄清𡒄');
  if(cs.length!==1||ds.length!==1||rs.length!==1||ds[0].election_date!=='1998-01-24'||cs[0].contest_id!==contestId||cs[0].candidate_name!=='黄清𡒄'||cs[0].candidate_name_official!=='黃清壈'||Number(cs[0].ballot_number)!==1||cs[0].birth_year!==1945||cs[0].gender!=='男'||cs[0].party_name_official!=='中國國民黨'||cs[0].votes!==3203||cs[0].elected_official!==true||cs[0].incumbent_at_election!==false||rs[0].votes!==3203||rs[0].elected!==true||rs[0].incumbent!==false)throw Error('1998金门金沙黄清壈任期证据与原始快照不符');
  const incumbent_source={"source_url":"https://www.kmdn.gov.tw/1117/1271/1272/107680/","source_report":"sources/history-expansion/research/20261229-kinmen1998-township-source/incumbency-proof.json","corroboration_url":"https://www.kmdn.gov.tw/1117/1271/1272/107681/","method":"contemporaneous_county_handover_and_continuous_township_term","election_date":"1998-01-24","note":"2002年县府监交的同期报道明确金沙镇长黄清壈连续两届八年，镇公所交接的同期报道亦同；1994与1998正式当选及1998-03-01宣誓记载与本次唯一候选身份证据吻合。保留中选会及政大原N。"};
  return {...shard,candidacies:shard.candidacies.map(c=>c===cs[0]?{...c,incumbent_at_election:true,incumbent_at_election_original:false,incumbent_source}:c),rows:shard.rows.map(r=>r===rs[0]?{...r,incumbent:true}:r)};
 }

 async function load(year,fetcher=root.fetch){
  if(!Object.values(YEARS).some(list=>list.includes(year))||year===2022)throw Error('不支持的地方选举年份');
  return pending.get(year,async()=>{
   const [response,supplement]=await Promise.all([
    year===1994?fetcher(localUrl(year),{cache:'no-cache'}):fetcher(localUrl(year)),
    supplementYears.has(year)?loadSupplement(fetcher):null
   ]);
   if(!response.ok)throw Error('历史数据 HTTP '+response.status);
   const shard=await response.json();
   if(shard.schemaVersion!==2||shard.year!==year||!shard.rows?.length||!shard.candidacies?.length||
      !shard.contests?.length||!shard.elections?.length)throw Error('历史选举数据不完整');
   let loaded=enrichLienchiangTownshipTenure(enrich1998HsinchuIncumbency(enrich1998LienchiangIncumbency(reconcile2002KaohsiungParty(reconcile2006KaohsiungIndigenous(reconcile1994KaohsiungIndigenous(enrich2002Incumbency(fillRegionalCouncilQuotas(applyCouncilSupplement(shard,supplement)))))))));
   loaded=enrich1998KinmenTownshipIncumbency(loaded);
   if(year===1998){
    const judicial=root.HistoryJianshiRecount||(typeof module!=='undefined'&&module.exports?require('./history-jianshi-recount.js'):null);
    if(judicial)loaded=judicial.adjudicate(loaded);
   }
   // #308: correct report grouping only; the historical legal geometry is still unverified.
   if(year!==1998)return loaded;
   const six=loaded.contests.find(d=>d.contest_id==='1998-council:花莲县:plains:第6选举区'),seven=loaded.contests.find(d=>d.contest_id==='1998-council:花莲县:plains:第7选举区');
   const match=(d,names,counts)=>d&&JSON.stringify(d.scope_names)===JSON.stringify(names)&&['registered_voters','ballots_cast','valid_votes','invalid_votes'].every((k,i)=>d[k]===counts[i]);
   if(!match(six,['丰滨乡','光复乡','凤林镇','寿丰乡'],[14496,8417,8273,144])||!match(seven,['万荣乡','卓溪乡','富里乡','玉里镇','瑞穗乡'],[10538,5407,5255,152]))return loaded;
   const source='reports/research-handoffs/20261207-hualien98-wanrong-scope.json';
   return {...loaded,contests:loaded.contests.map(d=>d===six?{...d,scope_names:[...d.scope_names,'万荣乡'].sort(),scope_names_original:d.scope_names,scope_correction_source:source}:d===seven?{...d,scope_names:d.scope_names.filter(t=>t!=='万荣乡'),scope_names_original:d.scope_names,scope_correction_source:source}:d)};
  });
 }
 function geometry(shard,map,reference,normalize,mergePaths,modernCounty,baseTown){
  const year=shard.year,modern=reference===null;
  const lookup=(county,town)=>{
   const base=baseTown(town);
   const name=county==='金门县'&&base==='乌丘'?'乌坵':county==='高雄县'&&base==='三民'?'那玛夏':base;
   return modernCounty(county)+'|'+name;
  };
  const historicPair=(county,town)=>county+'|'+lookup(county,town);
  const base=new Map(map.towns.map(town=>[lookup(normalize(town.county),normalize(town.name)),town]));
  const aliases=new Map();
  for(const row of shard.rows){
   if(row.level==='town'&&row.town)aliases.set(historicPair(row.county,row.town),row.town);
  }
  for(const contest of shard.contests){
   for(const town of contest.scope_names||[]){
    const key=historicPair(contest.county_name,town);
    if(!aliases.has(key))aliases.set(key,town);
   }
  }

  if(year===1994)for(const record of shard.partialTownshipReturns||[]){
   // Source-backed historical labels also apply to supplementary-only towns.
   // This labels existing geometry; it never supplies missing vote totals.
   for(const candidate of [...(record.winners||[]),...(record.other_candidates||[])]){
    if(!record.county||!candidate.town)continue;
    const county=normalize(record.county),town=normalize(candidate.town),key=historicPair(county,town);
    if(!aliases.has(key))aliases.set(key,town);
   }
  }

  const shapesByCounty=new Map();
  if(modern){
   for(const county of map.counties)shapesByCounty.set(county.name,map.towns.filter(town=>town.county===county.name));
  }else{
   // 2008 gives the pre-merger membership of both former counties and cities.
   // A county's constituent town polygons can be reused without merging votes.
   const historic=new Map();
   for(const row of reference.rows){
    if(row.level!=='town'||!row.town)continue;
    const county=normalize(row.county),town=normalize(row.town),shape=base.get(lookup(county,town));
    if(!shape)continue;
    if(!historic.has(county))historic.set(county,new Map());
    historic.get(county).set(shape.id,{...shape,name:town});
   }
   for(const [county,towns] of historic){
    const upgraded=['台北县','台中县','台南县','高雄县'].includes(county);
    if(year>=2010&&upgraded)continue;
    const restructured=year>=2010&&['台中市','台南市','高雄市'].includes(county);
    if(!restructured)shapesByCounty.set(year>=2010&&county==='台北县'?'新北市':county,[...towns.values()]);
   }
   if(year>=2010)for(const county of ['新北市','台中市','台南市','高雄市']){
    shapesByCounty.set(county,map.towns.filter(town=>town.county===county));
   }
  }
  const towns=[],counties=[];
  for(const [county,shapes] of shapesByCounty){
   if(!shapes.length)continue;
   const members=shapes.map(shape=>{
    const label=aliases.get(historicPair(county,normalize(shape.name)))||normalize(shape.name);
    return {...shape,id:'local:'+year+':'+county+':'+shape.id,sourceId:shape.id,county,name:label};
   });
   towns.push(...members);
   const original=map.counties.find(shape=>shape.name===county);
   if(original&&modern){counties.push(original);continue}
   counties.push({...areaShape(members,mergePaths),id:'local:'+year+':'+county,county,name:county});
  }
  return {towns,counties};
 }
 function areaShape(towns,mergePaths){
  const box=[Math.min(...towns.map(t=>t.box[0])),Math.min(...towns.map(t=>t.box[1])),
   Math.max(...towns.map(t=>t.box[2])),Math.max(...towns.map(t=>t.box[3]))];
  return {d:mergePaths(towns.map(t=>t.d)),box,center:[(box[0]+box[2])/2,(box[1]+box[3])/2]};
 }
 // Truncated names in the official 2002 and 2005 area tables, plus 1994 names
 // that differ from the geometry's earlier mayoral data labels.
 const councilTownAliases={'嘉义县|里山乡':'阿里山乡','屏东县|地门乡':'三地门乡','台东县|麻里乡':'太麻里乡'};
 const archiveTownAliases={
  '桃园县|八德乡':'八德市','苗栗县|头份镇':'头份市','台中县|太平乡':'太平市','彰化县|员林镇':'员林市'
 };
 function councilTownName(contest,town){
  const key=contest.county_name+'|'+town;
  return (contest.election_id==='1994-council-counties'&&archiveTownAliases[key])||councilTownAliases[key]||town;
 }
 function councilMap(shard,geography,mergePaths){
  const councilElections=new Set(shard.elections.filter(item=>item.office==='council').map(item=>item.election_id));
  const groups=shard.contests.filter(contest=>councilElections.has(contest.election_id));
  const owners=new Map();
  for(const contest of groups.filter(c=>c.electorate==='regional')){
   for(const town of contest.scope_names||[]){
    const key=contest.county_name+'|'+councilTownName(contest,town);
    owners.set(key,(owners.get(key)||0)+1);
   }
  }
  const features=[],districts=[];
  const lookup=new Map(geography.towns.map(town=>[town.county+'|'+town.name,town]));
  for(const contest of groups){
   const county=contest.county_name,number=contest.district_number;
   const scopeTowns=(contest.scope_names||[]).map(name=>councilTownName(contest,name));
   const split=shard.councilDistrictGeometry?.[contest.contest_id];
   const mergedTainan=county==='台南市'&&shard.year<=2002&&scopeTowns.length===2&&scopeTowns.includes('中区')&&scopeTowns.includes('西区');
   const towns=mergedTainan?[lookup.get(county+'|中西区')].filter(Boolean):
    scopeTowns.map(name=>lookup.get(county+'|'+name)).filter(Boolean);
   const shared=scopeTowns.some(name=>owners.get(county+'|'+name)>1);
   const complete=Boolean(split?.d)||towns.length>0&&(mergedTainan||towns.length===scopeTowns.length&&(!shared||contest.electorate!=='regional'));
   const district={
    id:contest.contest_id,county,name:contest.district_name,number,electorate:contest.electorate,
    scope:contest.scope_label||scopeTowns.join('、'),scopeTowns,scopeVillages:split?.villages||[],scopeSource:split?.source||contest.scope_source,seats:contest.seats,
    womenReserved:contest.reserved_seats,womenReservedGroup:contest.reserved_seats_group,womenReservedMethod:contest.reserved_seats_method,mapAvailable:complete
   };
   districts.push(district);
   if(!complete)continue;
   const shape=split?.d?{d:split.d,box:split.box,center:split.center,townClipVerified:true,historicalBoundaryNote:split.boundaryNote||'按当届里别归属，以现行或沿革对应的里界近似绘制'}:
    {...areaShape(towns,mergePaths),...(mergedTainan?{historicalBoundaryNote:'旧中区、西区同属这个选区，以合并后的中西区轮廓近似绘制'}:contest.scope_geometry_note?{historicalBoundaryNote:contest.scope_geometry_note}:{})};
   features.push({...shape,...district,id:'history-'+district.id,historyId:district.id});
  }
  return {features,districts};
 }
 // The 2022 Chiayi City rerun applied only to the mayor election.
 // Source: https://web.cec.gov.tw/api/file/72529fa8-25c6-4260-bcbc-7de268017766.pdf
 function correctElectionDates(shard){
  if(shard.year!==2022)return shard;
  const offices=new Map(shard.elections.map(e=>[e.election_id,e.office]));
  return {...shard,contests:shard.contests.map(c=>{
   if(!['嘉义市','嘉義市'].includes(c.county_name))return c;
   const office=offices.get(c.election_id);
   if(!['mayor','council'].includes(office))return c;
   return {...c,election_date:office==='mayor'?'2022-12-18':'2022-11-26'};
  })};
 }
 // Synchronize the legacy 2022 entity snapshot with its existing official district index.
 // Keep every candidate/contest ID and vote unchanged; the scope is the source's town-level coverage,
 // not a claim that split-town legal boundaries equal the whole town.
 function reconcile2022Council(shard,metadata,normalize){
  if(shard.year!==2022)return shard;
  const identity=e=>({plainsIndigenous:'plains',mountainIndigenous:'mountain'}[e]||e);
  const number=v=>Number(String(v).match(/第\s*0*(\d+)/)?.[1]);
  const key=(c,e,n)=>[normalize(c).replaceAll('臺','台'),identity(e),n].join('|');
  const index=new Map(metadata.rows.map(d=>[key(d.county,d.electorate,d.number),d]));
  const councilIds=new Set(shard.elections.filter(e=>e.office==='council').map(e=>e.election_id));
  const counts=new Map();
  for(const c of shard.candidacies)if(c.elected_official===true)counts.set(c.contest_id,(counts.get(c.contest_id)||0)+1);
  if(metadata.year!==2022||index.size!==215||metadata.rows.length!==215)throw Error('2022议员选区索引异常');
  const matched=new Set(),shared=new Map();let seats=0;
  const contests=shard.contests.map(d=>{
   if(!councilIds.has(d.election_id))return d;
   const k=key(d.county_name,d.electorate,d.district_number||number(d.district_name)),m=index.get(k);
   if(!m||matched.has(k)||!Number.isInteger(m.seats)||m.seats<1||!Number.isInteger(m.womenReserved)||!Array.isArray(m.scopeTowns)||!m.scopeTowns.length||counts.get(d.contest_id)!==m.seats)throw Error('2022议员选区核验失败：'+k);
   matched.add(k);seats+=m.seats;
   const group=m.womenReservedGroup;
   if(group){
    if(m.womenReserved!==0||!group.id||!group.source||!Number.isInteger(group.reserved)||group.reserved<0||!Array.isArray(group.contestIds)||group.contestIds.length<2||new Set(group.contestIds).size!==group.contestIds.length||!group.contestIds.includes(d.contest_id)||!Array.isArray(group.districts)||group.districts.length!==group.contestIds.length||!group.districts.includes(m.number)||key(group.county,group.electorate,m.number)!==k)throw Error('2022共享妇保选区核验失败：'+k);
    const entry=shared.get(group.id)||{group,ids:new Set(),numbers:new Set(),seats:0};
    if(JSON.stringify(entry.group)!==JSON.stringify(group)||entry.ids.has(d.contest_id)||entry.numbers.has(m.number))throw Error('2022共享妇保组重复或不一致：'+group.id);
    entry.ids.add(d.contest_id);entry.numbers.add(m.number);entry.seats+=m.seats;shared.set(group.id,entry);
    return {...d,seats:m.seats,reserved_seats:group.reserved===0?0:null,reserved_seats_group:group,reserved_seats_source:group.source,reserved_seats_method:'official_shared_group',scope_names:m.scopeTowns.map(normalize)};
   }
   return {...d,seats:m.seats,reserved_seats:m.womenReserved,scope_names:m.scopeTowns.map(normalize)};
  });
  if(matched.size!==215||seats!==910)throw Error('2022议员名额总数核验失败');
  for(const {group,ids,numbers,seats:groupSeats} of shared.values())if(ids.size!==group.contestIds.length||!group.contestIds.every(id=>ids.has(id))||!group.districts.every(n=>numbers.has(n))||group.reserved>groupSeats)throw Error('2022共享妇保组范围不完整：'+group.id);
  return {...shard,contests};
 }
 // Council town archives are supplementary vote details, not extra election
 // results. Keep them outside shard.rows so seats and turnout cannot be double counted.
 const councilTownYears=new Set([1994,1998,2002,2005,2006,2009,2010,2014,2018,2022]);
 // 1994 has two independently sourced partial archives, not a full annual
 // township census. Resolve the January rows to the runtime's canonical IDs.
 function assemble1994CouncilTownArchive(shard,municipal,single){
  if(shard.year!==1994||municipal?.year!==1994||municipal.schemaVersion!==1||single?.date!=='1994-01-29'||single.schemaVersion!==1||
     municipal.contests?.length!==12||single.districts?.length!==57)throw Error('1994议员乡镇补充档格式或覆盖错误');
  const legacy=shard.contests.filter(c=>c.election_id==='1994-council-counties');
  const convert=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null)).Converter({from:'t',to:'cn'});
  const norm=v=>convert(String(v||'')).replaceAll('臺','台');
  const contests=municipal.contests.map(a=>({...a,geographic_method:'official_town_subtotals'}));
  const withheld=new Set(),hsinchuWithheld=new Set(),taoyuanWithheld=new Set();
  for(const a of single.districts){
   // Official county gazette pp258–259/263: district 5 includes Fuxing's
   // non-mountain electorate; district 12 covers mountain voters countywide.
   if(a.county==='桃園縣'&&a.electorate==='regional'&&[5,12].includes(a.district_number)){
    const original=a.district_number===5?{town:'大溪鎮',votes:36400,count:5,electorate:'regional'}:{town:'復興鄉',votes:4540,count:4,electorate:'mountain'};
    const ds=legacy.filter(c=>c.county_name_official===a.county&&c.district_number===a.district_number&&c.electorate===original.electorate),d=ds[0];
    if(taoyuanWithheld.has(a.district_number)||ds.length!==1||d.scope_names.length<=1||d.valid_votes!==original.votes||a.valid_votes!==original.votes||a.town_official!==original.town||a.candidates.length!==original.count||!d.scope_source?.includes('deec531b-0286-45e2-98e4-b0270fcce2c3.pdf'))throw Error('1994桃园待撤回乡镇推定记录不符');
    const cs=shard.candidacies.filter(c=>c.contest_id===d.contest_id);
    if(cs.length!==original.count||a.candidates.some(p=>!cs.some(c=>String(c.ballot_number)===String(p.ballot_number)&&c.candidate_name_official===p.name&&c.votes===p.votes)))throw Error('1994桃园撤回候选人未能对账');
    taoyuanWithheld.add(a.district_number);continue;
   }
   if(a.county==='新竹縣'&&a.electorate==='regional'&&[7,8].includes(a.district_number)){
    const d=legacy.filter(c=>c.county_name_official===a.county&&c.district_number===a.district_number&&c.electorate==='mountain');
    const original=a.district_number===7?{town:'尖石鄉',votes:3202}:{town:'五峰鄉',votes:2808};
    if(hsinchuWithheld.has(a.district_number)||d.length!==1||d[0].scope_names.length<=1||d[0].valid_votes!==original.votes||a.valid_votes!==original.votes||a.town_official!==original.town||a.candidates.length!==2||!d[0].scope_source)throw Error('1994新竹待撤回乡镇推定记录不符');
    const cs=shard.candidacies.filter(c=>c.contest_id===d[0].contest_id);
    if(a.candidates.some(p=>!cs.some(c=>String(c.ballot_number)===String(p.ballot_number)&&c.candidate_name_official===p.name&&c.votes===p.votes)))throw Error('1994新竹撤回候选人未能对账');
    hsinchuWithheld.add(a.district_number);continue;
   }
   const mixed=a.county==='宜蘭縣'&&a.electorate==='regional'?yilan1994MixedScope[a.district_number]:null;
   if(mixed){
    const d=legacy.filter(c=>c.county_name_official===a.county&&c.district_number===Number(a.district_number)&&c.electorate===a.electorate);
    if(withheld.has(a.district_number)||d.length!==1||d[0].scope_source!==yilan1994ScopeSource||d[0].valid_votes!==mixed.valid||a.valid_votes!==mixed.valid||a.town_official!==mixed.towns[0]||a.candidates?.length!==mixed.count)throw Error('1994宜兰待撤回乡镇推定记录不符');
    withheld.add(a.district_number);
    continue;
   }
   const matches=legacy.filter(c=>c.county_name_official===a.county&&Number(c.district_number)===Number(a.district_number)&&c.electorate===a.electorate);
   const d=matches[0];
   if(matches.length!==1||d.scope_names?.length!==1||d.scope_names[0]!==norm(a.town_official)||d.valid_votes!==a.valid_votes||
      !(a.scope===a.town_official||a.scope.startsWith(a.town_official+'之')))throw Error('1994单一乡镇选区范围未能对账：'+a.county+' '+a.district_number);
   const cs=shard.candidacies.filter(c=>c.contest_id===d.contest_id);
   if(!Array.isArray(a.candidates)||cs.length!==a.candidates.length)throw Error('1994单一乡镇候选人名册不符');
   const rows=a.candidates.map(p=>{
    const c=cs.find(c=>String(c.ballot_number)===String(p.ballot_number));
    // The town subtotal is a fixed archival transcription. Only this source-proven ballot keeps its old label.
    const verifiedFengAlias=c?.candidacy_id==='1994-council-counties:嘉义市:regional:第1选举区:5'&&
     a.town_official==='東區'&&String(p.ballot_number)==='5'&&p.name==='馮日舒'&&p.votes===1776&&
     c.candidate_name_official==='馮百舒'&&c.name_source?.variant===p.name&&
     c.name_source.source_report==='reports/research-handoffs/20261218-638-feng-original-name-candidate.json'&&
     c.name_source.source_sha256==='20f41b3bb61d8d555e10f81b36adcff6fcd7d387e785a1f8f9cd99a8b7a6a57d';
    if(!c||(c.candidate_name_official!==p.name&&!verifiedFengAlias)||c.votes!==p.votes)throw Error('1994单一乡镇候选人未能对账：'+d.contest_id);
    return {candidacy_id:c.candidacy_id,ballot_number:c.ballot_number,town:d.scope_names[0],town_official:a.town_official,votes:p.votes};
   });
   const profile=a.town_profile,fs=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
   if(profile&&(profile.town_official!==a.town_official||!profile.source_url||fs.some(f=>!Number.isSafeInteger(profile[f])||profile[f]<0||profile[f]!==d[f])||profile.valid_votes+profile.invalid_votes!==profile.ballots_cast||profile.ballots_cast>profile.registered_voters))throw Error('1994单一乡镇投票统计未能对账：'+d.contest_id);
   contests.push({contest_id:d.contest_id,county:d.county_name,electorate:d.electorate,district:d.district_name,source_url:a.source_url,
    geographic_method:'single_town_scope_identity_from_existing_returns',evidence_level:a.evidence_level,rows,...(profile?{town_profiles:[{...profile,town:d.scope_names[0]}],town_profile_source_url:profile.source_url}:{})});
  }
  if(withheld.size!==2||hsinchuWithheld.size!==2||taoyuanWithheld.size!==2||contests.length!==63||contests.reduce((n,c)=>n+c.rows.length,0)!==1033)throw Error('1994议员乡镇明细记录数量不符');
  return {schemaVersion:1,year:1994,partial:true,contests};
 }
 function validateCouncilTownArchive(shard,archive){
  if(!councilTownYears.has(shard.year)||archive?.schemaVersion!==1||archive.year!==shard.year||!Array.isArray(archive.contests))throw Error('议员乡镇明细格式错误');
  const partial=shard.year===1994;
  if(partial&&(archive.partial!==true||archive.contests.length!==63)||!partial&&archive.partial===true)throw Error('议员乡镇明细覆盖标记不符');
  const contests=new Map(shard.contests.filter(c=>c.election_id===shard.year+'-council'||partial&&c.election_id==='1994-council-counties').map(c=>[c.contest_id,c]));
  const members=new Map(),seen=new Set(),byContest={};
  for(const c of shard.candidacies){
   if(!contests.has(c.contest_id))continue;
   const m=members.get(c.contest_id)||new Map();if(m.has(c.candidacy_id))throw Error('重复候选人');m.set(c.candidacy_id,c);members.set(c.contest_id,m);
  }
  const alias=e=>({plainsIndigenous:'plains',mountainIndigenous:'mountain'}[e]||e);
  for(const a of archive.contests){
   const d=contests.get(a.contest_id),cs=members.get(a.contest_id);
   if(!d||!cs?.size||seen.has(a.contest_id)||a.county!==d.county_name||alias(a.electorate)!==alias(d.electorate)||a.district!==d.district_name||!Array.isArray(a.rows)||!a.source_url)throw Error('议员乡镇明细选区不符：'+a.contest_id);
   seen.add(a.contest_id);
   const votes=new Map(),townsByCandidate=new Map(),keys=new Set(),rows=[];
   for(const r of a.rows){
    const c=cs.get(r.candidacy_id);
    if(!c||String(c.ballot_number)!==String(r.ballot_number)||typeof r.town!=='string'||!r.town.trim()||!Number.isSafeInteger(r.votes)||r.votes<0)throw Error('议员乡镇明细候选人不符：'+a.contest_id);
    const k=JSON.stringify([r.candidacy_id,r.town]);if(keys.has(k))throw Error('重复议员乡镇得票：'+k);keys.add(k);
    votes.set(r.candidacy_id,(votes.get(r.candidacy_id)||0)+r.votes);
    const towns=townsByCandidate.get(r.candidacy_id)||new Set();towns.add(r.town);townsByCandidate.set(r.candidacy_id,towns);
    rows.push({...r,name:c.candidate_name,party:c.party_name,gender:c.gender,incumbent:c.incumbent_at_election,elected:c.elected_official});
   }
   const townSets=[...townsByCandidate.values()].map(t=>JSON.stringify([...t].sort()));
   if(votes.size!==cs.size||new Set(townSets).size!==1||[...cs].some(([id,c])=>votes.get(id)!==c.votes)||[...votes.values()].reduce((n,v)=>n+v,0)!==d.valid_votes)throw Error('议员乡镇明细未能对账：'+a.contest_id);
   if(partial&&JSON.stringify([...new Set(rows.map(r=>r.town))].sort())!==JSON.stringify([...new Set(d.scope_names||[])].sort()))throw Error('1994议员乡镇明细地理范围未能对账：'+a.contest_id);
   if(partial&&a.geographic_method==='official_town_subtotals'){
    const fs=['valid_votes','invalid_votes','ballots_cast','registered_voters'],towns=new Set(rows.map(r=>r.town)),profiles=a.town_profiles;
    if(!Array.isArray(profiles)||profiles.length!==towns.size||new Set(profiles.map(p=>p.town)).size!==towns.size||!a.town_profile_source_url)throw Error('1994议员乡镇投票统计覆盖不符');
    for(const p of profiles){
     if(!towns.has(p.town)||fs.some(f=>!Number.isSafeInteger(p[f])||p[f]<0)||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters||p.valid_votes!==rows.filter(r=>r.town===p.town).reduce((n,r)=>n+r.votes,0))throw Error('1994议员乡镇投票统计未能对账：'+p.town);
    }
    if(fs.some(f=>profiles.reduce((n,p)=>n+p[f],0)!==d[f]))throw Error('1994议员乡镇投票统计与选区总数不符');
   }
   byContest[a.contest_id]={...a,rows};
  }
  if(!partial&&seen.size!==contests.size)throw Error('议员乡镇明细覆盖不足');
  if(partial&&(seen.size!==63||Object.values(byContest).reduce((n,c)=>n+c.rows.length,0)!==1033))throw Error('1994议员乡镇明细覆盖不足');
  return byContest;
 }

 // Supplementary township turnout may be used only when all four fields reconcile
 // against both candidate township returns and the currently loaded district totals.
 // A rejected supplement must never invalidate existing candidate vote data.
 const councilTownProfileYears=new Set([1998,2002,2005,2006,2009,2010,2014,2018,2022]);
 function mergeCouncilTownProfiles(shard,byContest,supplement){
  if(supplement?.schemaVersion!==1||supplement.year!==shard.year||!Array.isArray(supplement.contests)||!Array.isArray(supplement.sources))throw Error('议员乡镇投票统计补充档格式错误');
  const fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'],safe=v=>Number.isSafeInteger(v)&&v>=0;
  const ds=new Map(shard.contests.map(d=>[d.contest_id,d])),out={...byContest},usage=new Map(),ids=new Map();
  for(const a of supplement.contests){
   ids.set(a.contest_id,(ids.get(a.contest_id)||0)+1);
   for(const p of a.town_profiles||[]){const k=p.source_index+':'+p.line;usage.set(k,(usage.get(k)||0)+1)}
  }
  for(const a of supplement.contests){
   const current=byContest[a.contest_id],d=ds.get(a.contest_id),profiles=a.town_profiles;
   if(!current||!d||current.town_profiles?.length||ids.get(a.contest_id)!==1||!Array.isArray(profiles)||!profiles.length)continue;
   const totals=new Map();
   for(const r of current.rows)totals.set(r.town,(totals.get(r.town)||0)+r.votes);
   if(profiles.length!==totals.size||new Set(profiles.map(p=>p.town)).size!==totals.size)continue;
   if(profiles.some(p=>!totals.has(p.town)||!fields.every(f=>safe(p[f]))||p.valid_votes!==totals.get(p.town)||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters||!Number.isInteger(p.source_index)||p.source_index<0||!Number.isInteger(p.line)||p.line<2||usage.get(p.source_index+':'+p.line)!==1||!['https://github.com/MISNUK/CECDataSet/','https://github.com/kiang/db.cec.gov.tw/'].some(prefix=>supplement.sources[p.source_index]?.url?.startsWith(prefix))))continue;
   if(fields.some(f=>!safe(d[f])||profiles.reduce((n,p)=>n+p[f],0)!==d[f]))continue;
   const enriched=profiles.map(p=>({...p,source_url:supplement.sources[p.source_index].url,source_blob_sha:supplement.sources[p.source_index].blob_sha}));
   out[a.contest_id]={...current,town_profiles:enriched,town_profile_source_url:enriched[0].source_url,town_profile_evidence:'CEC-derived archive; candidate totals and district four-field totals reconciled'};
  }
  return out;
 }
 // NCCU election-district subtotals, not the full administrative-town totals.
 // Two distinct 2005 Hsinchu council districts may lie in the same town.
 function merge2005HsinchuCouncilTownProfiles(shard,byContest){
  if(shard.year!==2005)return byContest;
  const source='https://vote.nccu.edu.tw/cec/vote4211.asp?pass1=O%3A88%3D8%3E%3A9%4088888';
  const fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'];
  const records=[
   [1,'东区',52581,1095,53676,89694],
   [2,'东区',20281,469,20750,38685],
   [3,'北区',13683,340,14023,24465],
   [4,'北区',46139,718,46857,74196]
  ];
  const out={...byContest};
  for(const [number,town,...values] of records){
   const id='2005-council:新竹市:regional:第'+number+'选举区';
   const current=byContest[id],d=shard.contests.find(x=>x.contest_id===id);
   if(!current||!d||current.town_profiles?.length||!Array.isArray(current.rows)||!current.rows.length)continue;
   const norm=t=>String(t??'').replaceAll('東','东').replaceAll('區','区');
   if(current.rows.some(r=>norm(r.town)!==town||!Number.isSafeInteger(r.votes)||r.votes<0))continue;
   const actualTown=current.rows[0].town;
   if(current.rows.some(r=>r.town!==actualTown))continue;
   const profile={town:actualTown,...Object.fromEntries(fields.map((f,i)=>[f,values[i]])),source_url:source,source_method:'NCCU district subtotal for a district contained in one administrative town'};
   if(fields.some(f=>profile[f]!==d[f])||profile.valid_votes!==current.rows.reduce((n,r)=>n+r.votes,0)||profile.valid_votes+profile.invalid_votes!==profile.ballots_cast||profile.ballots_cast>profile.registered_voters)continue;
   out[id]={...current,town_profiles:[profile],town_profile_source_url:source,town_profile_evidence:'NCCU district totals and existing geographic candidate returns reconciled; district subset, not whole town'};
  }
  return out;
 }
 // The 2002 CEC-derived Lienchiang town rows use a different column order.
 // Preserve the source rejection; accept only exact single-town district identity and four-field reconciliation.
 function merge2002LienchiangCouncilTownProfiles(shard,byContest){
  if(shard.year!==2002)return byContest;
  const source='https://github.com/MISNUK/CECDataSet/blob/master/data/2002_91年區域縣市議員選舉/VoteRegionProfile.csv';
  const sourceBlob='58c30998d981378ba1a2ccc47e15cbe06802e4bd';
  const raw=[[1,'南竿乡',2801,3923,49,2752],[2,'北竿乡',524,1426,48,476],[3,'莒光乡',415,647,4,411],[4,'东引乡',467,592,8,459]];
  const fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'],out={...byContest};
  const norm=t=>String(t??'').replaceAll('東','东').replaceAll('鄉','乡');
  for(const [n,town,ballots,registered,invalid,valid] of raw){
   const id='2002-council:连江县:regional:第'+n+'选举区',d=shard.contests.find(x=>x.contest_id===id),current=byContest[id];
   if(!d||!current||current.town_profiles?.length||!Array.isArray(current.rows)||!current.rows.length)continue;
   if(current.rows.some(r=>norm(r.town)!==town||r.town!==current.rows[0].town||!Number.isSafeInteger(r.votes)||r.votes<0))continue;
   const p={town:current.rows[0].town,valid_votes:valid,invalid_votes:invalid,ballots_cast:ballots,registered_voters:registered,source_url:source,source_blob_sha:sourceBlob,source_original_values:[ballots,registered,invalid,valid],source_method:'source column permutation, single-town district totals and candidate votes reconciled'};
   if(fields.some(f=>p[f]!==d[f])||p.valid_votes!==current.rows.reduce((s,r)=>s+r.votes,0)||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters)continue;
   out[id]={...current,town_profiles:[p],town_profile_source_url:source,town_profile_evidence:'CEC-derived mirror original column permutation; same-town district four-field and candidate total reconciliation'};
  }
  return out;
 }
 // NCCU 2002 Nantou district 3 original named township overview; do not swap candidate rows.
 function merge2002NantouCouncilTownProfiles(shard,byContest){
  if(shard.year!==2002)return byContest;
  const id='2002-council:南投县:regional:第3选举区',current=byContest[id],d=shard.contests.find(x=>x.contest_id===id);
  if(!current||!d||current.town_profiles?.length||!Array.isArray(current.rows)||!current.rows.length)return byContest;
  const source='https://vote.nccu.edu.tw/cec/vote21.asp?pass1=O%3A88%3AI%3E%3A8%408%3B8888';
  const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  const raw=[['集集镇',9131,5701,5636,65],['鱼池乡',13429,8402,8323,79],['水里乡',16606,10206,10110,96],['信义乡',6029,3741,3695,46]];
  const norm=t=>String(t??'').replaceAll('鎮','镇').replaceAll('魚','鱼').replaceAll('鄉','乡').replaceAll('義','义');
  const totals=new Map();
  for(const r of current.rows){
   if(!Number.isSafeInteger(r.votes)||r.votes<0)return byContest;
   totals.set(r.town,(totals.get(r.town)||0)+r.votes);
  }
  if(totals.size!==raw.length)return byContest;
  const profiles=[];
  for(const [town,...values] of raw){
   const matches=[...totals.keys()].filter(t=>norm(t)===town);
   if(matches.length!==1)return byContest;
   const p={town:matches[0],...Object.fromEntries(fields.map((f,i)=>[f,values[i]])),source_url:source,source_method:'NCCU district township overview'};
   if(p.valid_votes!==totals.get(p.town)||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters)return byContest;
   profiles.push(p);
  }
  if(fields.some(f=>profiles.reduce((n,p)=>n+p[f],0)!==d[f]))return byContest;
  return {...byContest,[id]:{...current,town_profiles:profiles,town_profile_source_url:source,town_profile_evidence:'NCCU named township profiles reconciled with candidate township votes and district four-field totals'}};
 }
 // 2005 indigenous candidate codes use the regional council elbase ordering.
 // Match original candidate vectors and code crosswalk; never infer geography from equal totals.
 function reconcile2005IndigenousTownCodes(shard,byContest,evidence){
  if(shard.year!==2005||evidence?.schemaVersion!==1||evidence.year!==2005||!Array.isArray(evidence.contests)||evidence.contests.length!==7||evidence.regional_elbase_blob!=='97b7e847a9a7dc3e9fc7b1a9d40126b4bd4e4137')return byContest;
  const fields=['valid_votes','invalid_votes','ballots_cast','registered_voters'],safe=n=>Number.isSafeInteger(n)&&n>=0;
  const expected=new Map([['2005-council:台北县:mountain:第12选举区',29],['2005-council:苗栗县:mountain:第8选举区',18],['2005-council:嘉义县:mountain:第7选举区',18],['2005-council:台北县:plains:第11选举区',29],['2005-council:苗栗县:plains:第7选举区',18],['2005-council:彰化县:plains:第9选举区',26],['2005-council:台中市:plains:第7选举区',8]]);
  if(new Set(evidence.contests.map(x=>x.contest_id)).size!==7||evidence.contests.some(x=>!expected.has(x.contest_id)))return byContest;
  const out={...byContest};
  for(const a of evidence.contests){
   const cur=byContest[a.contest_id],d=shard.contests.find(x=>x.contest_id===a.contest_id),ms=a.mappings;
   if(!cur||!d||cur.town_profiles?.length||!Array.isArray(ms)||ms.length!==expected.get(a.contest_id)||!a.profile_source_url||!a.candidate_source_url)continue;
   const oldTowns=new Set(cur.rows.map(r=>r.town)),byOld=new Map(ms.map(m=>[m.original_town,m]));
   if(oldTowns.size!==ms.length||byOld.size!==ms.length||new Set(ms.map(m=>m.town)).size!==ms.length||ms.some(m=>!oldTowns.has(m.original_town)||!oldTowns.has(m.town)))continue;
   const vectors=new Map(),targetNames=new Map(cur.rows.map(r=>[r.town,r.town_official]));
   let ok=true;
   for(const m of ms){
    const original=cur.rows.filter(r=>r.town===m.original_town),p=m.profile,ck=String(m.candidate_code).split(','),rk=String(m.regional_code).split(','),pk=String(m.profile_code).split(',');
    if(ck.length!==5||rk.length!==5||pk.length!==5||ck[0]!==rk[0]||ck[1]!==rk[1]||ck[3]!==rk[3]||ck[0]!==pk[0]||ck[1]!==pk[1]||ck[2]!==pk[2]||[ck,rk,pk].some(k=>k[4]!=='0000')||!safe(m.regional_elbase_line)||!safe(m.profile_elprof_line)||!p||!fields.every(f=>safe(p[f]))||p.valid_votes+p.invalid_votes!==p.ballots_cast||p.ballots_cast>p.registered_voters||original.some(r=>r.town_official!==m.original_town_official)||targetNames.get(m.town)!==m.town_official||!Array.isArray(m.candidate_rows)||m.candidate_rows.length!==original.length){ok=false;break}
    const v=new Map(m.candidate_rows.map(x=>[Number(x.ballot_number),x.votes]));
    if(v.size!==original.length||original.some(r=>v.get(Number(r.ballot_number))!==r.votes)||original.reduce((s,r)=>s+r.votes,0)!==p.valid_votes){ok=false;break}
    vectors.set(m.town,v);
   }
   if(!ok||new Set(ms.map(m=>m.candidate_code)).size!==ms.length||new Set(ms.map(m=>m.regional_code)).size!==ms.length||new Set(ms.map(m=>m.profile_code)).size!==ms.length||fields.some(f=>!safe(d[f])||ms.reduce((s,m)=>s+m.profile[f],0)!==d[f]))continue;
   const rows=cur.rows.map(r=>{const m=byOld.get(r.town);return {...r,town:m.town,town_official:m.town_official,source_original_town:r.town,source_original_town_official:r.town_official,source_candidate_code:m.candidate_code,source_regional_code:m.regional_code,geographic_reconciliation:'regional_elbase_code_crosswalk'}});
   const profiles=ms.map(m=>({town:m.town,town_official:m.town_official,...m.profile,source_url:a.profile_source_url,source_blob_sha:a.source_blobs.elprof,source_line:m.profile_elprof_line,source_profile_code:m.profile_code,regional_elbase_url:evidence.regional_elbase_url,regional_elbase_line:m.regional_elbase_line}));
   if(new Set(rows.map(r=>JSON.stringify([r.candidacy_id,r.town]))).size!==rows.length||profiles.some(p=>p.valid_votes!==rows.filter(r=>r.town===p.town).reduce((s,r)=>s+r.votes,0)))continue;
   out[a.contest_id]={...cur,rows,town_profiles:profiles,town_profile_source_url:a.profile_source_url,town_profile_evidence:'Original regional elbase code crosswalk; source candidate vectors and all four district totals reconciled',geographic_reconciliation_source:evidence.regional_elbase_url};
  }
  return out;
 }
 // Bind named NCCU profiles to exact candidate vectors. Changes of geography
 // also require every independently labelled candidate detail table.
 function mergeNccuCouncilTownVerification(shard,byContest,evidence){
  if(![1998,2002].includes(shard.year)||evidence?.schemaVersion!==1||!Array.isArray(evidence.contests))return byContest;
  const fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],safe=n=>Number.isSafeInteger(n)&&n>=0;
  const source=s=>/^https:\/\/vote\.nccu\.edu\.tw\/cec\/vote(?:21|213|314)\.asp\?pass1=/.test(s?.url||'')&&/^[a-f0-9]{64}$/.test(s.sha256||'');
  const vector=rr=>rr.map(r=>[Number(r.ballot_number),r.name,r.votes]).sort((a,b)=>a[0]-b[0]);
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),out={...byContest};
  const records=evidence.contests.filter(a=>a.year===shard.year),counts=new Map();
  for(const a of records)counts.set(a.contest_id,(counts.get(a.contest_id)||0)+1);
  for(const a of records){
   const cur=byContest[a.contest_id],d=shard.contests.find(d=>d.contest_id===a.contest_id),ms=a.mappings;
   if(!cur||!d||cur.town_profiles?.length||counts.get(a.contest_id)!==1||!source(a.profile_source)||!Array.isArray(ms)||!ms.length)continue;
   const towns=new Map(cur.rows.map(r=>[r.town,r.town_official])),old=new Map(ms.map(m=>[m.original_town,m]));
   if(ms.length!==towns.size||old.size!==towns.size||new Set(ms.map(m=>m.town)).size!==towns.size)continue;
   if(ms.some(m=>!towns.has(m.original_town)||towns.get(m.original_town)!==m.original_town_official||!towns.has(m.town)||towns.get(m.town)!==m.town_official||!same(vector(cur.rows.filter(r=>r.town===m.original_town)),m.candidate_rows)||!m.profile||m.profile.town!==m.town||m.profile.town_official!==m.town_official||!fs.every(f=>safe(m.profile[f]))||m.profile.ballots_cast>m.profile.registered_voters||m.profile.ballots_cast!==m.profile.valid_votes+m.profile.invalid_votes||m.candidate_rows.reduce((s,r)=>s+r[2],0)!==m.profile.valid_votes))continue;
   if(fs.some(f=>!safe(d[f])||d[f]!==a.district_profile?.[f]||ms.reduce((s,m)=>s+m.profile[f],0)!==d[f]))continue;
   const changed=ms.filter(m=>m.original_town!==m.town).length;
   if(changed!==a.changed_towns)continue;
   if(changed){
    const numbers=[...new Set(cur.rows.map(r=>Number(r.ballot_number)))],ss=a.candidate_sources;
    if(!Array.isArray(ss)||ss.length!==numbers.length||ss.some(s=>!source(s)||!Array.isArray(s.rows)||s.rows.length!==towns.size))continue;
    const independentlyNamed=ss.flatMap(s=>s.rows),expected=ms.flatMap(m=>m.candidate_rows.map(([number,name,votes])=>[m.town,number,name,votes]));
    const order=(a,b)=>a[0].localeCompare(b[0])||a[1]-b[1];
    if(!same(independentlyNamed.map(r=>[r.town,r.number,r.name,r.votes]).sort(order),expected.sort(order)))continue;
   }
   const rows=cur.rows.map(r=>{const m=old.get(r.town);return {...r,town:m.town,town_official:m.town_official,...(changed?{source_original_town:r.town,source_original_town_official:r.town_official,geographic_reconciliation:'NCCU_complete_candidate_vectors'}:{})}});
   const profiles=ms.map(m=>({...m.profile,source_url:a.profile_source.url,source_sha256:a.profile_source.sha256}));
   out[a.contest_id]={...cur,rows,town_profiles:profiles,town_profile_source_url:a.profile_source.url,town_profile_evidence:'NCCU named township original, candidate vectors and four-field district totals reconciled',town_verification_report:'sources/history-council-nccu-town-verification-20261201.json'};
  }
  return out;
 }
 function mergeConflictTownProfiles(shard,byContest){
 const rules={
  1998:{id:'1998-council:新竹县:mountain:第11选举区',source:'https://github.com/MISNUK/CECDataSet/blob/master/data/1998_87年山地原住民縣市議員選舉/VoteRegionProfile.csv',blob:'c464db3f8776fa5877fd1c2edb561d88bba5a2cb',district:[4018,2900,2827,73],rows:[['竹东镇',951,438,430,8],['芎林乡',54,23,21,2],['北埔乡',15,11,11,0],['宝山乡',6,7,5,2],['峨眉乡',1,1,1,0],['五峰乡',2991,2420,2359,61]],withheld:['宝山乡']},
  2002:{id:'2002-council:台北县:regional:第10选举区',source:'https://github.com/MISNUK/CECDataSet/blob/master/data/2002_91年區域縣市議員選舉/VoteRegionProfile.csv',blob:'58c30998d981378ba1a2ccc47e15cbe06802e4bd',district:[227486,92788,91663,1125],rows:[['新店市',200011,76009,75275,734],['深坑乡',14658,7017,6862,155],['石碇乡',5923,4479,4372,107],['坪林乡',4923,4390,4279,111],['乌来乡',1971,893,875,18]],withheld:[]}
 };
 const rule=rules[shard.year];if(!rule)return byContest;
 const d=shard.contests.find(c=>c.contest_id===rule.id),current=byContest[rule.id],fs=['registered_voters','ballots_cast','valid_votes','invalid_votes'],good=n=>Number.isSafeInteger(n)&&n>=0;
 if(!d||!current||current.town_profiles?.length||!Array.isArray(current.rows)||!current.rows.length||fs.some((f,i)=>d[f]!==rule.district[i]))return byContest;
 const totals=new Map();
 for(const row of current.rows){if(!good(row.votes))return byContest;totals.set(row.town,(totals.get(row.town)||0)+row.votes);}
 if(totals.size!==rule.rows.length||rule.rows.some(([town,registered,ballots,valid,invalid])=>!totals.has(town)||!([registered,ballots,valid,invalid].every(good))||totals.get(town)!==valid||ballots!==valid+invalid||(!rule.withheld.includes(town)&&ballots>registered)))return byContest;
 // Only accept fields that reconcile to the currently accepted district results.
 if([1,2,3].some(i=>rule.rows.reduce((n,row)=>n+row[i+1],0)!==rule.district[i]))return byContest;
 if(rule.rows.reduce((n,row)=>n+row[1],0)!==rule.district[0])return byContest;
 const profiles=rule.rows.map(([town,registered,ballots,valid,invalid])=>({town,registered_voters:rule.withheld.includes(town)?null:registered,ballots_cast:ballots,valid_votes:valid,invalid_votes:invalid,source_url:rule.source,source_blob_sha:rule.blob,source_conflict:shard.year===1998,source_reported_registered_voters:registered,source_method:shard.year===2002?'Official original overview corroborates complete township electorate totals; other county source conflicts retained':'field-level reconciliation; disputed electorate counts withheld; district source conflict retained',...(shard.year===2002?{registered_voters_corroboration_url:'https://web.cec.gov.tw/api/file/1aa98edc-41f1-4705-8e8d-46716a79fa9c.pdf',registered_voters_report:'reports/2002-taipei-district10-original-electorate-20261201.json'}:{})}));
 return {...byContest,[rule.id]:{...current,town_profiles:profiles,town_profile_source_url:rule.source,town_profile_evidence:'Field-level cross-check of candidate totals and accepted district vote totals; not a resolution of source conflicts'}};
}
 function merge2002TaipeiAdjudicatedProfiles(shard,byContest,proof){
  if(shard.year!==2002||proof?.county!=='台北县'||proof?.countyCandidateCount!==167)return byContest;
  const source=proof.districts?.find(d=>d.district===3),d=shard.contests.find(d=>d.contest_id===source?.contestId),a=byContest[source?.contestId];
  const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  if(!source||!d||!a||!Array.isArray(a.rows)||a.town_profiles?.length||JSON.stringify(source.acceptedProfile)!==JSON.stringify([163865,62260,61511,749])||fields.some((f,i)=>d[f]!==source.acceptedProfile[i]))return byContest;
  const norm=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null)).Converter({from:'t',to:'cn'});
  const prefix=source.sourceCandidates?.[0]?.[0],url=source.profileSource?.url;
  if(!prefix||!url?.startsWith('https://vote.nccu.edu.tw/cec/vote21.asp?')||!/^[0-9a-f]{64}$/.test(source.profileSource.sha256||''))return byContest;
  const totals=new Map();for(const r of a.rows){if(!Number.isSafeInteger(r.votes)||r.votes<0)return byContest;totals.set(r.town,(totals.get(r.town)||0)+r.votes)}
  const profiles=[];
  for(const row of source.profileSource.rows){
   if(row.length!==6||!row[0].startsWith(prefix)||row.slice(1,5).some(v=>!/^\d+$/.test(v)))return byContest;
   const town=norm(row[0].slice(prefix.length)),values=row.slice(1,5).map(Number);
   if(!totals.has(town)||totals.get(town)!==values[2]||values[1]!==values[2]+values[3]||values[1]>values[0])return byContest;
   profiles.push({town,...Object.fromEntries(fields.map((f,i)=>[f,values[i]])),source_url:url,source_sha256:source.profileSource.sha256,source_report:'sources/history-2002-taipei-nccu-adjudication-20261201.json',source_method:'NCCU named township and district overview agree; detailed records take priority over conflicting paper overview',source_conflict:false});
  }
  if(new Set(profiles.map(p=>p.town)).size!==totals.size||profiles.length!==totals.size||fields.some(f=>profiles.reduce((n,p)=>n+p[f],0)!==d[f]))return byContest;
  return {...byContest,[source.contestId]:{...a,town_profiles:profiles,town_profile_source_url:url,town_profile_evidence:'NCCU named township and district overview independently parsed and reconciled to candidate totals; rejected paper values retained in adjudication report'}};
 }
 // Build a town layer only from fully reconciled contest returns.
 function councilTownViewData(shard,archive={},normalize=String){
  const norm=v=>normalize(String(v??'')).trim(),identity=v=>({plainsIndigenous:'plains',mountainIndigenous:'mountain'}[v]||v),safe=n=>Number.isSafeInteger(n)&&n>=0;
  const ids=new Set((shard.elections||[]).filter(e=>e.office==='council').map(e=>e.election_id));
  const members=new Map(),raw=new Map(),groups=new Map(),blocked=new Set(),blockedCounty=new Set(),profiles={},rows=[],districtRows=[],districtProfiles={};
  for(const c of shard.candidacies||[]){const a=members.get(c.contest_id)||[];a.push(c);members.set(c.contest_id,a)}
  if(shard.year===2026)for(const row of shard.rows||[]){if(row.type!=='council'||row.level!=='town'||!row.candidateId)continue;const a=raw.get(row.candidateId)||[];a.push(row);raw.set(row.candidateId,a)}
  for(const d of (shard.contests||[]).filter(c=>ids.has(c.election_id))){
   const county=norm(d.county_name),electorate=identity(d.electorate),district=norm(d.district_name),prefix=county+'|'+electorate;
   const cs=members.get(d.contest_id)||[],item=archive[d.contest_id],byId=new Map(cs.map(c=>[c.candidacy_id,c]));
   const values=item?.rows||(shard.year===2026?cs.flatMap(c=>(raw.get(c.candidacy_id)||[]).map(row=>({candidacy_id:c.candidacy_id,ballot_number:row.number,town:row.town,votes:row.votes}))):[]);
   const townsById=new Map(),sums=new Map(),keys=new Set(),part=[];
   let ok=cs.length>0&&safe(d.valid_votes)&&values.length>0;
   for(const v of values){
    const c=byId.get(v.candidacy_id),town=norm(v.town),key=JSON.stringify([v.candidacy_id,town]);
    if(!c||!town||!safe(v.votes)||String(c.ballot_number)!==String(v.ballot_number)||keys.has(key)){ok=false;break}
    keys.add(key);const set=townsById.get(c.candidacy_id)||new Set();set.add(town);townsById.set(c.candidacy_id,set);sums.set(c.candidacy_id,(sums.get(c.candidacy_id)||0)+v.votes);
    part.push({type:'council',level:'town',county,town,district,electorate,number:String(c.ballot_number),name:String(c.candidate_name||c.candidate_name_official||''),party:norm(c.party_name),gender:norm(c.gender),incumbent:c.incumbent_at_election,elected:c.elected_official===true,votes:v.votes,contest_id:d.contest_id,candidacy_id:c.candidacy_id,election_date:d.election_date,source_url:item?.source_url||d.source_url||''});
   }
   const signatures=new Set([...townsById.values()].map(t=>JSON.stringify([...t].sort())));
   ok=ok&&signatures.size===1&&cs.every(c=>sums.has(c.candidacy_id)&&sums.get(c.candidacy_id)===c.votes)&&part.reduce((n,v)=>n+v.votes,0)===d.valid_votes;
   if(!ok){
    const scope=(d.scope_names||[]).map(norm);
    if(shard.year!==2026&&scope.length&&scope.every(t=>/^[^、，,（）()；;\s]+[鄉乡鎮镇市區区]$/.test(t)&&!t.includes('全县')&&!t.includes('全市')&&!t.includes('全縣')))for(const town of scope)blocked.add(prefix+'|'+town);
    else blockedCounty.add(prefix);
    continue;
   }
   for(const town of new Set(part.map(v=>v.town))){
    const k=prefix+'|'+town,local=part.filter(v=>v.town===town),valid=local.reduce((n,v)=>n+v.votes,0),p=item?.town_profiles?.find(p=>norm(p.town)===town);
    const profile={valid_votes:valid,registered_voters:null,ballots_cast:null,invalid_votes:null};
    if(p&&p.valid_votes===valid){
     for(const field of ['registered_voters','ballots_cast','invalid_votes'])if(safe(p[field]))profile[field]=p[field];
     if(profile.ballots_cast!==null&&profile.invalid_votes!==null&&profile.ballots_cast!==valid+profile.invalid_votes){profile.ballots_cast=null;profile.invalid_votes=null}
     if(profile.registered_voters!==null&&(profile.registered_voters<valid||profile.ballots_cast!==null&&profile.registered_voters<profile.ballots_cast))profile.registered_voters=null;
    }
    districtRows.push(...local);districtProfiles[k+'|'+district]={...profile,county,electorate,town,district,contest_id:d.contest_id};
    const g=groups.get(k)||{county,electorate,town,parts:[],profiles:[]};g.parts.push(...local);g.profiles.push(profile);groups.set(k,g);
   }
  }
  for(const [k,g] of groups){
   if(blocked.has(k)||blockedCounty.has(g.county+'|'+g.electorate))continue;
   rows.push(...g.parts);const p={county:g.county,town:g.town,electorate:g.electorate};
   for(const field of ['valid_votes','registered_voters','ballots_cast','invalid_votes'])p[field]=g.profiles.every(q=>safe(q[field]))?g.profiles.reduce((n,q)=>n+q[field],0):null;
   profiles[k]=p;
  }
  return {rows,profiles,districtRows,districtProfiles,blocked:[...blocked],blockedCounty:[...blockedCounty]};
 }
 // Add only profiles from a contemporaneous official table that still matches
 // every current ballot-number/town row and all four original district totals.
 function reconcile2026CouncilTownProfiles(shard,supplement){
  const source='https://web.cec.gov.tw/api/file/26d9e38c-3ef8-4fda-bafb-7b6860d2ccc0.pdf';
  if(shard.year!==2026||supplement?.year!==2026||supplement.schemaVersion!==1||supplement.source_url!==source||
    supplement.result_status!=='provisional'||!Array.isArray(supplement.contests))return {};
  const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],safe=n=>Number.isSafeInteger(n)&&n>=0;
  const key=t=>String(t??'').trim().replaceAll('區','区');
  const staged=councilTownViewData(shard),rowsById=new Map(),out={},counts=new Map();
  for(const r of staged.districtRows){const list=rowsById.get(r.contest_id)||[];list.push(r);rowsById.set(r.contest_id,list)}
  for(const item of supplement.contests)counts.set(item?.contest_id,(counts.get(item?.contest_id)||0)+1);
  for(const item of supplement.contests){
   const id=item?.contest_id,d=shard.contests.find(c=>c.contest_id===id&&c.county_name==='新北市'&&c.election_id==='2026-council');
   const rows=rowsById.get(id),profiles=item?.town_profiles;
   if(!d||counts.get(id)!==1||!rows?.length||!Array.isArray(profiles)||!profiles.length)continue;
   const towns=new Map();
   for(const r of rows){const k=key(r.town),local=towns.get(k)||[];local.push(r);towns.set(k,local)}
   const seen=new Set(),verified=[];
   for(const p of profiles){
    const k=key(p?.town),actual=towns.get(k);
    if(!actual||seen.has(k)||!fields.every(f=>safe(p[f]))||p.valid_votes+p.invalid_votes!==p.ballots_cast||
      p.ballots_cast>p.registered_voters||!Array.isArray(p.numbered_votes)||p.numbered_votes.length!==actual.length||
      p.numbered_votes.some(pair=>!Array.isArray(pair)||pair.length!==2||!safe(pair[0])||pair[0]===0||!safe(pair[1]))||
      !Number.isInteger(p.source_page)||p.source_page<3||p.source_page>29)break;
    const votes=new Map(p.numbered_votes.map(([number,n])=>[String(number),n]));
    if(votes.size!==actual.length||actual.some(r=>votes.get(r.number)!==r.votes)||actual.reduce((n,r)=>n+r.votes,0)!==p.valid_votes)break;
    seen.add(k);
    verified.push({town:actual[0].town,...Object.fromEntries(fields.map(f=>[f,p[f]])),source_url:source+'#page='+p.source_page});
   }
   if(verified.length!==profiles.length||seen.size!==towns.size||fields.some(f=>!safe(d[f])||verified.reduce((n,p)=>n+p[f],0)!==d[f]))continue;
   out[id]={rows:rows.map(r=>({...r,ballot_number:r.number})),town_profiles:verified,source_url:source,town_profile_source_url:source,geographic_method:'reconciled_snapshot'};
  }
  return out;
 }
 // The Kaohsiung source supplies turnout, never new or replacement candidate votes.
 const kaohsiungTownSource='sources/election-2026/results-staging/kaohsiung-council-town-table2-2-reviewed-20261203.json';
 function reconcile2026KaohsiungCouncilTownProfiles(shard,doc){
  const table='https://web.cec.gov.tw/api/file/0f411348-fe8f-4064-a5c8-128941bbebdf.pdf';
  const overview='https://web.cec.gov.tw/api/file/643e3894-b35e-408a-bceb-1b127bcdcdb0.pdf';
  const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  if(shard.year!==2026||doc?.schemaVersion!==1||doc.year!==2026||doc.county!=='高雄市'||doc.office!=='council'||
   doc.publication!=='provisional'||doc.source_url!==table||doc.check_source_url!==overview||
   doc.source_sha256!=='156c5305a092b2664e3298f552f43f1dd42d8563acd08445b64798a912b6d9d2'||
   JSON.stringify(doc.fields)!==JSON.stringify(fields)||!Array.isArray(doc.records))return {};
  const pages=[[3],[4],[6],[8],[10],[11],[13],[15],[17],[19],[21],[22,23],[24],[25],[26]];
  const safe=n=>Number.isSafeInteger(n)&&n>=0, contests=new Map(), current=new Map(), out={};
  for(const p of doc.records){
   const group=contests.get(p?.contest_id)||[];group.push(p);contests.set(p?.contest_id,group);
  }
  for(const r of councilTownViewData(shard).districtRows){
   if(r.county!=='高雄市')continue;
   const group=current.get(r.contest_id)||[];group.push(r);current.set(r.contest_id,group);
  }
  for(const d of shard.contests){
   if(d.election_id!=='2026-council'||d.county_name!=='高雄市')continue;
   const id=d.contest_id, match=/^council:64000:(0[1-9]|1[0-5])$/.exec(id);
   const records=contests.get(id), rows=current.get(id);
   if(!match||!records?.length||!rows?.length||!fields.every(f=>safe(d[f])))continue;
   const valid=new Map();for(const row of rows)valid.set(row.town,(valid.get(row.town)||0)+row.votes);
   if(records.length!==valid.size)continue;
   const used=new Set(),profiles=[],sameScope=match[1]==='07'||match[1]==='09';
   for(const row of records){
    const {town,page,counts:v}=row;
    if(!valid.has(town)||used.has(town)||!pages[Number(match[1])-1].includes(page)||!Array.isArray(v)||v.length!==4||!v.every(safe)||
      v[2]!==valid.get(town)||v[2]+v[3]!==v[1]||v[1]>v[0])break;
    // These two regional districts are entire, single administrative areas.
    // Use the already published same-scope district counts, not a copied dataset.
    if(sameScope&&(records.length!==1||d.electorate!=='regional'||d.scope_names?.length!==1||d.scope_names[0]!==town||
       d.turnout_source?.url!==overview||d.turnout_source?.page!==2||fields.some((f,i)=>d[f]!==v[i])))break;
    used.add(town);
    profiles.push({town,registered_voters:sameScope?d.registered_voters:v[0],ballots_cast:sameScope?d.ballots_cast:v[1],
     valid_votes:valid.get(town),invalid_votes:sameScope?d.invalid_votes:v[3],source_url:sameScope?overview+'#page=2':table+'#page='+page});
   }
   if(profiles.length!==valid.size||fields.some(f=>profiles.reduce((n,p)=>n+p[f],0)!==d[f]))continue;
   out[id]={rows:rows.map(r=>({...r,ballot_number:r.number})),town_profiles:profiles,
    town_profile_source_url:sameScope?overview+'#page=2':table,geographic_method:sameScope?'contained_town_scope_identity':'reconciled_snapshot'};
  }
  return out;
 }
 // The government gazette maps these three Tainan regional districts to
 // whole administrative areas. Reuse their existing district turnout.
 function reconcile2026TainanCouncilTownIdentity(shard,overview){
  const source='https://vote.cec.gov.tw/2026-local/zh-TW/ST/67000000000000000.html';
  const boundary='https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032154/ch02/type3/gov15/num2/Eg.htm';
  const scopes=new Map([['06','安南区'],['07','永康区'],['10','东区']]);
  const kind='official_cec_election_overview';
  if(shard.year!==2026||shard.publicationStatus!=='provisional'||overview?.source?.kind!==kind||
    overview.source.url!==source||overview.source.pendingOfficialTable!==false||!Array.isArray(overview.records))return {};
  const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'],out={};
  const rows=councilTownViewData(shard).districtRows;
  for(const [district,town] of scopes){
   const id='council:67000:'+district;
   const d=shard.contests.find(c=>c.contest_id===id&&c.election_id==='2026-council'&&c.county_name==='台南市');
   if(!d||d.electorate!=='regional'||d.scope_names?.length!==1||d.scope_names[0]!==town||
     d.turnout_source?.kind!==kind||d.turnout_source.url!==source||d.turnout_source.pendingOfficialTable!==false)continue;
   const proof=overview.records.filter(p=>p?.contest_id===id);
   const local=rows.filter(r=>r.contest_id===id);
   if(proof.length!==1||!local.length||local.some(r=>r.town!==town)||fields.some(f=>!Number.isSafeInteger(d[f])||d[f]<0||d[f]!==proof[0][f])||
     d.valid_votes+d.invalid_votes!==d.ballots_cast||d.ballots_cast>d.registered_voters)continue;
   out[id]={rows:local.map(r=>({...r,ballot_number:r.number})),town_profiles:[{town,...Object.fromEntries(fields.map(f=>[f,d[f]])),source_url:source}],
    town_profile_source_url:source,boundary_source_url:boundary,geographic_method:'contained_town_scope_identity'};
  }
  return out;
 }
 // The ST source provides turnout for the exact contest/town intersection.
 // It never replaces the published candidate detail or certifies the result.
 function reconcile2026CouncilST(shard,doc){
  const rootUrl='https://vote.cec.gov.tw/2026-local/';
  const fields=['registered_voters','ballots_cast','valid_votes','invalid_votes'];
  if(shard.year!==2026||shard.publicationStatus!=='provisional'||doc?.year!==2026||![1,2].includes(doc.schemaVersion)||
    doc.publication!=='provisional'||doc.source_index!==rootUrl+'assets/def/tree-compiled.2026-local.min.json'||
    JSON.stringify(doc.fields)!==JSON.stringify(fields)||!Array.isArray(doc.records))return {};
  const scopes={'10007':['彰化县','彰化縣 縣議員選舉',10],'67000':['台南市','臺南市 直轄市議員選舉',13]};
  const isCounts=v=>Array.isArray(v)&&v.length===4&&v.every(n=>Number.isSafeInteger(n)&&n>=0)&&v[1]<=v[0]&&v[2]+v[3]===v[1];
  const convert=(root.OpenCC||(typeof module!=='undefined'&&module.exports?require('./assets/opencc.js'):null)).Converter({from:'t',to:'cn'});
  const expanded=doc.schemaVersion===2, countyProofs=new Map();
  const boundary='https://gazette.nat.gov.tw/EG_FileManager/eguploadpub/eg032154/ch02/type3/gov15/num2/Eg.htm';
  if(expanded){
   if(!Array.isArray(doc.county_overviews)||doc.boundary_source!==boundary)return {};
   for(const p of doc.county_overviews)if(p?.code)countyProofs.set(p.code,countyProofs.has(p.code)?null:p);
  }
  const out={},records=new Map(),byContest=new Map();
  for(const r of doc.records)if(r?.contest_id)records.set(r.contest_id,records.has(r.contest_id)?null:r);
  for(const row of councilTownViewData(shard,{},convert).districtRows){
   const rows=byContest.get(row.contest_id)||[];rows.push(row);byContest.set(row.contest_id,rows);
  }
  for(const d of shard.contests){
   const m=/^council:([0-9]{5}):([0-9]{2})$/.exec(d.contest_id);
   if(!m||d.election_id!=='2026-council')continue;
   const [,code,num]=m,r=records.get(d.contest_id),rows=byContest.get(d.contest_id);
   if(!r||!rows?.length||Number(num)<1)continue;
   const suffix={regional:'',plains:'(平地原住民)',mountain:'(山地原住民)'}[d.electorate];
   const url=rootUrl+'zh-TW/ST/'+code+num+'0000000000.html';
   const countyUrl=rootUrl+'zh-TW/ST/'+code+'000000000000.html';
   let title;
   if(expanded){
    if(Object.hasOwn(scopes,code)||['64000','65000'].includes(code))continue;
    const p=countyProofs.get(code),match=/^(\S+) (直轄市議員選舉|縣議員選舉|市議員選舉) 選舉概況$/.exec(p?.title??'');
    const councilType=/^6/.test(code)?'直轄市議員選舉':d.county_name.endsWith('县')?'縣議員選舉':'市議員選舉';
    const district=p?.districts?.[num];
    if(!match||convert(match[1])!==d.county_name||match[2]!==councilType||p.url!==countyUrl||
     !/^[a-f0-9]{64}$/.test(p.sha256||'')||!isCounts(district)||fields.some((f,i)=>d[f]!==district[i]))continue;
    title=match[1]+' '+match[2];
   }else{
    if(!Object.hasOwn(scopes,code))continue;
    const [county,officialTitle,last]=scopes[code];
    if(Number(num)>last||d.county_name!==county||(code==='67000'&&['06','07','10'].includes(num))||
     d.turnout_source?.kind!=='official_cec_election_overview'||d.turnout_source.url!==countyUrl)continue;
    title=officialTitle;
   }
   if(suffix===undefined||r.title!==title+' 第'+Number(num)+'選舉區'+suffix+' 選舉概況'||r.url!==url||
     !/^[a-f0-9]{64}$/.test(r.sha256||'')||!isCounts(r.district)||fields.some((f,i)=>d[f]!==r.district[i])||
     !r.towns||typeof r.towns!=='object'||Array.isArray(r.towns))continue;
   const valid=new Map(),profiles=[],used=new Set();
   for(const row of rows)valid.set(row.town,(valid.get(row.town)||0)+row.votes);
   const towns=Object.entries(r.towns);
   if(towns.length!==valid.size)continue;
   const whole=expanded&&towns.length===1&&d.electorate==='regional'&&d.scope_names?.length===1&&
     doc.whole_towns?.[d.contest_id]===d.scope_names[0]&&convert(towns[0][0]).trim()===d.scope_names[0];
   for(const [label,v] of towns){
    const town=convert(label).trim();
    if(used.has(town)||!valid.has(town)||!isCounts(v)||valid.get(town)!==v[2])break;
    used.add(town);
    profiles.push({town,...Object.fromEntries(fields.map((f,i)=>[f,whole?d[f]:v[i]])),source_url:url,source_sha256:r.sha256});
   }
   if(profiles.length!==valid.size||fields.some(f=>profiles.reduce((n,p)=>n+p[f],0)!==d[f]))continue;
   out[d.contest_id]={rows:rows.map(r=>({...r,ballot_number:r.number})),town_profiles:profiles,
    town_profile_source_url:url,...(expanded?{town_profile_total_source_url:countyUrl}:{}),
    ...(whole?{boundary_source_url:boundary}:{}),geographic_method:whole?'contained_town_scope_identity':'reconciled_snapshot'};
  }
  return out;
 }
 // 2026 uses its already validated official-result snapshot, not a second vote archive.
 function councilTownDetail2026(shard,id){
  if(shard.year!==2026)return {};
  const contest=shard.contests.find(d=>d.contest_id===id&&shard.elections.some(e=>e.election_id===d.election_id&&e.office==='council'));
  if(!contest)return {};
  const archive=shard.councilTownArchive2026||{};
  const data=shard.councilTownData||councilTownViewData(shard,archive,v=>String(v??''));
  const rows=data.districtRows.filter(r=>r.contest_id===id);
  if(!rows.length)return {};
  const supplementary=Object.entries(shard.provenance||{}).filter(([key])=>key.startsWith('taiwanVotesCouncilTown')).flatMap(([,v])=>v.added||[]).find(x=>x.contest_id===id);
  const single=new Set(rows.map(r=>r.town)).size===1&&!supplementary;
  const election=shard.elections.find(e=>e.election_id===contest.election_id);
  return {[id]:{rows:rows.map(r=>({...r,ballot_number:r.number})),town_profiles:Object.values(data.districtProfiles).filter(p=>p.contest_id===id&&[p.registered_voters,p.ballots_cast,p.invalid_votes].some(Number.isSafeInteger)),source_url:archive[id]?.source_url||supplementary?.source_url||contest.source_url||election?.source_url,town_profile_source_url:archive[id]?.town_profile_source_url,geographic_method:archive[id]?.geographic_method||(single?'contained_town_scope_identity':'reconciled_snapshot')}};
 }
 const councilTownCache=new Map();
 async function loadCouncilTownArchive(shard,fetcher=root.fetch){
  if(shard.year!==2026&&!councilTownYears.has(shard.year))return {};
  // Cache by fetcher and exact shard identity to avoid mixing test fixtures,
  // changed candidate rosters or the two constituent years of an election cycle.
  let cache=councilTownCache.get(fetcher);
  if(!cache){cache=new WeakMap();councilTownCache.set(fetcher,cache)}
  if(cache.has(shard))return cache.get(shard);
  const request=(async()=>{
   if(shard.year===2026){
    const load2026=async(path,verify)=>{try{const r=await fetcher(path);return r.ok?verify(shard,await r.json()):{}}catch(e){return {}}};
    const [newTaipei,kaohsiung,tainan,st,remainingST]=await Promise.all([
     load2026('sources/history-council-town-profiles-2026-new-taipei.json?v=20261203-newtaipei1',reconcile2026CouncilTownProfiles),
     load2026(kaohsiungTownSource+'?v=20261203-kaohsiung1',reconcile2026KaohsiungCouncilTownProfiles),
     load2026('sources/election-2026/results-staging/tainan-council-overview-20261129.json',reconcile2026TainanCouncilTownIdentity),
     load2026('sources/election-2026/results-staging/council-town-st-20261204.json?v=1',reconcile2026CouncilST),
     load2026('sources/election-2026/results-staging/council-town-st-remaining-20261204.json?v=1',reconcile2026CouncilST)
    ]);
    return {...remainingST,...st,...newTaipei,...kaohsiung,...tainan};
   }
   if(shard.year===1994){
    const [a,b]=await Promise.all(['sources/history-1994-municipal-council-town.json','sources/history-1994-single-town-council.json'].map(async path=>{
     const response=await fetcher(path+'?v=20261130-3');
     if(!response.ok)throw Error('1994议员乡镇明细 HTTP '+response.status);
     return response.json();
    }));
    return validateCouncilTownArchive(shard,assemble1994CouncilTownArchive(shard,a,b));
   }
   const response=await fetcher('assets/history-council-town-'+shard.year+'.json?v='+(shard.year===2002?'20261201-adjudicated2':'20261130-1'));
   if(!response.ok)throw Error('议员乡镇明细 HTTP '+response.status);
   let byContest=validateCouncilTownArchive(shard,await response.json());
   if(councilTownProfileYears.has(shard.year)){
    try{const p=await fetcher('sources/history-council-town-profiles-'+shard.year+'.json?v=20261201-5');if(p.ok)byContest=mergeCouncilTownProfiles(shard,byContest,await p.json())}catch(e){/* retain validated vote rows when supplemental statistics cannot be read */}
   }
   byContest=merge2002LienchiangCouncilTownProfiles(shard,byContest);
   byContest=merge2002NantouCouncilTownProfiles(shard,byContest);
   byContest=merge2006KaohsiungCouncilTownProfiles(shard,byContest);
   byContest=merge2005HsinchuCouncilTownProfiles(shard,byContest);
   if([1998,2002].includes(shard.year)){try{const p=await fetcher('sources/history-council-nccu-town-verification-20261201.json?v=20261201-1');if(p.ok)byContest=mergeNccuCouncilTownVerification(shard,byContest,await p.json())}catch(e){/* retain original vote archive if evidence cannot be checked */}}
   if(shard.year===2005){try{const p=await fetcher('sources/history-2005-indigenous-town-code-reconciliation.json?v=20261201-1');if(p.ok)byContest=reconcile2005IndigenousTownCodes(shard,byContest,await p.json())}catch(e){/* retain original archive if evidence is unavailable */}}
   byContest=mergeConflictTownProfiles(shard,byContest);
   if(shard.year===2002){try{const p=await fetcher('sources/history-2002-taipei-nccu-adjudication-20261201.json?v=1');if(p.ok)byContest=merge2002TaipeiAdjudicatedProfiles(shard,byContest,await p.json())}catch(e){/* conflicting earlier profile remains absent if adjudication evidence is unavailable */}}
   // The 2005/2006 and 2009/2010 combined cycles contain two actual elections.
   // Validate each archive with its own election year before joining the IDs.
   const earlier=(shard.cycleYears||[]).filter(y=>y!==shard.year&&councilTownYears.has(y));
   for(const y of earlier){try{Object.assign(byContest,await loadCouncilTownArchive({...shard,year:y,cycleYears:undefined},fetcher))}catch(e){/* unavailable earlier archive stays incomplete */}}
   return byContest;
  })().catch(e=>{cache.delete(shard);throw e});
  cache.set(shard,request);return request;
 }
 // Supplemental archives remain browseable even when complete vote returns are absent.
 function availableCounties(shard,office,normalize=x=>x){
  const electionIds=new Set(shard.elections.filter(e=>e.office===office).map(e=>e.election_id));
  const names=shard.contests.filter(c=>electionIds.has(c.election_id)).map(c=>c.county_name);
  if(shard.year===1994&&office==='township'){
   names.push(...(shard.partialTownshipReturns||[]).map(r=>r.county));
  }
  return [...new Set(names.filter(n=>typeof n==='string'&&n.trim()).map(normalize))];
 }
 function regularPrecinctDownload({year,office,county,area}={}){
  if(office!=='mayor'||!county||area!==county)return null;
  if(Number(year)===2001&&county==='澎湖县')return {path:'assets/historical-election-returns/2001-penghu-mayor.json',count:110,label:'下载澎湖县逐所候选人票数（JSON）'};
  if(Number(year)!==1993||county!=='连江县')return null;
  return {path:'assets/historical-election-returns/1993-lienchiang-mayor.json',count:7,label:'下载连江县逐所票表（JSON）'};
 }
 const api={apply1994TaitungTerm,apply1994NearNameDecisions,applyTainanCounty1994Roll,applyYunlin1994TermReview,applyTainanCity1994FullRoll,applyHualien1994FullRoll,apply1994TaoyuanPingtungTerms,applyKeelung1994TermRoll,applyPenghu1994CouncilTerm,enrich1998KinmenTownshipIncumbency,validateTainan1994FourBiographies,regularPrecinctDownload,applyYunlin1994LiaoEvidence,applyKeelung1994NonincumbentEvidence,applyLienchiang1994CouncilGenderEvidence,applyLienchiang1994CouncilEvidence,applyHualien1994CouncilEvidence,applyHsinchu1994CouncilEvidence,councilTownViewData,councilTownDetail2026,availableCounties,merge2002TaipeiAdjudicatedProfiles,mergeConflictTownProfiles,mergeNccuCouncilTownVerification,reconcile2005IndigenousTownCodes,reconcile2006KaohsiungIndigenous,merge2006KaohsiungCouncilTownProfiles,merge2002NantouCouncilTownProfiles,merge2002LienchiangCouncilTownProfiles,merge2005HsinchuCouncilTownProfiles,mergeCouncilTownProfiles,reconcile1994KaohsiungIndigenous,assemble1994CouncilTownArchive,validateCouncilTownArchive,loadCouncilTownArchive,trendSummarySourceVersion,reconcile2022Council,YEARS,years,yearLabel,cycleYear,load,loadCycle,geometry,councilMap,applyCouncilSupplement,fillRegionalCouncilQuotas,correctElectionDates,enrichLegacyGender,enrich2002Incumbency,enrichLienchiangTownshipTenure};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.HistoryLocal=api;
})(typeof window==='undefined'?{}:window);
