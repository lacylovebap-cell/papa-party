# 自動測試現況（2026-12-25）

`npm test`：2,094 項，2,011 項通過、82 項未通過、1 項略過（12/24 整理前是 1,704 項裡 463 項未通過）。

12/24 晚上第二批（小阿碧問答、金牌月統計、學會日期、私訊跳頁）新增 8 項測試都通過；12.24-CAT.1 再加 3 項（曲庫連結指紋、自動分析時限、星座不設時限）也通過；12.25-ADD.2 再加 23 項（排隊中浮窗、玩家愛聽的歌、一次加好幾首待播、提1／提滿、玩家中心）也通過。未通過的 83 項跟下面列的完全一樣，沒有新增。

12.25-GAME.1（阿碧遊戲屋）新增 9 項測試（`tests/song-game-sql.test.js` 5 項、`tests/song-game-api.test.js` 4 項）都通過。
上線前完整跑一次：2,071 項、1,980 項通過、90 項未通過、1 項略過；同一環境的前一版正式站（347fb0a）是 2,062 項、1,979 通過、82 未通過、1 略過。
多出的 8 項全在 `tests/operation-receipt-edge.test.js`（它的假環境沒有 `createGameApi`），把遊戲 API 改成用到才建立後已修好。
修好後只重跑讀 index.ts 的 40 個測試檔（291 項、268 通過、23 未通過，和前一版相比沒有新增），沒有再完整跑一次。
12.25-GAME.2（遊戲身分不綁頁面）之後重跑用到 index.ts 的 44 個測試檔：309 項、286 通過、23 未通過，和正式站前一版相比沒有新增。
12.25-FIND.1（搜尋歌本記最愛）新增 3 項測試都通過；當時完整跑一次是 2,069 項、1,985 通過、83 未通過、1 略過，未通過的跟下面列的一樣，沒有新增。
12.25-GAME.3（小遊戲再加八種玩法）新增 6 項測試（`song-game-sql` 2 項、`song-game-api` 1 項、`song-game-rules` 3 項）都通過；完整跑一次
當時 2,080 項、1,997 通過、82 未通過，全部在下面的清單裡，沒有新增（清單裡 `proxy player hints use available credits…` 這次有過）。
12.25-GAME.6（更新日誌、「目前誰在看」看得到玩家）新增 1 項測試（`activity`）通過；只重跑讀到這些檔案的 25 個測試檔：176 項、166 通過、10 未通過，都在清單裡。
12.25-DICE.1（抽一首先看再加、阿碧骰子、四個彈窗縮小）新增 14 項測試（`dice-and-slim`，含 12.25-DICE.2 存歌只收整數）都通過；完整跑一次就是最上面的數字，未通過的 82 項全部在下面的清單裡，沒有新增。最後把「數量」「備註」兩個欄名改短，只重跑讀到這些檔案的測試檔：463 項、411 通過、52 未通過，都在清單裡。

## 這次整理修掉的共同原因

- 測試的假伺服器少了 index.ts 後來新增的模組 → `tests/support/edge-imports.js` 的 `edgeImports()` 自動照 index.ts 的 import 載入。
- 主播帳號新增的權限檢查、受保護 RPC 與業務 commit 外層、場館定價讀取 → `edgeFetch()`／`edgeApi()`／`edgeRoute()` 統一處理。
- 只抽 app.js 部分函式的 UI 測試缺新的小工具 → `tests/support/app-deps.js` 的 `appDeps`／`appContext()`。
- 記憶體資料庫要明確載入 pgcrypto／pg_trgm；repo 缺主持看板的建立 migration（已補 `202612140009_host_board_baseline.sql`）。
- 已確認是刻意改的規則，測試跟上：通知設定改版、11.03 新登入取代舊登入、半首歌要明確選「本首唱兩次」、多空間後的登入空間判斷。

## 還沒修的（照檔案）

多數是測試自己的假環境跟不上程式（例如 `$`、表單事件、`publicRouteContext`），少數是寫死的版本號（`release.json` 那套同步版本號的舊慣例，現在各模組各自加版本）。修之前先確認是測試過期還是程式真的有問題。

### `tests/web-sync-ready-scope-regression.test.js`（8）

- unready player read displays the migration gate and does not expose business views — 斷言不符（預期值與實際值不同）
- readiness transitions render even when the backend supplies an empty delta — 斷言不符（預期值與實際值不同）
- readiness replacement preserves an edited form until the actual dialog close lifecycle — 斷言不符（預期值與實際值不同）
- manager migration access remains available despite an unready response — 斷言不符（預期值與實際值不同）
- the old readiness gate cannot carry into a different player or selected Space — 斷言不符（預期值與實際值不同）
- an old actor unready response is discarded before it can gate the replacement actor — 斷言不符（預期值與實際值不同）
- older read revisions cannot create or remove the current readiness gate — 斷言不符（預期值與實際值不同）
- an offline manager draft remains locally readable and clears its old player gate — 斷言不符（預期值與實際值不同）

### `tests/player-bulk-async-ui.test.js`（7）

- favorite batch latches before dispatch and cannot retry an uncertain commit in the same form — form.addEventListener is not a function
- favorite live gift validation occurs before the latch and permits the corrected first dispatch — form.addEventListener is not a function
- favorite success or error arriving after same-identity reopen cannot close or alter the new modal — form.addEventListener is not a function
- a cross receipt after close performs no result render or follow-up state refresh — 斷言不符（預期值與實際值不同）
- unknown per-room receipts show pending confirmation and preserve the no-retry latch — form.addEventListener is not a function
- a confirmed cross batch can start a fresh choice in the same modal without replaying its successful songs — 斷言不符（預期值與實際值不同）
- cross dice provenance survives the submitted row and explicit manual selection clears that provenance — Cannot read properties of undefined (reading 'jobs')

### `tests/ui-controls-release.test.js`（6）

- song autocomplete has independent membership pages/counts and bounded server filtering — 斷言不符（預期值與實際值不同）
- favorite hearts precede request buttons and selections retain canonical metadata across pages — form.addEventListener is not a function
- favorite selections clear when account or room changes and cannot submit an old modal before a render — form.addEventListener is not a function
- late favorite request and removal responses preserve selections belonging to a new identity — form.addEventListener is not a function
- cross submission validates every row before one whole write and never retries an uncertain result — 斷言不符（預期值與實際值不同）
- cross live submission requires gift confirmation and ignores a success arriving after an identity switch — 斷言不符（預期值與實際值不同）

### `tests/queue-ui.test.js`（5）

- paired queue lyrics show both songs as escaped text and missing lyrics have a usable fallback — Unexpected end of input
- note-only editing keeps the original pair, original quote and second-precision request time — Unexpected end of input
- an original repeat quote remains selected after the catalog switches to pair-only — Unexpected end of input
- replacement preview and payload carry the chosen song, self-provided flag and an explicitly changed time — Unexpected end of input
- allocation collects each row self-provided and completed choice independently — Unexpected end of input

### `tests/venue-ui.test.js`（4）

- disabled radio leaves the existing controls absent and legacy credits usable — Cannot set properties of null (setting 'innerHTML')
- radio has a visible settings entry and dedicated enable/current-venue form that persists through Core — 斷言不符（預期值與實際值不同）
- player confirmation uses the fallback pool without sending a venue override — Cannot set properties of null (setting 'innerHTML')
- proxy player hints use available credits after reservations and follow the explicit venue — 斷言不符（預期值與實際值不同）

### `tests/same-space-streamer-navigation.test.js`（4）

- actual header and alternate streamer selectors keep the selected songbook after reload without showing Space choice — 斷言不符（預期值與實際值不同）
- actual common-song navigation hands exactly one target song and request kind to the real startup path — 斷言不符（預期值與實際值不同）
- actual unsafe or unknown switch destinations still stop at startup entry before a business read — 斷言不符（預期值與實際值不同）
- actual management selector uses the same scoped destination helper and preserves the president section — Cannot read properties of undefined (reading 'route')

### `tests/player-request-batch-edge.test.js`（4）

- real batch Edge handler uses one scoped quota read and one original atomic commit — 斷言不符（預期值與實際值不同）
- lost commit acknowledgments and gateway responses are reported unknown without retries — 斷言不符（預期值與實際值不同）
- explicit structured database transaction or permission rejections remain confirmed failures — 斷言不符（預期值與實際值不同）
- two aliases for one canonical room produce only one commit and an explicit second failure — 斷言不符（預期值與實際值不同）

### `tests/fate-ui.test.js`（4）

- choosing a draw tag survives a home refresh before clicking draw, and the chosen result survives later refreshes — homeSearchIdle is not defined
- changing tags clears the previous result and the next draw uses only the newly selected tag — homeSearchIdle is not defined
- a result whose song no longer has the chosen tag is removed on refreshed catalog data — homeSearchIdle is not defined
- legacy undated new-practice flags appear as a draw tag and their results survive refresh without mutating old tags — homeSearchIdle is not defined

### `tests/request-note-ui.test.js`（3）

- saved and live confirmation forms include one optional note in the existing request payload — Cannot set properties of null (setting 'innerHTML')
- blank optional note keeps the original request route and quote data unchanged — Cannot set properties of null (setting 'innerHTML')
- an open confirmation retains the song name the player saw even if background data later changes — Cannot set properties of null (setting 'innerHTML')

### `tests/public-routes-edge.test.js`（3）

- full Edge management routes use only verified camel-case actor identity and explicit stable scope — 斷言不符（預期值與實際值不同）
- invalid inputs and database rejection do not fall through into native or business mutations — 斷言不符（預期值與實際值不同）
- emergency read-only mode blocks every save before its RPC while keeping resolution, info and management reads compatible — 斷言不符（預期值與實際值不同）

### `tests/player-own-queue-edge.test.js`（3）

- own queue handler commits exactly one room patch and preserves cancelled history — 斷言不符（預期值與實際值不同）
- uncertain writes never retry and explicit transaction rejections remain confirmed failures — 斷言不符（預期值與實際值不同）
- cross-room failures and canonical aliases do not repeat successful commits — 斷言不符（預期值與實際值不同）

### `tests/p0-release.test.js`（3）

- new saved requests reserve cost, require acknowledgment, and zero prep notifies without debit — 斷言不符（預期值與實際值不同）
- single review and grouped duplicate review render as independent tabs — catalogPageCompleted is not defined
- general operation history distinguishes rows, empty state, malformed response and actual failure — loadEvents is not defined

### `tests/extra-quota-edge.test.js`（3）

- personal requests, completion and cancellation preserve the original accounting and notice pipeline — 斷言不符（預期值與實際值不同）
- manager saved onBehalf includes an unqueued target allowance in the same snapshot before a profile hint — 斷言不符（預期值與實際值不同）
- failed request accounting uses the authenticated player personal allowance and weighted quote — 斷言不符（預期值與實際值不同）

### `tests/catalog-edge.test.js`（3）

- catalog governance requires president, complete optimistic locks and safe metadata — 斷言不符（預期值與實際值不同）
- communication directory binds server Space and lightweight manager paths never load business snapshots — Cannot read properties of undefined (reading 'body')
- player profile rights lookup ignores a forged player and failed-request logging uses personal capacity — 斷言不符（預期值與實際值不同）

### `tests/new-practice-tags-ui.test.js`（2）

- book, single edit and bulk edit derive one reserved tag even when legacy settings and song tags omit it — Cannot read properties of undefined (reading 'add')
- single edit synchronizes the explicit new checkbox and reserved/custom tag choices, preserving unknown historical dates and protected fields — Cannot read properties of undefined (reading 'add')

### `tests/native-player-provisioning-ui.test.js`（2）

- normal app rendering closes an unauthorized setup form before rendering another page — document is not defined
- Enter searches the native candidate list and IME Enter never submits the batch — composingInputs is not defined

### `tests/message-center-edge.test.js`（2）

- deployment version probe is public, performs no database reads and labels completed center and unfinished transport/native features honestly — 斷言不符（預期值與實際值不同）
- default Room scope and explicit president Space scope remain separate — 斷言不符（預期值與實際值不同）

### `tests/manager-auth.test.js`（2）

- player password login binds the verified legacy player, never a caller-selected account — 斷言不符（預期值與實際值不同）
- a Space 002 player cannot fall through to the default Space 001 room — 斷言不符（預期值與實際值不同）

### `tests/venue-persistence.test.js`（1）

- venue-native venue metadata survives the existing atomic room RPC, reads, audit and canonical notices — ROOM_WRITE_ACTOR_INVALID

### `tests/space-path-fallback.test.js`（1）

- 404 page uses mounted module and redirect URLs even when the missing path is nested — 斷言不符（預期值與實際值不同）

### `tests/space-entry-client.test.js`（1）

- destination keeps deployment/cache context and clears old room actions for a full page lifecycle reset — 斷言不符（預期值與實際值不同）

### `tests/site-footer.test.js`（1）

- main, preview, v2 and lobby use the same single footer outside the changing app content — 斷言不符（預期值與實際值不同）

### `tests/public-links-app.test.js`（1）

- direct pretty admin or center opens the existing login form and retains intended tab/player selectors — Cannot read properties of undefined (reading 'title')

### `tests/portal-entry.test.js`（1）

- production build keeps the portal separate from the existing app and includes its assets — ENOENT: no such file or directory, open '/home/claude/papa-party/dist/index.html

### `tests/new-practice-ui.test.js`（1）

- add mode consumes exact songIds pages, includes hidden original songs and rejects unknown or malformed IDs without a second read — 斷言不符（預期值與實際值不同）

### `tests/native-room-transactions.test.js`（1）

- native missing cancellation fields, malformed IDs/pairing and retained foreign references fail closed with rollback — ROOM_WRITE_ACTOR_INVALID

### `tests/native-push-edge.test.js`（1）

- new native transport endpoints do not open the existing guarded native business path — 斷言不符（預期值與實際值不同）

### `tests/native-player-edge.test.js`（1）

- native eligibility and provision reject unauthorized actors, legacy or wrong scopes and stale revisions — 斷言不符（預期值與實際值不同）

### `tests/module-cache.test.js`（1）

- updated release modules use the same cache version as the entry page — v2.html must refresh src/app.js

### `tests/medal-evidence.test.js`（1）

- new automatic Audit preserves selected trigger evidence; manager detail returns original song even after current queue changes — BADGE_CANDIDATE_TIME_INVALID

### `tests/edge-bundle.test.js`（1）

- complete edge bundle compiles, preserves URL validators and isolates chat before database access — 斷言不符（預期值與實際值不同）

### `tests/compact-menu-entry.test.js`（1）

- independent entry restores menus rebuilt by an older cached app, without observing menu descendants — 斷言不符（預期值與實際值不同）

### `tests/catalog-ui.test.js`（1）

- review groups use safe room labels without lyrics and history uses readable operation metadata — catalogDupGroupHtml is not defined
