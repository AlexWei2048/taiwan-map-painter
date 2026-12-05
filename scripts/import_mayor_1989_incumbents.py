#!/usr/bin/env python3
"""Extract positive 1989 incumbent candidates from Sheng's Appendix 2."""
import hashlib,json,re,subprocess,sys
from pathlib import Path
pdf=Path(sys.argv[1]); target=Path(sys.argv[2])
digest=hashlib.sha256(pdf.read_bytes()).hexdigest()
if digest!='b19420752a06c1b61d39afba16f42b25a822dfc2b0478b63f17adcbed847cbcf':
    raise ValueError('Source file changed: validate page independently before updating its checksum')
s=subprocess.check_output(['pdftotext','-f','14','-l','14','-layout',str(pdf),'-'],text=True)
if '尋求連任縣市長名單' not in s or '中央選舉委員會' not in s:
    raise ValueError('Wrong source appendix')
pairs=re.findall(r'^\s*1989\s+(\S+)\s+(\S+)\s+1997\b',s,re.M)
expected=[('高雄縣','余陳月瑛'),('嘉義縣','何嘉榮'),('臺東縣','鄭烈'),('臺南縣','李雅樵')]
if pairs!=expected:
    raise ValueError('1989 rows no longer match source review')
obj={'schema_version':1,'office':'mayor','date':'1989-12-02','nature':'regular','evidence_scope':'named positive incumbents only','source':{'authors':'盛治仁','title':'縣市長連任關鍵何在？影響縣市長選舉因素探討','journal':'選舉研究 15(1), 2008, 1–18','catalog':'https://ah.lib.nccu.edu.tw/item?item_id=131503&locale=zh_TW','url':'https://jestw.nccu.edu.tw/uploads/paper/tw/%E7%B8%A3%E5%B8%82%E9%95%B7%E9%80%A3%E4%BB%BB%E9%97%9C%E9%8D%B5%E4%BD%95%E5%9C%A8%EF%BC%9F%E5%BD%B1%E9%9F%BF%E7%B8%A3%E5%B8%82%E9%95%B7%E9%81%B8%E8%88%89%E5%9B%A0%E7%B4%A0%E6%8E%A2%E8%A8%8E.pdf#page=14','sha256':digest,'pdf_page':14,'printed_page':14,'table':'附錄二、尋求連任縣市長名單'},'incumbents':[{'county':c,'name':n,'incumbent':True} for c,n in pairs]}
target.write_text(json.dumps(obj,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
