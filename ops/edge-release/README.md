# Edge Function release files

## 一鍵部署（12.24 起，建議都用這個）

```bash
node ops/deploy-edge.mjs build 12.25-XXX.1 "一句說明"   # 打包，顯示跟上一版差幾行
git add -A && git commit -m "..." && git push           # Supabase 要從 GitHub 抓得到這個 commit
node ops/deploy-edge.mjs files 12.25-XXX.1               # 產生 index.ts＋webpush.ts＋pinyin.ts（含正確 commit）
node ops/deploy-edge.mjs verify                          # 隨時確認目前程式＝最新 release 檔
```

部署的函式一定要帶 `webpush.ts` 和 `pinyin.ts`（小阿碧同音字用），`verify_jwt` 必須是 false。
退回：用 `files` 產生舊版本的部署檔（或照下面的格式手寫），重新部署即可。


`party-api-10.28-THEME.<n>.js` / `party-api-10.28-ADMIN.<n>.js` / `party-api-10.29-PRICE.<n>.js` files are the exact party-api bundles for each 10.28 release (ADMIN.1 = THEME.3 plus platform management accounts and safe deletion; ADMIN.2 = ADMIN.1 plus THEME.4–THEME.6: quota divider, opaque dropdowns, themed buttons, decoration motion; ADMIN.4 = ADMIN.2 plus a corrected streamer-login message for streamers in a not-yet-open new Space; CANCEL.1 = ADMIN.4 plus one unified song cancellation with a recorded `cancel_settlement`, an archive-only history operation and two-sided cancel notices)
(`node build-edge.mjs`, then TypeScript types stripped with `bun build --no-bundle`).
It was deployed through the Supabase MCP tool, which takes file contents inline; the
bundle is too large for that, so the deployed function is a two-file entry that
imports this file by its pinned commit URL. Supabase bundles the import at deploy
time (ESZip), so production never fetches GitHub at runtime.

Deployed entry (`index.ts`):

```ts
import './webpush.ts';
import 'https://raw.githubusercontent.com/lacylovebap-cell/papa-party/<commit>/ops/edge-release/party-api-10.28-<THEME|ADMIN>.<n>.js';
```

`webpush.ts`:

```ts
import webpush from 'npm:web-push@3.6.7';
(globalThis as any).__papaPartyWebpush = webpush;
```

Normal CLI deploys (`supabase functions deploy party-api`) keep working as before
and replace this entry with the regular source.

Rollback: redeploy the same two-file entry pointing at the previous pinned release file
(for CANCEL.1 that is `party-api-10.28-ADMIN.4.js` at commit `615dc9e`; for ADMIN.4 that is `party-api-10.28-ADMIN.2.js` at commit `7ca045de2a05e1e071472545684a3b2e97414fb9`; for ADMIN.1 it was `party-api-10.28-THEME.3.js` at commit `68960b1676e2a880406b3d604a6c4f45ed0f22b0`).
The matching database change (`20261028041500_management_accounts_and_deletion.sql`) is additive and
needs no rollback for the Edge to go back; see `ops/management-accounts-rollback-20261028.sql`.

Regenerate a release file: `node build-edge.mjs`, replace the `import webpush from 'npm:web-push@3.6.7';`
line with `const webpush = globalThis.__papaPartyWebpush;`, run `bun build --no-bundle`, prepend the two
comment lines and add `if (!webpush) throw Error("web-push loader missing");` after the webpush line.
This procedure reproduces `party-api-10.28-THEME.3.js` byte for byte.

10.29-PRICE.1 = ADMIN.5 + the shared pricing engine (three-party fees per slot, cheapest legal plan combination, lone half songs refused) + the QUEUE.1 Core waiting texts. Rollback: `party-api-10.28-ADMIN.5.js` at commit `c937c0ade545da5e057173f0e9302fb67a506b10`.

10.29-THEME.1 (another session, commit `901a9f5`) = PRICE.1 + optional gradient presets.

10.29-PRICE.2 = THEME.1 + hall pricing: the room's `papa_space_policies` 'pricing' record is read alongside every
room snapshot (`s.hallPricing`, never stored back) and drives request pricing, guides and crown cards; two
president-only management ops (`platformSpacePricing`, `platformSpacePricingSave`). Needs migration
`20261029100000_space_pricing.sql` (applied before the Edge). Rollback: `party-api-10.29-THEME.1.js` at commit
`901a9f5c109d57b16ad24d494896e3a3b14b9c9f` (v70); that Edge never reads the 'pricing' record.

10.29-SPACE.1 (deployed 2026-10-29 as v72, commit `799b53e`) = PRICE.2 + new Spaces open for operation: visitors and the president resolve a new Space room by name,
the read shortcut serves open Spaces, `portalDirectory` (open Spaces with names and room slugs only), and new-Space
player logins (`spacePlayerLogin`, `spacePlayerCreate`, `spacePlayerAccess`, `spacePlayerLogins`). Needs migrations
`20261029120000_space_activation.sql` and `20261029120100_space_player_logins.sql` (applied before the Edge).
Rollback: `party-api-10.29-PRICE.2.js` at commit `1a8ab1b89dba93dd2da406b194431415a6b97b87` (v71), then
`ops/space-operations-rollback-20261029.sql` if the database part must be withdrawn too.

10.31-KIND.1 = deployed 10.31-PUSH.1 (v76) + the manager queue operation `changeKind` (提歌⇄現點 correction).
Built by replacing only the Core reducer section of `party-api-10.31-PUSH.1.js` with the same section of a fresh
bundle (the only differences are `changeQueueKind` and its `case "changeKind"`), plus the releaseInfo version.
No database change. Rollback: `party-api-10.31-PUSH.1.js` at commit `ccb051bc0da74fad8b63073cf1c9f64b243cfd01` (v76).

10.31-CALL.1 = deployed 10.31-KIND.1 (v77) + the manager queue operation `call` (📣 呼叫玩家, 30 s apart) and the notice
type `call` (主播呼叫). Built like KIND.1: only the Core reducer and notification-rules sections of
`party-api-10.31-KIND.1.js` are replaced with the same sections of a fresh bundle, plus the releaseInfo version.
Needs migration `20261031150000_notice_type_call.sql` (applied before the Edge; rollback `ops/notice-type-call-rollback-20261031.sql`).
Rollback: `party-api-10.31-KIND.1.js` at commit `18f9b9f143f99bde1021d06697269120a4495449` (v77).

10.31-PUSH.2 = deployed 10.31-CALL.1 (v78) with two changes: `pushSubscribe` upserts on `(streamer_id, endpoint, recipient)`
so a streamer and a player of the same room can share one phone; and `deliverPush` accepts a player's job whose
subscription was registered under another room of the same Space (never chosen push preference counts as on for a
player who has a device subscription; an explicit off still wins). Needs migrations
`20261031160000_push_subscription_per_recipient.sql` and `20261031161000_player_push_any_room.sql` first
(rollbacks `ops/push-subscription-per-recipient-rollback-20261031.sql`, `ops/player-push-any-room-rollback-20261031.sql`).
Rollback Edge: `party-api-10.31-CALL.1.js` at commit `df901c83e7c4c3d38f95b76d33123cd454567bf5` (v78).

10.31-PUSH.3 = deployed 10.31-PUSH.2 (v79) with 主播呼叫 push links typed `ready` instead of `call`: phones still running the
service worker from before 10.31-CALL.1 silently dropped `call` links. Inbox rows keep type `call`. No database change.
Rollback: `party-api-10.31-PUSH.2.js` at commit `2d6f31e63afb90e999c3196e0080bdcf4b703913` (v79).

10.31-NOTICE.4 = deployed 10.31-PUSH.3 (v80) with one change: the message centre accepts `scopeMode:'space'` from players
(one list for every streamer of their Space). Needs migration `20261031170000_player_notice_space_scope.sql` first
(rollback `ops/player-notice-space-scope-rollback-20261031.sql`, identical to the production function before it).
Rollback Edge: `party-api-10.31-PUSH.3.js` at commit `b585e83692b1df9fb3b5962a11dc94354deadb77` (v80).

12.05-MEDIA.1 = TAGS.1 + 私訊附件／回覆／置頂（chatMediaSign、chatPin、chatSend attachments/replySeq、chatMessages withPins）。此版改由原始碼以 bun 重新建置（格式與先前逐版修補的檔案不同，語意相同）。Rollback: `party-api-12.05-TAGS.1.js` at commit `d1b18f6e0d36e7a04a912ca5dcb54da00434f3bd`.

12.05-SPEED.1 = MEDIA.1 + 回應組裝時，曲庫資料與帳務摘要改為同時查詢、各區塊簽章同時計算（每次讀取與寫入約省 0.15–0.3 秒）。資料與流量不變，無資料庫變更。Rollback: `party-api-12.05-MEDIA.1.js` at commit `b62c21e`.

12.06-ZODIAC.2 = SPEED.1 + 每日星座運勢 × 音樂指南（op `zodiacDaily`：玩家只取自己的星座、主播點哪個算哪個；每個星座每天最多呼叫 Gemini 一次並快取於 `papa_zodiac_daily`；型號依序 3.5 Flash-Lite → 3.8 Flash → 2.5 Flash，僅 404 才換）。需要 migration `20261205140000_zodiac_daily.sql`（已套用）與 secret `GEMINI_API_KEY`；`ZODIAC_AI_DISABLED=true` 可立即關閉 AI。Rollback: `party-api-12.05-SPEED.1.js` at commit `5795f75c9afeffec8de1273a3aaa70394f96eae0`.

12.06-ZODIAC.3 = ZODIAC.2 + 修正玩家生日讀取：舊空間（space-001）的玩家資料 `space_id` 是空的，原本用 `space_id=eq.space-001` 篩會讓所有人都被當成沒填生日；改為「空或 space-001」，查不到再用帳號綁定的舊玩家資料補找。無資料庫變更。Rollback: `party-api-12.06-ZODIAC.2.js` at commit `49c8aae563b4eddfa1d2951dc2be91b0c82eb4a2`.

12.06-ZODIAC.4 = ZODIAC.3 + 星座上線推播：通知 `entity_id=zodiac:today` 的推播點開網址帶 `openZodiac=1` 直接開星座運勢（不經一般通知落點）。無資料庫變更。Rollback: `party-api-12.06-ZODIAC.3.js` at commit `67611b151e040ecb81af1b87b5e63c1c37d59c40`.

12.06-NOTIFY.1 = ZODIAC.4 + 通知設定改版：勿擾時段（台灣時間，跨午夜）、私訊 5 分鐘同一人連發不響（推播帶 silent）、新增通知類型 `feature`（PAPARTY 新功能，玩家不能關，標題顯示 PAPARTY）、玩家通知設定所有主播通用（存檔時更新同一玩家所有房間）。搭配 migration `202612060002_notice_prefs_v2.sql`。Rollback: `party-api-12.06-ZODIAC.4.js` at commit `3ad31c87ed2b0516470939368a04b0c262845d74`.

12.08-ZODIAC.5 = NOTIFY.1 + Gemini 忙線（5xx／408）時同型號等 1.5 秒重試一次、再換下一個型號（原本 503 直接失敗）。搭配 migration `202612080001_zodiac_retry_faster.sql`（失敗 1 分鐘後可再試、每天最多 6 次）。Rollback: `party-api-12.06-NOTIFY.1.js` at commit `f9885d85a77b764824213c8057ac54fdc908cc66`.

12.09-STATS.1 = ZODIAC.5 + 補回每月統計 op `accountingMonth`（12.05-MEDIA.1 從原始碼重建時遺漏，導致「統計」月曆顯示「資料剛更新…」錯誤）。原始碼 index.ts 也已補上。無資料庫變更。Rollback: `party-api-12.08-ZODIAC.5.js` at commit `907dc61c7d9cb7abf81e2c8fb82b6363db91c0af`.

12.11-ABI.1 = STATS.1 + AI 小阿碧（op `abiChat`）與依歌曲情緒抽歌（op `playerSongMatch`，星座抽歌用）。需要 migration `202612110001_catalog_moods.sql`、`202612110002_abi_chat.sql`。`ABI_AI_DISABLED=true` 可只關掉小阿碧的 AI。Rollback: `party-api-12.09-STATS.1.js` at commit `7d2cb002ffd9216e2190ed8762e8131a581f4cca`，資料庫用 `ops/*-rollback-20261211.sql`。

12.25-ADD.2 = CAT.1 plus 一次加好幾首待播（onBehalfBatch，整批成功或整批不成立）、提1／提滿（quotaHold）、玩家愛聽的歌
（playerLoves／playerFavSet／playerFavOrder）、玩家看別的主播收藏過的歌（lovedElsewhere）。需要先套
`202612250001_player_song_favs.sql`；`202612250002_host_board_quota_hold.sql` 讓主持看板跟著算占位。
退回：重新部署 `party-api-12.24-CAT.1.js`；資料庫是新增的，不用跟著退（要拆的話用 `ops/player-song-favs-rollback-20261225.sql`
和 `ops/host-board-quota-hold-rollback-20261225.sql`）。

12.25-GAME.1 = ADD.2 plus 阿碧遊戲屋「歌歌躲貓貓」（op `gameHome`／`gameStart`／`gameFinish`：偷藏了沒、歌歌找主人、意象猜歌，
猜歌賺小魚；只開放 `space-001`）。需要先套 `202612250003_song_game.sql`（只新增兩張表與函式）。
退回：重新部署 `party-api-12.25-ADD.2.js`；資料庫是新增的，不用跟著退（要拆的話用 `ops/song-game-rollback-20261225.sql`）。

12.25-GAME.2 = GAME.1 plus 修正：遊戲三個 op 驗身分時不帶「目前頁面的主播」（原本主播停在別人的頁面開遊戲會回「請先登入」，
網站可能因此把主播登出）。無資料庫變更。退回：`party-api-12.25-GAME.1.js`（要整個拿掉遊戲用 `party-api-12.25-ADD.2.js`）。

12.25-GAME.3 = GAME.2 plus 「歌歌躲貓貓」八種新玩法（`gameStart` 多認得 emoji、cat、mask、cards、chain、find、work、year；op 沒有增加）。
需要先套 `202612250004_song_game_more.sql`、`202612250005_song_game_clue_words.sql`，並匯入 `papa_catalog_game_facts`
（內容在私人 repo papa-ai-hub 的 `projects/pa-party-song-game/題庫/`，不放這裡；表是空的時候新玩法會回「歌還不夠出題」，舊玩法照常）。
退回：先退前端，再重新部署 `party-api-12.25-GAME.2.js`；資料庫可以不動（舊版只會出原本三種），要拆的話用 `ops/song-game-more-rollback-20261225.sql`。

（網站檔案的版本字樣是 12.25-GAME.4、GAME.5：GAME.3 的網址在部署完成前先被抓過一次，換一個新字樣避免有人拿到舊快取；GAME.5 只調淺色主題的粉色，伺服器都沒有差別。
以後要確認有沒有部署完，抓網址時自己加 `?check=隨機字`，不要先抓正式的 `?v=` 網址。）

12.26-FATE.1 = GAME.3 plus `drawAvoid` 記錄「骰到這首」時多回 `sungAt`（這位主播 14 天內最後一次唱這首的時間，沒有是誰點的），
給首頁抽歌卡片寫「幾天前唱過」。先套 `202612260001_draw_sung_at.sql`（沒套也不會壞，只是玩家看不到幾天前唱過）；
同一批的 `202612260002_game_board_together.sql` 讓本週小魚榜主播和玩家排在同一張（只改資料庫函式，party-api 不用動）。
退回：重新部署 `party-api-12.25-GAME.3.js`；資料庫可以不動，要拆的話用 `ops/draw-sung-at-rollback-20261226.sql`、`ops/game-board-together-rollback-20261226.sql`。

12.28-GAME.8 = SNOW.6 plus 小魚新規則：多一個 op `gameHint`（買提示，花罐子裡的 10 條小魚，由資料庫扣）。
需要先套 `202612280012_game_fish_rules.sql`（答對一題 1 條、連中 5／10 題各 +1、一局最多 12 條、結算壓上限和最短時間、不設每天上限）。
退回：先退前端，再重新部署 `party-api-12.28-SNOW.6.js`，資料庫跑 `ops/game-fish-rules-rollback-20261228.sql`（買提示扣掉的小魚會留著）。

12.29-BOARD.1 = GAME.8 plus 小魚榜名字：多一個 op `gameName`（自己在榜上的名字要公開還是匿名，只能改自己的）。
需要 `202612290003_game_board_names.sql`；沒套之前網站不會出現按鈕，也不會呼叫這個 op，所以伺服器、網站先上，資料庫最後套。
退回：先退前端，再重新部署 `party-api-12.28-GAME.8.js`，資料庫跑 `ops/game-board-names-rollback-20261229.sql`（誰選過匿名的紀錄會留著）。

12.29-OPEN.1 = BOARD.1 plus 主播「開通」：還沒開通的主播只放行待播頁用得到的 op（`streamer-level.js` 的名單，沒列到的一律擋），多一個 op `platformStreamerLevel`（只有總裁）。
需要先套 `202612290002_streamer_trial.sql`；`host-board` 也要一起部署（自己是誰：先認已開通的主播，再認看板上手動的那一筆）。
退回：先把還沒開通的主播勾回「開通」或改停用，再退前端、重新部署 `party-api-12.29-BOARD.1.js`，資料庫跑 `ops/streamer-trial-rollback-20261229.sql`。

12.29-JOIN.2 = OPEN.1 plus 登入畫面的「找不到我，通知總裁」和「忘記密碼，找總裁」：多四個 op（`joinCreate`、`joinStatus` 沒登入也能用；`joinPending`、`joinDecide` 只有總裁）；`platformStreamerLogin`、`setStreamerAccount` 換好密碼後順手把那位主播的「忘記密碼」標成處理好了。
需要先套 `202612290010_join_requests.sql`。
退回：先退前端，再重新部署 `party-api-12.29-OPEN.1.js`，資料庫跑 `ops/join-requests-rollback-20261229.sql`（已經審核建好的玩家檔案會留著）。

01.01-GAME.11 = SPEED.1 plus 小遊戲「答案怪怪的」回報：多一個 op `gameReport`（玩家、主播回報自己三天內玩過的題；不通知任何人）。
需要先套 `202701010011_game_report.sql`（同時讓還在查的題先不出）。
退回：先退前端，再重新部署 `party-api-01.01-SPEED.1.js`（commit `8ea8ca6`），資料庫跑 `ops/game-report-rollback-20270101.sql`（回報紀錄會留著，停出的題全部回來）。

01.01-NOTICE.1（已上線 2027-01-01 05:24，party-api v169，提交 e221e86）= GAME.11 plus 「發通知」：公告、群發私訊、推播同一個入口（op `ntOpen／ntCount／ntTwin／ntSend／ntList／ntResult／ntCancel／ntRemove`），玩家讀得到平台公告，公告推播點了直接打開那一則。
需要先套 `202701010020_notice_send.sql`（加欄位和函式，舊的公告、群發照樣讀得到）。
退回：先退前端，再重新部署 `party-api-01.01-GAME.11.js`，資料庫跑 `ops/notice-send-rollback-20270101.sql`（發過的留著，還沒到時間的會取消）。

01.01-CONFIRM.1（已上線 2027-01-01 08:12，party-api v170，提交 360992d；畫面 58fe79b）= NOTICE.1 plus 「歌本待確認」：主播自己確認好像打錯的歌，確認完直接進共同曲庫（op `songConfirmCount／songConfirmList／songConfirmAnswer`，要有管理歌曲的權限）；總裁的「新歌核對」只剩兩位主播寫的不一樣才要決定（`catalogCheckDecide` 多 `theirs／mine／apart`），`catalogChecks` 多一種 `waiting`。
需要先套 `202701010040_song_confirm.sql`（只加函式、換三個函式，不改表、不動歌）。
退回：先退前端，再重新部署 `party-api-01.01-NOTICE.1.js`（commit `e221e86`），資料庫跑 `ops/song-confirm-rollback-20270101.sql`（主播確認好的都留著）。

01.03-BDAY.1（已上線 2027-01-02 23:44，party-api v174，提交 7419aff）= 01.03-WRITE.1 plus 主播也能改玩家生日（怕怕 1/2 23:42 說「生日上線，不寫日誌」）：`player` 多收 `birthday`，主播和總裁都能改；玩家還沒自己填過的，記一個 `birthdayAsk`，玩家第一次進來還是要自己填，跟主播填的不一樣會請他選，以他選的為準。
不用套資料庫。畫面 1.3-BDAY.1 跟共用那份要同時上（規則的指紋變了）。
退回：先退前端（main 退掉 1.3-BDAY.1 那幾個提交），再重新部署 `party-api-01.03-WRITE.1.js`（commit `644b507`）。改過的生日會留著；`birthdayAsk` 沒人讀也不影響。
