# 1998 臺東縣第一選區：#439 / #662 去重及來源復放

本批只補既有 #439。#662 為同一場次、同一四所五項司法差量，不另列生產候選；由主 Chat 查核兩個固定研究 head 後決定歸檔。2026-12-14 查 main 任務庫未見本案選票差量的獨立任務 ID；以賽事鍵及候選人號次連結，不臆造 ID 或關閉其他任務。

依 original-scope-replay-receipt.json 取得三來源原件及兩份判決重刊。以收錄路徑 assets/history-local-1998.json 與 assets/history-council-town-1998.json 分別保存指定 main 版本為 main1998.json、town1998.json，實際 GitHub Pages 檔分別為 live1998.json、livet.json。原件依 receipt 使用 cec.pdf、tv.csv、nccu-d.html、nccu-c.html、trial.html、appeal.html 命名。離線執行 python /path/to/replay-original-scopes.py > receipt.json ，並與已提交回執 cmp；需要 Python 3 和 Poppler pdftotext。

- 中選會 PDF 實體第56及57頁共26列，姓名、號次、票數可辨；#662 稱「第56頁」不可擴大為全部對照：陳瀅瑄25號2,612票見第57頁。TaiwanVotes 三鄉市78格逐一與已刊資料相符，逐人加總等於中選會票；TaiwanVotes 標示中選會上游，不視為獨立驗票。
- 政大區級四項與正式資料一致；三鄉市投票概況可對有效票。蘭嶼無效票原欄為「--」，保留原文；僅以實投95減有效95核算，不寫入0為直接讀值。
- 判決公開重刊的 HTML 指紋已隨網站變更，舊指紋仍留 evidence.json；本次復查兩頁皆含李建智1,891、施向青1,894的裁判算式。初始公布的施向青為24號1,893票。第50所判決正文的「20號」不移作涂成財得票。法院局部勘驗不能代替按全區重計的選委會更正結果；陳瀅瑄2,613及區級統計差量仍是推算，不申報為正式結果。首發簽章公告、重行公布及原始逐所票表仍未取得。
- 兩份正式資料檔主庫與實際線上位元組完全相符；不重提26列、78格和四項正式統計，無新票數、區劃或發布。
