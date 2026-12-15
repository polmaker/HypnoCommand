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

      // ホストがゲーム開始
      const startBtn = hostPage.getByTestId('start-game-btn');
      await expect(startBtn).toBeEnabled();
      await startBtn.click();

      // 双方の画面がプレイ画面に遷移
      await expect(hostPage.getByTestId('dominant-view')).toBeVisible();
      await expect(guestPage.getByTestId('submissive-view')).toBeVisible();

      // 3. 指示側からのテキスト指示（タイマー付き）送信と、される側へのリアルタイム反映
      await hostPage.getByTestId('command-input').fill('そのまま30秒動かないで');
      await hostPage.getByTestId('command-timer-select').selectOption('30');
      await hostPage.getByTestId('send-command-btn').click();

      await expect(guestPage.getByTestId('current-command-text')).toHaveText(
        'そのまま30秒動かないで'
      );
      await expect(guestPage.getByTestId('command-countdown')).toBeVisible();

      // 4. ルーレットの項目のカスタム追加、回転実行と停止結果の双方同期
      await hostPage.getByTestId('toggle-roulette-editor').click();
      await expect(hostPage.getByTestId('roulette-editor-panel')).toBeVisible();
      await hostPage.getByTestId('roulette-new-title').fill('カスタム催眠テスト');
      await hostPage.getByTestId('roulette-add-btn').click();
      await expect(hostPage.getByTestId('roulette-editor-panel')).toContainText(
        'カスタム催眠テスト'
      );
      await hostPage.getByTestId('toggle-roulette-editor').click();

      // ルーレット回転実行
      await hostPage.getByTestId('spin-roulette-btn').click();
      // ゲスト側にも回転中の同期ルーレットが出現する
      await expect(guestPage.getByTestId('submissive-roulette-sync')).toBeVisible();

      // 3.6秒後の停止結果を待つ
      await expect(hostPage.getByTestId('roulette-result-title')).toBeVisible({
        timeout: 8000,
      });
      const rouletteResult = await hostPage
        .getByTestId('roulette-result-title')
        .textContent();
      expect(rouletteResult).toBeTruthy();

      await expect(guestPage.getByTestId('current-command-text')).toHaveText(
        rouletteResult!.trim(),
        { timeout: 8000 }
      );

      // 5. される側からのクイック・リアクション送信と、指示側タイムラインへの反映
      await guestPage.getByTestId('reaction-note-input').fill('ドキドキしてる…');
      await guestPage.getByTestId('reaction-btn-react-shaken-1').click();

      await expect(hostPage.getByTestId('reaction-timeline')).toContainText(
        'ちょっとヤバいかも…'
      );
      await expect(hostPage.getByTestId('reaction-timeline')).toContainText(
        'ドキドキしてる…'
      );

      // 6. 音声録音・写真送信UIの動作確認
      // 6-a: 音声録音（フェイクストリームで1秒録音→停止→送信）
      await guestPage.getByTestId('start-record-btn').click();
      await expect(guestPage.getByTestId('stop-record-btn')).toBeVisible();
      await guestPage.waitForTimeout(1100);
      await guestPage.getByTestId('stop-record-btn').click();

      await expect(guestPage.getByTestId('audio-preview-box')).toBeVisible();
      await guestPage.getByTestId('send-audio-btn').click();
      await expect(hostPage.getByTestId('received-audio-card')).toBeVisible();

      // 6-b: 写真送信（ダミーPNGをセット→プレビュー確認→送信）
      await guestPage.getByTestId('photo-file-input').setInputFiles({
        name: 'test-photo.png',
        mimeType: 'image/png',
        buffer: Buffer.from(DUMMY_PNG_BASE64, 'base64'),
      });
      await expect(guestPage.getByTestId('photo-preview-box')).toBeVisible();
      await guestPage.getByTestId('confirm-send-photo-btn').click();
      await expect(hostPage.getByTestId('received-photo-card')).toBeVisible();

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
