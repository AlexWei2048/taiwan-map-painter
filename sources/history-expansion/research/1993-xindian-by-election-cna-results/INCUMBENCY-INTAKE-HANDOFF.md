# 1993新店市長補選：三項非現任的正式載入預檢

本件沿用本 PR 前次已覆核的區公所任期表和原報票錨、及主 Chat 回執 7704787197。固定三人顏固傳／高正義／孫德紀（報導票 6413／1348／877），投票日市長為盧慶忠代理，不是三人任一位。原已採用兩人與票數不重送，未取得正式開票原表或公告。不把原報當正式名錄或把947差額當無效票；正式 candidates/turnout 仍空、catalog-only、rosterComplete=false、#tickets 不閉。

基線472d60f9：來源檔須走場次鍵的 `catalog.partial_candidate_returns`（不是來源檔場次的直屬候選），運行檔走 `contests[].partial_candidate_returns`。現行 validator 的三個 incumbent===null 是刻意限制，單改數據會被拒。研究 harness 在記憶體局部准入「舊三項皆null且無新證據欄」或「新三項全部false、逐人及票錨吻合、同一區公所來源與指定證據路徑」。原名、原票、來源、目錄狀態、選民、實投、有無效空值與既有護欄不拆除。全目錄載入實跑，八項錯誤輸入仍拒。對照只新增3邏輯欄與各自證據註記，未寫任何資料或網站檔。

在本目錄執行 `node preview-incumbency-contract.cjs <快照資料夾>`，同一資料夾放運行 JSON、來源 JSON、補選隊列 JSON、正式 history-by-election-core.js，預設核對固定報告。驗新基線時用 `--json` 另輸出並審閱新指紋及差異；正在發布的 #952 不納入本件、不改旗下鏡像。正式採用須由主 Chat 同步生成器／來源／運行檔及正式回歸，不能直接搬舊資產。本回執不是 ready 完整票表。
