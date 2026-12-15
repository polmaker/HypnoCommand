import { expect, test } from '@playwright/test';

// 1x1 PNG ダミー画像（最小限の有効PNG）
const DUMMY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test.describe('HypnoCommand 2ブラウザ同時接続 E2Eテスト', () => {
  test('全フロー検証：ルーム作成→役割排他→指示/タイマー→ルーレット→リアクション→音声/写真→ギブアップ→役割交代', async ({
    browser,
  }) => {
    // 2つの独立したBrowserContext（ホスト側・ゲスト側）を作成
    const hostContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      permissions: ['microphone'],
    });
    const guestContext = await browser.newContext({
      viewport: { width: 390, height: 844 }, // スマホ縦画面
      permissions: ['microphone'],
    });

    const hostPage = await hostContext.newPage();
    const guestPage = await guestContext.newPage();

    try {
      // 1. ホストがルームを作成し、発行されたURLにゲストが入室できること
      await hostPage.goto('/');
      await hostPage.screenshot({ path: 'test-evidence/screenshots/01-top-page.png' });
      await hostPage.getByTestId('create-room-btn').click();
      await expect(hostPage).toHaveURL(/\/room\/[a-zA-Z0-9-]+/);

      const inviteUrl = await hostPage.getByTestId('invite-url-input').inputValue();
      expect(inviteUrl).toContain('/room/');

      await guestPage.goto(inviteUrl);
      await expect(guestPage.getByTestId('peer-count-badge')).toContainText('2 / 2 人');
      await expect(hostPage.getByTestId('peer-count-badge')).toContainText('2 / 2 人');

      // 2. 役割選択（「指示する側」と「される側」）の排他制御とゲーム開始の同期
      await hostPage.getByTestId('select-role-S').click();
      await expect(hostPage.getByTestId('select-role-S')).toContainText('あなた');

      // ゲスト側では「S」が無効化され「相手が選択中」になっていること
      await expect(guestPage.getByTestId('select-role-S')).toBeDisabled();
      await expect(guestPage.getByTestId('select-role-S')).toContainText('相手が選択中');

      // ゲストが「M」を選択
      await guestPage.getByTestId('select-role-M').click();
      await expect(guestPage.getByTestId('select-role-M')).toContainText('あなた');
      await guestPage.screenshot({ path: 'test-evidence/screenshots/02-lobby-role-lock.png' });

      // ホストがゲーム開始
      const startBtn = hostPage.getByTestId('start-game-btn');
      await expect(startBtn).toBeEnabled();
      await startBtn.click();

      // 双方の画面がプレイ画面に遷移
      await expect(hostPage.getByTestId('dominant-view')).toBeVisible();
      await expect(hostPage.getByTestId('m-screen-preview')).toBeVisible();
      await expect(hostPage.getByTestId('m-audio-monitor')).toContainText('心拍音');
      await expect(guestPage.getByTestId('submissive-view')).toBeVisible();

      // スクロールが正常に効くことを検証（S側・M側とも縦にスクロールできること）
      await hostPage.setViewportSize({ width: 390, height: 600 });
      await hostPage.mouse.move(195, 300);
      await hostPage.mouse.wheel(0, 400);
      await expect
        .poll(async () => hostPage.evaluate(() => window.scrollY))
        .toBeGreaterThan(0);
      await hostPage.evaluate(() => window.scrollTo(0, 0));
      await hostPage.setViewportSize({ width: 1280, height: 800 });

      // 3. 指示側からのテキスト指示（タイマーなし完了→5秒タイマー自動消去→S側クリア→30秒指示）
      // 3-a: タイマーなし指示をEnterで送信→S側入力中気配→M側の「完了した」ボタンで消去＆S側へ通知
      await hostPage.getByTestId('command-timer-select').selectOption('0');
      await hostPage.getByTestId('command-input').fill('深呼吸を3回して');
      await expect(guestPage.getByTestId('dominant-presence-bar')).toContainText(
        '命令を打っています'
      );
      await hostPage.getByTestId('command-input').press('Enter');
      await expect(guestPage.getByTestId('current-command-text')).toHaveText(
        '深呼吸を3回して'
      );
      await guestPage.getByTestId('complete-command-btn').click();
      await expect(guestPage.getByTestId('current-command-card')).toBeHidden();
      await expect(guestPage.getByTestId('waiting-command-card')).toBeVisible();
      await expect(hostPage.getByTestId('dominant-active-command')).toBeHidden();
      await expect(hostPage.getByTestId('reaction-timeline')).toContainText(
        '指示完了: 「深呼吸を3回して」'
      );

      // 3-b: タイマー付き指示（5秒）は期限切れ後にM側・S側双方から自動で削除されること
      await hostPage.getByTestId('command-input').fill('5秒だけ静止して');
      await hostPage.getByTestId('command-timer-select').selectOption('5');
      await hostPage.getByTestId('send-command-btn').click();
      await expect(guestPage.getByTestId('current-command-text')).toHaveText(
        '5秒だけ静止して'
      );
      await expect(guestPage.getByTestId('command-countdown')).toBeVisible();
      await expect(guestPage.getByTestId('current-command-card')).toBeHidden({
        timeout: 8000,
      });
      await expect(guestPage.getByTestId('waiting-command-card')).toBeVisible();
      await expect(hostPage.getByTestId('dominant-active-command')).toBeHidden();

      // 3-c: テキスト指示（30秒）送信とS側クリア、再送信
      await hostPage.getByTestId('command-input').fill('すぐ消すテスト');
      await hostPage.getByTestId('command-timer-select').selectOption('30');
      await hostPage.getByTestId('send-command-btn').click();
      await expect(guestPage.getByTestId('current-command-text')).toHaveText(
        'すぐ消すテスト'
      );
      await hostPage.getByTestId('clear-command-btn').click();
      await expect(guestPage.getByTestId('current-command-card')).toBeHidden();

      await hostPage.getByTestId('command-input').fill('そのまま30秒動かないで');
      await hostPage.getByTestId('command-timer-select').selectOption('30');
      await hostPage.getByTestId('send-command-btn').click();

      await expect(guestPage.getByTestId('current-command-text')).toHaveText(
        'そのまま30秒動かないで'
      );
      await expect(guestPage.getByTestId('command-countdown')).toBeVisible();

      // 3-d: 案1（タイマー裏切り延長 +15s & 時間停止 FREEZE）
      await hostPage.getByTestId('extend-command-btn').click();
      await expect(guestPage.getByTestId('pachinko-cutin-overlay')).toContainText(
        '延長確定 +15秒!!'
      );
      await hostPage.getByTestId('freeze-command-btn').click();
      await expect(guestPage.getByTestId('command-countdown')).toContainText(
        '停止中'
      );
      await hostPage.getByTestId('freeze-command-btn').click();

      // 3-e: 案2（強制ドM変換）& 案6（無反応監視）& 案5（ギブアップ妨害）
      await hostPage.getByTestId('toggle-force-positive-btn').click();
      await expect(guestPage.getByTestId('force-positive-badge')).toBeVisible();
      await guestPage.getByTestId('reaction-btn-react-limit-2').click();
      await expect(hostPage.getByTestId('reaction-timeline')).toContainText(
        'もっと厳しくしてください♡'
      );
      await hostPage.getByTestId('toggle-force-positive-btn').click();

      await hostPage.getByTestId('toggle-nag-monitor-btn').click();
      await expect(guestPage.getByTestId('nag-monitor-bar')).toBeVisible();
      await hostPage.getByTestId('toggle-nag-monitor-btn').click();

      await hostPage.getByTestId('sabotage-giveup-btn').click();
      await expect(guestPage.getByTestId('pachinko-cutin-overlay')).toContainText(
        'ギブアップ阻止!!'
      );
      await expect(guestPage.getByTestId('giveup-hold-btn')).toBeDisabled();
      await hostPage.getByTestId('lock-giveup-btn').click();
      await expect(guestPage.getByTestId('giveup-hold-btn')).toBeEnabled();

      // 3-f: フィニッシュ許可カウントダウン（開始→懇願→巻き戻し→フリーズ→寸止め中断→0秒フェイク裏切り→即時許可→完了報告）
      await hostPage.getByTestId('finish-duration-select').selectOption('10');
      await hostPage.getByTestId('start-finish-countdown-btn').click();
      await expect(guestPage.getByTestId('finish-countdown-overlay')).toBeVisible();
      await guestPage.getByTestId('finish-plea-btn').click();
      await expect(guestPage.getByTestId('finish-plea-btn')).toContainText('1回目'.replace('回目', '回'));

      await hostPage.getByTestId('finish-rewind-btn').click();
      await expect(guestPage.getByTestId('pachinko-cutin-overlay')).toContainText(
        '+10秒巻き戻し!!'
      );
      await hostPage.getByTestId('finish-freeze-btn').click();
      await expect(guestPage.getByTestId('finish-countdown-overlay')).toContainText(
        '寸止め FREEZE'
      );
      await hostPage.getByTestId('finish-freeze-btn').click();
      await hostPage.getByTestId('finish-abort-btn').click();
      await expect(guestPage.getByTestId('finish-countdown-overlay')).toBeHidden();
      await expect(guestPage.getByTestId('pachinko-cutin-overlay')).toContainText(
        'ダメ♡ 寸止め中断!!'
      );

      // 3秒＋0秒フェイク仕込みON → 0秒到達で裏切り発動＆自動やり直し → 即時許可で解放
      await hostPage.getByTestId('finish-duration-select').selectOption('3');
      await hostPage.getByTestId('finish-fake-setup-toggle').click();
      await hostPage.getByTestId('start-finish-countdown-btn').click();
      await expect(guestPage.getByTestId('finish-countdown-overlay')).toBeVisible();
      await expect(guestPage.getByTestId('pachinko-cutin-overlay')).toBeVisible({
        timeout: 6000,
      });
      // 自動やり直しでカウント継続中 → 今すぐ許可
      await hostPage.getByTestId('finish-grant-now-btn').click();
      await expect(guestPage.getByTestId('finish-granted-headline')).toHaveText(
        'イっていいよ♡'
      );
      await guestPage.getByTestId('finish-dismiss-btn').click();
      await expect(guestPage.getByTestId('finish-countdown-overlay')).toBeHidden();
      await expect(hostPage.getByTestId('reaction-timeline')).toContainText(
        '【フィニッシュ完了♡】'
      );

      // 4. ルーレットのパック切替・カスタム追加、回転実行と停止結果の双方同期
      await hostPage.getByTestId('toggle-roulette-editor').click();
      await expect(hostPage.getByTestId('roulette-editor-panel')).toBeVisible();
      // ペット・羞恥パックへ切り替え
      await hostPage.getByTestId('pack-btn-pet_shame').click();
      await expect(hostPage.getByTestId('roulette-editor-panel')).toContainText(
        '子犬モード（1分間）'
      );
      await hostPage.getByTestId('roulette-new-title').fill('カスタム催眠テスト');
      await hostPage.getByTestId('roulette-add-btn').click();
      await expect(hostPage.getByTestId('roulette-editor-panel')).toContainText(
        'カスタム催眠テスト'
      );
      await hostPage.getByTestId('toggle-roulette-editor').click();

      // 4-b. 追い込みコントロール（追い打ちパルス・ギブアップ封印・リアクション禁止）の同期検証
      await hostPage.getByTestId('punish-pulse-btn').click();
      await hostPage.getByTestId('lock-giveup-btn').click();
      await expect(guestPage.getByTestId('giveup-hold-btn')).toBeDisabled();
      await expect(guestPage.getByTestId('giveup-hold-btn')).toContainText('ギブアップ封印中');
      await hostPage.getByTestId('lock-giveup-btn').click();
      await expect(guestPage.getByTestId('giveup-hold-btn')).toBeEnabled();

      await hostPage.getByTestId('lock-reaction-btn').click();
      await expect(guestPage.getByTestId('reaction-lock-badge')).toBeVisible();
      await expect(guestPage.getByTestId('reaction-btn-react-shaken-1')).toBeDisabled();
      await hostPage.getByTestId('lock-reaction-btn').click();
      await expect(guestPage.getByTestId('reaction-btn-react-shaken-1')).toBeEnabled();

      // 4-c. 催眠トランスモード＆サブリミナル＆効果音トグルの同期検証
      await hostPage.getByTestId('trance-message-input').fill('意識を手放しなさい');
      await hostPage.getByTestId('trigger-trance-btn').click();
      await expect(guestPage.getByTestId('hypno-trance-overlay')).toBeVisible();
      await expect(guestPage.getByTestId('trance-message')).toHaveText('意識を手放しなさい');
      await guestPage.screenshot({ path: 'test-evidence/screenshots/04-trance-mode.png' });
      await hostPage.getByTestId('end-trance-btn').click();
      await expect(guestPage.getByTestId('hypno-trance-overlay')).toBeHidden();

      await hostPage.getByTestId('subliminal-btn-逆らえない').click();
      await expect(guestPage.getByTestId('subliminal-overlay')).toContainText('逆らえない');

      await guestPage.getByTestId('toggle-sound-btn').click();
      await expect(guestPage.getByTestId('toggle-sound-btn')).toContainText('消音');
      await guestPage.getByTestId('toggle-sound-btn').click();
      await expect(guestPage.getByTestId('toggle-sound-btn')).toContainText('効果音ON');

      // 4-d. 緊急服従チェック（成功フロー＆時間切れペナルティフロー）＋ BPMメトロノーム同期
      await hostPage.getByTestId('send-obedience-btn').click();
      await expect(guestPage.getByTestId('obedience-check-modal')).toBeVisible();
      await guestPage.screenshot({ path: 'test-evidence/screenshots/05-obedience-check.png' });
      await guestPage.getByTestId('obedience-respond-btn').click();
      await expect(guestPage.getByTestId('obedience-check-modal')).toBeHidden();
      await expect(hostPage.getByTestId('obedience-status-badge')).toHaveText('服従成功');

      // 時間切れペナルティフロー（2秒）
      await hostPage.getByTestId('obedience-duration-select').selectOption('2');
      await hostPage.getByTestId('send-obedience-btn').click();
      await expect(guestPage.getByTestId('obedience-check-modal')).toBeVisible();
      await expect(hostPage.getByTestId('obedience-status-badge')).toHaveText(
        '命令不履行！',
        { timeout: 6000 }
      );
      await expect(hostPage.getByTestId('reaction-timeline')).toContainText(
        '【命令不履行】制限時間切れ'
      );

      // BPMメトロノーム同期（80 → 300 BPM シームレス変更）
      await hostPage.getByTestId('toggle-metronome-btn').click();
      await expect(guestPage.getByTestId('submissive-metronome-bar')).toBeVisible();
      await expect(guestPage.getByTestId('submissive-bpm-value')).toHaveText('80 BPM');
      await hostPage.getByTestId('bpm-preset-300').click();
      await expect(guestPage.getByTestId('submissive-bpm-value')).toHaveText('300 BPM');
      await hostPage.getByTestId('toggle-metronome-btn').click();
      await expect(guestPage.getByTestId('submissive-metronome-bar')).toBeHidden();

      // 4-e. 自動催眠モード & 自動強制追い込みモード (OVERLOAD)
      await hostPage.getByTestId('toggle-auto-hypno-btn').click();
      await expect(guestPage.getByTestId('auto-hypno-badge')).toBeVisible();
      await expect(guestPage.getByTestId('subliminal-overlay')).toBeVisible({
        timeout: 4000,
      });
      await hostPage.getByTestId('toggle-auto-hypno-btn').click();
      await expect(guestPage.getByTestId('auto-hypno-badge')).toBeHidden();

      await hostPage.getByTestId('toggle-auto-break-btn').click();
      await expect(guestPage.getByTestId('auto-break-badge')).toBeVisible();
      await guestPage.screenshot({ path: 'test-evidence/screenshots/09-overload-mode.png' });
      await hostPage.waitForTimeout(1600);
      await hostPage.getByTestId('toggle-auto-break-btn').click();
      await expect(guestPage.getByTestId('auto-break-badge')).toBeHidden();

      // ルーレット回転実行（案4：イカサマ確定先0番＝子犬モードを指定→確定停止→激アツ再回転）
      await hostPage.getByTestId('roulette-rigged-select').selectOption('0');
      await hostPage.getByTestId('spin-roulette-btn').click();
      // ゲスト側にも回転中の同期ルーレットが出現する
      await expect(guestPage.getByTestId('submissive-roulette-sync')).toBeVisible();

      // 3.6秒後の停止結果を待つ（イカサマ指定通り「子犬モード（1分間）」で停止）
      await expect(hostPage.getByTestId('roulette-result-title')).toHaveText(
        '子犬モード（1分間）',
        { timeout: 8000 }
      );
      await expect(guestPage.getByTestId('current-command-text')).toHaveText(
        '子犬モード（1分間）',
        { timeout: 8000 }
      );

      // 激アツ再回転（今のなし！再回転）
      await hostPage.getByTestId('roulette-rigged-select').selectOption('-1');
      await hostPage.getByTestId('encore-roulette-btn').click();
      await expect(guestPage.getByTestId('pachinko-cutin-overlay')).toContainText(
        '擬似連!! 激アツ再回転!!'
      );
      await expect(guestPage.getByTestId('submissive-roulette-sync')).toBeVisible();
      await expect(hostPage.getByTestId('encore-roulette-btn')).toBeVisible({
        timeout: 8000,
      });

      // 5. される側からのクイック・リアクション送信（ペット・羞恥パック時の言語崩壊文言）＋ Mind Flood
      await hostPage.getByTestId('toggle-mind-flood-btn').click();
      await expect(guestPage.getByTestId('mind-flood-overlay')).toBeVisible();
      await hostPage.getByTestId('toggle-mind-flood-btn').click();
      await expect(guestPage.getByTestId('mind-flood-overlay')).toBeHidden();

      // 5-b. Phase B: 思考上書き・強制復唱チャレンジ（誤入力エラー→正解通過＆時間切れ失敗）
      await hostPage.getByTestId('repeat-phrase-input').fill('わたしはペットです');
      await hostPage.getByTestId('send-repeat-btn').click();
      await expect(guestPage.getByTestId('repeat-challenge-modal')).toBeVisible();
      await guestPage.getByTestId('repeat-input').fill('ちがう言葉');
      await guestPage.getByTestId('repeat-submit-btn').click();
      await expect(guestPage.getByTestId('repeat-error-msg')).toBeVisible();
      await guestPage.getByTestId('repeat-input').fill('わたしはペットです');
      await guestPage.getByTestId('repeat-submit-btn').click();
      await expect(guestPage.getByTestId('repeat-challenge-modal')).toBeHidden();
      await expect(hostPage.getByTestId('repeat-status-badge')).toHaveText('復唱完了');

      await hostPage.getByTestId('repeat-duration-select').selectOption('2');
      await hostPage.getByTestId('send-repeat-btn').click();
      await expect(hostPage.getByTestId('repeat-status-badge')).toHaveText(
        '復唱失敗',
        { timeout: 6000 }
      );

      // 5-c. Phase C: おあずけ承認ゲート（案3：フェイク許可で0回リセット→本許可）& 4段階自動調教エスカレーション
      await hostPage.getByTestId('start-hold-gate-btn').click();
      await expect(guestPage.getByTestId('hold-gate-panel')).toBeVisible();
      await guestPage.getByTestId('beg-hold-gate-btn').click();
      await guestPage.getByTestId('beg-hold-gate-btn').click();
      await expect(guestPage.getByTestId('beg-hold-gate-btn')).toContainText('2回目');
      await hostPage.getByTestId('fake-approve-btn').click();
      await expect(guestPage.getByTestId('pachinko-cutin-overlay')).toBeVisible();
      await expect(guestPage.getByTestId('beg-hold-gate-btn')).toContainText('0回目');
      await hostPage.getByTestId('approve-hold-gate-btn').click();
      await expect(guestPage.getByTestId('hold-gate-panel')).toBeHidden();

      await hostPage.getByTestId('toggle-escalation-btn').click();
      await expect(guestPage.getByTestId('escalation-stage-badge')).toContainText(
        'Stage 1 / 4'
      );
      await hostPage.getByTestId('end-trance-btn').click();
      await hostPage.getByTestId('next-escalation-stage-btn').click();
      await expect(guestPage.getByTestId('escalation-stage-badge')).toContainText(
        'Stage 2 / 4'
      );
      await expect(guestPage.getByTestId('submissive-metronome-bar')).toBeVisible();
      await hostPage.getByTestId('toggle-escalation-btn').click();
      await expect(guestPage.getByTestId('escalation-stage-badge')).toBeHidden();

      // M側の一言メモをEnterで送信＋S側ライブモニターに入力中が表示されること
      await guestPage.getByTestId('reaction-note-input').fill('エンター送信テスト');
      await expect(hostPage.getByTestId('m-typing-badge')).toBeVisible();
      await guestPage.getByTestId('reaction-note-input').press('Enter');
      await expect(hostPage.getByTestId('reaction-timeline')).toContainText(
        'エンター送信テスト'
      );

      await guestPage.getByTestId('reaction-note-input').fill('ドキドキしてる…');
      await expect(guestPage.getByTestId('reaction-btn-react-shaken-1')).toContainText(
        /からだ、あつい…|くぅん…だめぇ…/
      );
      await guestPage.getByTestId('reaction-btn-react-shaken-1').click();

      await expect(hostPage.getByTestId('reaction-timeline')).toContainText(
        /からだ、あつい…|くぅん…だめぇ…/
      );
      await expect(hostPage.getByTestId('reaction-timeline')).toContainText(
        'ドキドキしてる…'
      );

      // 6. 音声録音・写真送信UIの動作確認
      // 6-a: M側音声録音（S側ライブモニターに録音中表示→停止→送信）
      await guestPage.getByTestId('start-record-btn').click();
      await expect(guestPage.getByTestId('stop-record-btn')).toBeVisible();
      await expect(hostPage.getByTestId('m-recording-badge')).toBeVisible();
      await guestPage.waitForTimeout(1100);
      await guestPage.getByTestId('stop-record-btn').click();

      await expect(guestPage.getByTestId('audio-preview-box')).toBeVisible();
      await guestPage.getByTestId('send-audio-btn').click();
      await expect(hostPage.getByTestId('received-audio-card')).toBeVisible();

      // 6-a1. S側の生の声を録音してM側へ流す（M側にS録音中の気配→ご主人様の声再生）
      await hostPage.getByTestId('dom-start-record-btn').click();
      await expect(hostPage.getByTestId('dom-stop-record-btn')).toBeVisible();
      await expect(guestPage.getByTestId('dominant-presence-bar')).toContainText(
        '声を吹き込んでいます'
      );
      await hostPage.waitForTimeout(1100);
      await hostPage.getByTestId('dom-stop-record-btn').click();
      await expect(hostPage.getByTestId('dom-audio-preview-box')).toBeVisible();
      await hostPage.getByTestId('dom-play-voice-once-btn').click();
      await expect(guestPage.getByTestId('remote-audio-indicator')).toContainText(
        'ご主人様の声'
      );
      await hostPage.getByTestId('stop-remote-audio-btn').click();
      await expect(guestPage.getByTestId('remote-audio-indicator')).toBeHidden();

      // 6-a2. C案: M側送信ボイスのエコー送り返し（ループ再生＆停止）＋ 鐘の音 ＋ A案: サウンドボード
      await hostPage.getByTestId('echo-loop-btn').click();
      await expect(guestPage.getByTestId('remote-audio-indicator')).toContainText('(ループ)');
      await hostPage.getByTestId('stop-remote-audio-btn').click();
      await expect(guestPage.getByTestId('remote-audio-indicator')).toBeHidden();

      await hostPage.getByTestId('trigger-bell-chime-btn').click();
      await hostPage.getByTestId('trigger-bell-clear-btn').click();
      await hostPage.getByTestId('trigger-bell-deep-btn').click();

      // 最小有効WAVダミーをサウンドボードへ登録してM側で再生
      const dummyWav = Buffer.from(
        'UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=',
        'base64'
      );
      await hostPage.getByTestId('soundboard-file-input').setInputFiles({
        name: 'sigh.wav',
        mimeType: 'audio/wav',
        buffer: dummyWav,
      });
      await expect(hostPage.getByTestId('play-clip-甘い吐息')).toBeVisible();
      await hostPage.getByTestId('play-clip-甘い吐息').click();
      await expect(guestPage.getByTestId('remote-audio-indicator')).toContainText('甘い吐息');
      await hostPage.getByTestId('stop-remote-audio-btn').click();

      // 6-b: 写真送信（ダミーPNGをセット→プレビュー確認→送信）
      await guestPage.getByTestId('photo-file-input').setInputFiles({
        name: 'test-photo.png',
        mimeType: 'image/png',
        buffer: Buffer.from(DUMMY_PNG_BASE64, 'base64'),
      });
      await expect(guestPage.getByTestId('photo-preview-box')).toBeVisible();
      await guestPage.getByTestId('confirm-send-photo-btn').click();
      await expect(hostPage.getByTestId('received-photo-card')).toBeVisible();

      await hostPage.screenshot({ path: 'test-evidence/screenshots/03-dominant-play.png' });
      await guestPage.screenshot({ path: 'test-evidence/screenshots/03-submissive-play.png' });

      // 7. 「我慢の限界（ギブアップ）」長押し操作による勝敗決着とリザルト画面への遷移、役割交代フロー
      const giveUpBtn = guestPage.getByTestId('giveup-hold-btn');
      const box = await giveUpBtn.boundingBox();
      expect(box).not.toBeNull();
      await guestPage.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
      await guestPage.mouse.down();
      await guestPage.waitForTimeout(2300);
      await guestPage.mouse.up();

      // 双方リザルト画面へ遷移
      await expect(guestPage.getByTestId('result-screen')).toBeVisible();
      await expect(hostPage.getByTestId('result-screen')).toBeVisible();
      await expect(hostPage.getByTestId('result-screen')).toContainText(
        'あなたの完全勝利！'
      );
      await expect(hostPage.getByTestId('result-title-badge')).toContainText(
        '従順なペット調教完了'
      );
      await hostPage.screenshot({ path: 'test-evidence/screenshots/06-result-title.png' });

      // 役割交代してもう一回
      await hostPage.getByTestId('swap-restart-btn').click();
      // ホストがM側、ゲストがS側になって再開されること
      await expect(hostPage.getByTestId('submissive-view')).toBeVisible();
      await expect(guestPage.getByTestId('dominant-view')).toBeVisible();
    } finally {
      await hostContext.close();
      await guestContext.close();
    }
  });
});
