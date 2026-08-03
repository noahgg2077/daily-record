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
