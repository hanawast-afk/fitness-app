# fitness-app: BURN UP!（筋トレ記録）

「週3日・1回3分から」の筋トレを続けるための記録アプリ。日本語・簡潔に話すこと。

## 現状
- アプリ名は「BURN UP!」。静的サイト（GitHub Pages）。ビルド不要・外部ライブラリなし。
- 2026-12-14 に design.md の v2（見本 mock/ の画面）を本番に入れた。ファイル構成: `index.html`（シェル）/ `css/app.css`（共通の土台）＋ `css/v2.css`（v2の見た目）/ `js/monsters.js`（バディ20体のインラインSVG。`MON_IMG` に画像があるバディは画像を使う。通常の姿は `chara/c01.png` の腕立てリスと `chara/buddies/c02.webp`〜`c20.webp`。進化の姿は `chara/buddies/evo/`）/ `js/core.js`（データ・移行・ゲームロジック。DOMに触らない）/ `js/ui.js`（4タブのUI・演出）/ `chara/*.webp`（旧トレーナーの表情画像と、2026-12-29にアプリから外した「シルバー」の絵 `card-silver.webp`。Satoshiさんの資産なので消さない）/ `chara/trainers-fire-water-concept.jpg`（新しいトレーナー🔥ホムラ・💧シズクのイメージ。アプリ未使用）/ `chara/trainer-futaba-concept.jpg`（🌱フタバのイメージ。アプリ未使用）/ `chara/_draft/`（画像の試作置き場。git の対象外）。
- トレーナーはホムラ（腕立て）・シズク（腹筋）・フタバ（お尻）。2026-12-25 から「夜明けを運ぶ三人」の旅立ちの姿をホーム・成長・手紙・記録後に表示。`js/ui.js` の `TRAINERS` / `TRLINES` / `dawnProfile` と `chara/dawn/` の WebP（左から3人の横長画像）を使う。旧表情画像は残す。成長タブを直接開くリンクは `#dawn`、コレクションのアマテラスは `#amaterasu`。
- 進化を試すのは保存なしの `mock/dawn.html`。共通Lv.30を想定して好きな順に計6回。体験版は本番の保存データを読み書きせず、進化を引き継がない。ルールは notes/2026-12-25-トレーナーの進化のルール.md、本番との区別は notes/2026-12-25-夜明けの三人と進化体験版.md。
- `v1/` は前の版の画面（4タブ・卵ガチャ・石など）をそのまま残した避難先。設定の「前の版の画面を開く」から行ける。同じデータ（同じ localStorage）を読み書きする。
- v2 の流れ: ホームの「今日の番」（腕立て→腹筋→お尻の順番）で動画を選んで開く→戻って顔5つで記録（2ステップ。途中状態は `fitness-app-today-v1` に保存）。終わると「もう1セット」。週の5フロア（3日目=中ボスでトレーナーEXP+100、5日目=ボス。カードの入手は下のコレクションの項）。トレーナーEXPは3人共通（その日の1セット目+20、2セット目以降+10）。XP・Rank の式は前と同じ（水曜ブーストとリーダー補正はなし）。
- 成長タブ: 種目ごとの力だめし（月1回の数字）・8週のセット数・使った動画、カレンダー、記録一覧（編集・削除）。写真は未実装。設定: 種目ごとの動画（追加・削除、YouTubeのタイトル自動入力）、段階、お尻の重り、テーマ、音、バックアップ。
- 卵とバーンストーンはデータに残すが v2 では出さない（扱いは未定）。プレゼントBOXの中身はトレーナーEXP+50 に変えた。
- データはその端末のブラウザ内（localStorage、キー `fitness-app-v1`、UI状態は `fitness-app-ui-v1`、SRカード既読は `fitness-app-cards-v1`（`v1/` だけが使う）、今日の途中状態は `fitness-app-today-v1`）だけに保存する。サーバーには送らない。v2 の初回起動時に、元のデータを `fitness-app-v1-before-v2` に丸ごと1回だけ写してある（戻すときの保険）。
- 保存データ: `records`（v1と同じ形。任意で `mode:"sets"`/`sets`、v2 で `round`（その日の何セット目）・`v`（使った動画のYouTube ID）・`lv`（その日の段階）を追加）、`menus`（種目ごとの動画・段階・重り。`vdef` はもう配った既定の動画の ID。後から `VIDS0` に足した既定の動画は、使っている人の一覧にも一度だけ足し、自分で消した動画は戻さない）、`tests`（力だめし）、`mon`（所持バディ、リーダー、卵、石、`mid3`/`boss5`（中ボス・ボスを済ませた週）、`v2since`、`mail`/`mailSent` ほか）、`settings`、`rewards`、`cards`（旧パック）、`schema:2`。種目名は「腕立て」「腹筋」「お尻のピラティス」のままで、`exKeyOf()` で push/abs/glute に対応させる。
- 移行（`migrate()`、一度だけ）: 旧カードはバディに、未開封パックは卵に換えた（v1時代の処理）。v2 の報酬は `v2since` の週から数える（過去の週にさかのぼって配らない）。
- バックアップは version:2（records の形は同じ。menus と tests も含む）。v1 の書き出しも読み込める。
- 設計は `design.md`。まだ決めていない・作っていないもの: 力だめしの細部、進化、写真、残った卵と石の扱い。
- `mock/index.html` は design.md の UI の見本（保存キーは `burnup-mock-v1`。本番データに触れない）。公開URLはアプリの `/mock/`。

- 2026-12-29 キャラは「トレーナー＝伴走者（成長タブの先頭）」と「コレクション＝集めるカード（旧BOXタブ）」の2つに分ける。コレクションは22枚を1つの一覧にし、難しさはコモン・レア・超レア・レジェンド（レイシア・アマテラス）で表す。★・英雄・仲間モンスターの欄は使わない。画面は `js/ui.js` の `viewBox` / `legendCards` / `monsterCards`。経緯は notes/2026-12-29-コレクションの整理.md。
- 2026-12-29 入手：週3日目にコモンかレア1枚、週5日目に超レア1枚（引くカードがなければトレーナーEXP+200）。レイシア累計3日、アマテラス累計6日。シルバーは2026-12-29に外し、コンセプトから考え直す（未定）。進化：出会ってから「週3日できた週」の累計で、コモン1・レア2・超レア3週（`EVO_WEEKS`）、レジェンド2週と6週（`LEGEND_WEEKS`）。連続でなくてよく、休んでも減らない。モンスターの週数は `mon.owned[id].w`。`mon.silver` は外す前に出会った日付で、使わないが消さずに残す。レイシアの `day10`/`day20` とアマテラスの `day12`/`day24` は、日数で進化していた頃の名前を互換のため残したもの。日数で届いていた姿は `keepDayForms()` が一度だけ引き継ぐ（`mon.evoWeeks`）。見本は `mock/collection.html`、前の案は `mock/box.html`。
- 2026-12-29 アマテラスの達成判定は `js/core.js` の `amaProgress`（累計6日で降臨、その後は週数）。保存は任意項目 `mon.ama`（`day6`/`day12`/`day24`＝達成日、`seen`＝演出を見終えた段階数）。記録を消しても獲得は残る。演出は `js/ama-fx.js` の `showAmaFx`（canvas と合成音。保存に触れない）で、記録後の `showResult` のあとに流れる。見ていない演出はホームとコレクションから見られる。保存なしの体験版は `mock/amaterasu.html`。詳細は notes/2026-12-29-アマテラスの降臨と進化の演出.md。
- 2026-12-29 動くカード：アマテラスの「朝焼けの天衣」（中間の姿）だけ、鑑賞画面で10秒ループで動く。`js/ama-live.js`（WebGL。`mountAmaLive` が静止画の上に重ねる）と `chara/heroes/amaterasu/live/*.webp`（背景・体・腕・決めポーズ・閉じた目）。解放済みの姿を開いたときだけ読み込む。動きを減らす設定と通信量の節約中は「動かす」を押すまで動かさず、失敗したら静止画のまま。保存に触れない。体験は `mock/amaterasu.html`、テストは `tests/ama-live.cjs`。詳細は notes/2026-12-29-アマテラスの動くカード.md。
- 2026-12-30 記念カード2枚「炎と雫」（ホムラ＆シズク。腕立て・腹筋 各5日）と「芽吹き」（フタバ。お尻10日）をコレクションに追加し、全24枚。レア度はレジェンドだが、進化せず、ボス戦にも出ない（`LEGEND_IDS` に入れない）。定義は `js/core.js` の `MEMORY`、判定は `memProgress`（過去の記録も数える）。保存は任意項目 `mon.memory`（出会った日と `seen`）で、記録を消しても残る。画面は `js/ui.js` の `showMemory`、絵は `chara/memory/`。テストは `tests/memory-app.cjs`、見本は `mock/memory.html`。詳細は notes/2026-12-29-思い出カード.md。
- 2026-12-21 旧バディはキャラカード。mon.owned と mon.leader は旧版互換のため維持。mon.trainerExp は初回に旧所持EXP合計で初期化し、100ごとに共通Lvが上がる。mock/trainer.html は過去の試作。動画の分析方法は notes/2026-12-21-カード図鑑と動画研究.md。

- 2026-12-21 記録直後の成長演出と再生は js/ui.js の showResult。直近の再生用データは fitness-app-today-v1 の result。記録・報酬は再生時に変更しない。mock/result.html で演出と未獲得のカードの裏面を確認できる。

- 2026-12-29 ホームの枠：線の箱をやめ、枠ごとに「場所」の絵（`chara/home/*.webp`）と札を持たせた。見た目は `css/home.css`、組み立ては `js/ui.js` の `todayFrame()`（今日の番。トレーナーとセリフもこの中）と `homeRow()`（手紙・力だめし・日誌・知らせ）。絵の上は両テーマとも白い文字。ホームに行を足すときは `homeRow()` を使う。成長・コレクション・設定の枠は `placePanel()`（上に場所の絵と見出し、下に中身）。成長＝修練の記録、コレクション＝仲間のいる世界、設定＝旅の拠点。新しい枠を足すときも線だけの箱にせず、場所を決めて絵を付ける。詳細は notes/2026-12-29-ホームの枠と絵.md。

- 2026-12-29 トレーナーの進化は「章」で進む。最初はホムラの1章（次の章は下の 2027-01-01 の項）。進み具合と保存は `js/core.js` の `chapterProgress` / `evolveChapter`（任意項目 `mon.chapter`：`since`/`ready`/`evolved`/`read`。筋トレした日を数え、6日で嵐の夜）。物語・一言・進化の画面は `js/chapter.js` と `css/chapter.css` で、見本 `mock/chapter.html` と共用。描画と音は `mock/dawn-fx.js`・`mock/dawn-sound.js`（本番も読む）。いまの姿は `trainerStage(k)` で決め、絵を出すときは段階を直接書かない。テストは `tests/chapter-core.cjs`・`chapter.cjs`・`chapter-app.cjs`。経緯と未決は notes/2026-12-29-進化を章にする.md。

- 2026-12-29 週のボス戦を本番に試験反映。**週数が入る（進化する）のは、ボス戦に連れて行った3枚だけ**（上の「持っているカード全部に入る」「記録から数える」は古い）。計算は `js/core.js` の `battleNow`（今の状態。保存しない）/ `battleAttack` / `growParty` / `setParty`、画面は `js/ui.js` の `battlePanel` / `partySheet`、攻撃の演出は `js/battle.js` の `playBattle`（保存に触れない）、見た目は `css/battle.css`。数字は `BT` / `BT_POW` にまとめてある。
  - 保存は任意項目 `mon.battle`。レジェンドの週数は `mon.battle.w`、モンスターは今までどおり `mon.owned[id].w`。攻撃ずみの日は `hit` に残し、記録を消して入れ直しても二重に攻撃しない。始まる前のデータは `fitness-app-v1-before-battle` に1回だけ写してある。
  - あと3回（2026-12-30 に「小さな挑戦」から置き換え）：動画が終わったあとに同じ動きを足す。3種目共通で、動画の中身に左右されない。記録に任意の `trial` / `plus`（足した回数。`done` は旧版互換で常に1）。同じ種目で3日できると `menus.<種目>.lv` が上がり、3→5→8回と増えて8回で止まる（日数は `menus.<種目>.ok`、回数は `PLUS` / `plusReps`）。押すのは動画から戻ったあとの `plusToggle`。見本 `mock/boss.html` は前の「小さな挑戦」のまま。詳細は notes/2026-12-30-あと3回.md。
  - 「中ボス・ボス」は週3日目・5日目の呼び名としては使わない（週のボスと紛らわしいため）。見本は `mock/boss.html`。詳細は notes/2026-12-29-週のボス戦とカードの使い道.md。

- 2026-12-30 「命が宿る」の見本：`mock/awaken.html`（保存なし、本番は未反映）。「あと3回」を足した日が5日（仮）で「朝焼けの天衣」が動き出す。動く絵と音は `js/ama-live.js` と `js/ama-fx.js` を使う。テストは `tests/awaken.cjs`。詳細は notes/2026-12-30-動くカードに意味を持たせる.md。

- 2027-01-01 シズクとフタバの章を本番に反映。ホムラの章のあと「次は、誰を助ける？」で選ぶと始まり、途中では変えられない。計算と保存は `js/core.js` の `chapterNow`（いまの章。なければ ""）/ `startChapter` / `chapterProgress(k)` / `evolveChapter(k)`、物語と台詞は `js/chapter.js` の `CHAPTERS`（見本 `mock/chapter2.html` と共用）、ホームは `js/ui.js` の `chapterHome` / `chapterChoose` / `chapterPast`。
  - 保存は任意項目 `mon.chapters`（`abs` / `glute`。形は `mon.chapter` と同じ）。ホムラの `mon.chapter` はそのまま。日数は選んだ日から数え、その日の記録がもうあれば次の日から。
  - テストは `tests/chapter-core.cjs`・`chapter-next-app.cjs`（本番）・`chapter2.cjs`（見本）。詳細は notes/2026-12-31-シズクとフタバの章.md。

- 2027-01-01 友達にも渡せるようにした。記録が1件もない人には、ホームの一番上に案内 `firstGuide()`（`js/ui.js`）を出す。最初の記録で消える。個人用の初期値（アンクルウェイト）は新しい人には入れず、保存ずみの値はそのまま。共有用の画像は `icons/share.jpg`、検索には出さない（noindex）。main に push すると友達の画面にもすぐ反映される。テストは `tests/first-app.cjs`。詳細は notes/2027-01-01-友達に公開する.md。


- 2027-01-03 週のボス3体と裏ボスは画像（`chara/boss/b0〜b3.webp`。`js/monsters.js` の `enemyArt` が `boss:true` の敵に使う）。道中の敵は図形のまま。キャラの絵を足すときは、絵柄の見本と避けるもの（アメコミ風）を notes/2027-01-03-週のボスの絵.md で確認する。

## 変更するときの注意
- **デザインのルール（2026-12-20）**：文字サイズ・角丸・余白は `css/app.css` 先頭のトークン（`--fs-*` `--r-*` `--sp-*`）だけを使い、その場で数値を決めない。色は「種目の3色（`--c-fire` など）＝その種目」「`--pri`（白／ライトは紺）＝操作」「`--acc`（金）＝ごほうび」。目立たせるのは今日の番だけ。アイコンに絵文字を増やさない。
- **記録が消えるのが最悪の事故。** localStorage のキーとデータ形式（`records` 配列）を壊さない。`mon` / `settings` / `rewards` / `cards` は後から足した任意項目で、無い古いデータは `normState()` が補う。形式を変えるなら `core.js` の移行に足す。形式を変えるなら、読み込み時に古い形式を移行する処理を入れる。
- 今のトーン（できた日を褒める・休んでも責めない）と、スマホ縦画面での押しやすさを保つ。
- **自動テストは音を消して実行する。** 画面に出ないブラウザでも、効果音がオンだと Mac のスピーカーから鳴る。Playwright では `goto` の前に次を入れる（音の処理は動いたまま、出力だけ止まる。`settings.sound` は true のままでよい）。
  `await page.addInitScript(() => { const c = AudioNode.prototype.connect; AudioNode.prototype.connect = function (d, ...a) { return d instanceof AudioDestinationNode ? d : c.call(this, d, ...a); }; });`
  動画や音声ファイルを再生するテストでは、その要素も `muted` にする。

## 運用ルール（必須）
- **作業で決まったことは decisions.md に日付つきで追記し、コミットして push する。機密は書かない。**
- **push 先は main**。作業用ブランチ（claude/…）に残すと次のセッションが読めないので、作業が終わったら main に直接 push する（2026-11-19 Satoshi承認）。
- **壁打ち・相談の中身は notes/ に残す。** 結論だけでなく、背景・こだわり・検討して却下した案など「細かい判断」を `notes/YYYY-MM-DD-テーマ.md` に書く（書き方は notes/README.md）。
- AGENTS.md は CLAUDE.md と同内容（Codex用）。変更時は両方を更新する。

## 禁止
- 秘密情報（トークン、ログイン情報）を書かない。リポジトリを公開・削除しない。
