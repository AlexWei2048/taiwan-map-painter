#!/usr/bin/env python3
"""Replay fixed #147 source scope against current checkout and actual Pages copies."""
import subprocess,sys,hashlib,json
from pathlib import Path
from html.parser import HTMLParser
d,m,p=map(lambda x:Path(x).resolve(),sys.argv[1:])
class Text(HTMLParser):
 def __init__(self):super().__init__();self.parts=[]
 def handle_data(self,t):self.parts.append(t)
def readtext(n):
 t=Text();t.feed((d/n).read_text());return ''.join(''.join(t.parts).split())
t=readtext('126518.html');u=readtext('126523.html')
for x in ['2005/05/15','五萬零五百七十二人','一萬二千九百九十一人','一萬二千八百二十張有效票','一百七十張無效票','中國國民黨，共獲得八千三百八十九票','張亞中等一百五十人聯盟得到一百四十二票','百分之十三點零四']:
 assert x in t,x
for x in ['2005/05/15','一萬六千七百五十人','四千零七十六票','四千零二十四票','無效票數為五十二票','九千二百二十三人','二千二百四十七人','二千二百十一票','無效票數三十六票','一萬一千O三十九人','二千八百六十七人','二千八百三十五','無效票為三十二票','八千五百三十八人','二千三百二十一票','發出票數為二千三百二十二票','有效票數為二千二百九十票','無效票數為三十一票','已領未投票數為一票','一千四百四十三人','一千四百二十四張','無效票數十九票','張正中等一五O人聯盟三十九']:
 assert x in u,x
assert hashlib.sha256((d/'taipei.pdf').read_bytes()).hexdigest()=='5986b81df5cf95d9d5cea5abc34cb3697402ffe5a6c930e7ec1fb18786ac2996'
s=subprocess.check_output(['pdftotext','-f','24','-l','24','-layout',str(d/'taipei.pdf'),'-'],text=True)
for a,b in [('40,737','6.80'),('1,332','0.22'),('9,127','1.52'),('1,700','0.28'),('42,285','7.06'),('8,064','1.35'),('1,521','0.25'),('248,905','41.54'),('1,178','0.20'),('228,503','38.13'),('14,439','2.41'),('1,444','0.24')]:
 assert any(a in l and b in l for l in s.splitlines())
for f in ['assets/history-national-assembly-2005.json','history-national-assembly.js','history-coverage.js']: assert (m/f).read_bytes()==(p/f).read_bytes()
subprocess.run([sys.executable,'sources/history-expansion/research/2005-assembly-kinmen-taipei-crosscheck/verify.py'],cwd=m,check=True)
js="""const assert=require('node:assert/strict'),a=require('./history-coverage.js'),d=require('./assets/history-national-assembly-2005.json');const r=a.nationalAssemblyCoverage(d);const k=r.counties.find(x=>x.county==='金门县'),t=r.counties.find(x=>x.county==='新北市／台北县');assert.deepEqual([k.countyRows,k.townRows,k.towns,k.verificationStatus],[12,72,6,'partial']);assert.deepEqual([t.countyRows,t.townRows,t.towns,t.verificationStatus],[12,348,29,'partial']);"""
subprocess.run(['node','-e',js],cwd=p,check=True)
print('PASS source quotes, 12 retrospective official Taipei rows, original fixed replay 84+22; actual public runtime; no wider scope promotion')
