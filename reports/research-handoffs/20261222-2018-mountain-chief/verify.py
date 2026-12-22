from pathlib import Path
import csv,json,collections as C,hashlib
root=Path('../../main');H=json.load(open(root/'assets/history-local-2018.json'));P={x['contest_id']:x for x in H['contests'] if x['contest_id'].startswith('2018-township:') and ':mountain:' in x['contest_id']};CAND=C.defaultdict(dict)
for x in H['candidacies']:
 if x['contest_id'] in P:CAND[x['contest_id']][int(x['ballot_number'])]=x
county={'65000':'新北市','68000':'桃园市','66000':'台中市','64000':'高雄市'};ted={'65000':[5071,4055,3946,109],'68000':[9372,7186,6991,195],'66000':[9204,7218,6942,276],'64000':[7257,6403,6287,116]};upper={'65000':[5070,4058,3903,155],'68000':[9365,7179,7014,165],'66000':[9203,7216,7053,163],'64000':[7257,6403,6303,100]};report={}
for c,city in county.items():
 mayor=json.load(open(root/f'assets/village-elections/2018-mayor-regional/{c}.json'));town={x['townCode']:x['town'] for x in mayor['units']};T={x['townCode']:x['townOfficial'] for x in mayor['units']};known={(x['townCode'],x['sourceCode'][-4:]):x['nameOfficial'] for x in mayor['units']};a=json.load(open(c+'-tickets.json'));b=json.load(open(c+'-profiles.json'));votes={};stats={}
 for rs in a.values():
  for x in rs:
   tc=c+x['dept_code'];k=(tc,x['li_code']);assert known[k]==x['area_name'] and x['tbox_no']=='0000' and x['area_code']=='00';votes.setdefault(k,{})[x['cand_no']]=x['ticket_num']
 for rs in b.values():
  for x in rs:
   k=(c+x['dept_code'],x['li_code']);assert known[k]==x['area_name'] and x['tbox_no']=='0000' and x['area_code']=='00' and k not in stats;stats[k]=[x[y] for y in ['votable_population','vote_ticket','valid_ticket','invalid_ticket']]
 assert set(votes)==set(stats);rows=[];agg=C.defaultdict(C.Counter);valid={}
 for k,v in sorted(votes.items()):
  t,vc=k;s=stats[k];id='2018-township:'+city+':mountain:'+town[t];assert id in P and set(v)==set(CAND[id]) and sum(v.values())==s[2] and s[2]+s[3]==s[1]<=s[0];agg[id].update(v);valid.setdefault(id,[0]*4);valid[id]=[a+b for a,b in zip(valid[id],s)];rows.append({'id':':'.join([c[:2],c[2:],'00',t[-3:],vc]),'district':'00','town':town[t],'townCode':t,'nameOfficial':known[k],'sourceVillage':vc,'votes':v,'stats':s,'combined':False})
 assert set(agg)=={x for x in P if ':'+city+':' in x}
 pc=0
 for id,v in agg.items():
  assert v=={n:z['votes'] for n,z in CAND[id].items()} and valid[id]==[P[id][k] for k in ['registered_voters','ballots_cast','valid_votes','invalid_votes']];pc+=len(v)+4
 tv={}
 for x in csv.DictReader(open(c+'-tv.csv',encoding='utf-8-sig')):
  k=(x['鄉鎮市區'],x['村里'],int(x['號次']));assert k not in tv;tv[k]=int(x['得票數'])
 actual={(T[x['townCode']],x['nameOfficial'],int(n)):v for x in rows for n,v in x['votes'].items()};assert actual==tv
 ct=[sum(x['stats'][i] for x in rows) for i in range(4)];assert ct==ted[c];report[c]={'rows':rows,'signedScope':list(agg),'totals':{'units':len(rows),'votes':len(tv),'stats':4*len(rows),'formalChecks':pc},'directAndTVExact':True,'tedInternalLowerTableCityTotals':ct,'tedOuterTopTableDifferentVoteTypeHeading':upper[c],'tedPDFPhysicalPage':85,'tedPDFSHA256':hashlib.sha256(open('teds2018.pdf','rb').read()).hexdigest(),'decision':'TEDS PDF physical85 upper and lower headings inconsistent; lower table inner caption 原住民區長投票概況 matches exact city aggregates, use only as corroboration, direct official CEC and existing formal district totals authoritative. No inference across ballot types.'};print(c,report[c]['totals'],ct)
Path('mountain-chief-preflight.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
