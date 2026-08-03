# SDD 進度：每日紀錄 PWA

計畫：docs/superpowers/plans/2026-08-03-daily-record-pwa.md
分支：feat/daily-record-pwa
基底：6388dc4

Task 1: complete (commits a77aa6a..746d9d5, review clean)
Task 2: complete (commits 20b8fda..44a7c82, review clean after 1 fix round)
  - 修正：parseTimeInput 改為只接受純數字（原計畫會把 "-100" 讀成 01:00）
  - Minor 留給最終審查：shiftISO 對壞掉的 iso 字串無防護；formatDuration 未擋負數/非整數（兩者目前都只由內部呼叫）
Task 3: complete (commits a85d6a8..844b706, review clean)
  - Minor 留給最終審查：newEntryId 用模組層計數器（技術上是副作用，但外部觀察不到）；findRunning 缺「有 end 沒 start」的測試
Task 4: complete (commits 366e9ea..987b52e, review clean after 2 fix rounds)
  - 修正一：跨日防抖會無聲丟掉上一天的待寫入資料；flush() 在自動寫入失敗後謊報成功；
    corrupt 備份寫入失敗被吞掉；setMeta 無同步失敗訊號；on() 未知事件名拋 TypeError
  - 修正二：改以 key 為單位追蹤未解決的失敗（原本單一 lastError 會被任何其他成功寫入洗掉，
    導致真正丟失的那天被掩蓋）。新增 store.failures()
  - Minor 留給最終審查：flush() 在有待寫入計時器時只回報該次寫入結果，不看 failedKeys
    （failures() 是正確的查詢管道，Task 8 的紅色橫幅已改用它）
Task 5: complete (commits 8f2a967..8f214ae + BOM literal cleanup, review clean after 1 fix round)
  - 修正：CSV 未防公式注入（說明欄以 - 或 + 開頭在 Excel 會變 #NAME?）；days 是陣列時被當成合法備份
  - 控制端直接修：export.js 的 BOM 從隱形字元改回 "\uFEFF" 轉義
  - Minor 留給最終審查：toBackupJSON 不做 normalizeDay 而 toCSV 有（兩條匯出路徑對同一輸入行為不一致）；
    日期 key 只驗格式不驗日曆有效性（"2026-13-45" 會通過）；版本缺漏時錯誤訊息顯示 undefined
純函式層完成：clock / model / store / export，72 個測試全過
Task 6: complete (commits 19e0724..38c5f07, review clean after 2 fix rounds)
  - 修正一：分數行內編輯器對無效輸入無聲丟棄；時間編輯器 blur 後把使用者困在紅色輸入框且無取消路徑；
    分數輸入用 inputMode=numeric 導致 iOS 打不出負號
  - 修正二：rejected 閃示的計時器沒有帳本（正確存檔後仍顯示紅色）；.rejected 與 .neg 同色，
    負分被拒絕時完全看不出來。改用 WeakMap 管計時器 + 背景色與外框環取代文字色
  - 控制端量測：390px 與 320px 皆無水平溢出、無 <16px 控制項、無 <44px 觸控目標
  - 環境限制：Browser 面板無法合成畫面，全程無法截圖，UI 驗證靠 DOM 事件與計算樣式
  - Minor 留給最終審查：.rejected 是無範圍的類別選擇器
Task 7: complete (commits 6f478f2..4f4d4f2, review clean after 1 fix round)
  - 實作者自行發現並修正：runningRef() 索引過期時沒有回退到 findRunning(day)
  - 修正：syncRunningMeta 會無條件覆蓋索引，導致跨日未結束段落被孤立（提醒永遠不會再出現）
  - 規格矛盾已解：「同一時間只允許一段進行中」與「先不管它直接開新的」不可能並存。
    改為「同一天最多一段進行中」；按鈕只看當天 findRunning(day)，索引只服務跨日提醒橫幅。
    spec 與 plan 都已同步
  - Minor 留給最終審查：syncRunningMeta 與 runningRef 會重複寫入同一個 meta 值；
    findRunning 只回傳第一筆，使用者手動編輯時間仍可在同一天造出兩段「進行中」
Task 8: complete (commits 6cb03ca..70f0d51, review clean after 1 fix round)
  - 修正：updateBanner 先讀 saveError 再呼叫會寫入 localStorage 的 runningRef()，
    寫入失敗時巢狀重畫的紅色橫幅會被外層用過期判斷蓋掉 → 真的寫失敗卻沒有任何警示。
    改為先呼叫 runningRef() 再讀 saveError，並加重入旗標避免無限遞迴
  - 實作者用 git stash 還原修正前的碼實際重現了缺陷，工作區已確認乾淨、無殘留 stash
  - Minor 留給最終審查：renderBanner 的 dataset.priority 是死碼；橫幅優先級只靠 updateBanner
    裡兩個 if/return 的順序保證，沒有結構性防護（Task 10 加第三種橫幅時要注意）；
    saveError 已設定時仍會呼叫 runningRef()，多一次 localStorage 往返
Task 9: complete (commits ec74cf1..3be0a05, review clean after 1 fix round)
  - 實作者自行發現並修正：importBackup 部分寫入失敗仍宣稱「已還原 N 天」
  - Critical 修正：確認「刪除這天，無法復原」後，若刪除前 300ms 內編輯過，
    防抖佇列那筆會在 load() 的 flush 被寫回去，資料復活。修在 store.deleteDay，
    並補兩個自動化測試（測試數 72 → 74）
  - 修正：deliverFile 只把 AbortError 當使用者取消，其他 share 失敗會靜默退回下載並宣稱成功；
    改為回報 shared / downloaded / cancelled 三種結果，訊息不誇大
  - 修正：還原狀態改為區分全成功／部分失敗（列出日期）／全失敗，全失敗不再說「還原完成」
  - 修正：copyPrevDay 換掉 entries 後沒有調解 meta:running
Task 10: complete (commits 88a00a5..6447a73, review clean, no fix round)
  - 測試數 74 → 80
  - Minor 留給最終審查：lastExport 若在未來（時鐘被調慢）會永遠不提醒；
    14 天邊界值與未來時間戳沒有測試涵蓋
Task 11: complete (commits 24ff72d..f3333ee, review clean, no fix round)
  - 控制端目視確認 icon-512.png：深色底、白色「記」置中、無裁切
Task 12: complete (commits cf280b1..59bf2a9, review clean after 1 fix round)
  - 實作者發現計畫的預快取數量寫錯（15 → 實際 16），保留正確的 16 筆
  - 修正：activate 會刪掉同一 origin 上所有快取（GitHub Pages 的 username.github.io
    底下多個專案共用 origin，會互相清掉對方）。改為只刪 daily-record- 前綴且非當前版本
  - 修正：index.html 回退沒有限定導覽請求，缺漏的 JS 模組會被回傳 HTML 造成 MIME 錯誤
  - 已實測離線：停掉伺服器後重新載入仍可開啟，離線前建立的資料還在
Task 13: complete (commit 4b705c0)
  - 子代理在中途被月度用量上限中斷、未留下任何提交；驗收與文件由控制端自己完成
  - 端到端實測（390×844）：開始一段 → 打任務 → 結束 → 拉滑桿 -4 → 寫說明 → 再開一段 →
    填痛點 → 切到昨天（0 筆）→ 切回今天（2 筆）→ 匯出 JSON（檔名與內容正確、lastExport 已設）→
    刪除這天（二次確認後 localStorage 真的沒了）→ 備份解析回來，分數 [-4, null] 未被混淆
  - 主控台零錯誤；390px 與 320px 皆無水平溢出；無 <16px 表單控制項；Service Worker 已啟用
  - 自動化測試 80/80
全部 13 個 Task 完成。尚未執行最終全分支審查（月度用量上限）。
