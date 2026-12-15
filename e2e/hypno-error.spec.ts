import { expect, test } from '@playwright/test';

const DUMMY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test.describe('HypnoCommand 異常系・境界値 E2Eテスト', () => {
  test('A-01〜A-07: 3人目ガード・マイク拒否・短押し防止・空送信禁止・写真キャンセル・ルーレット下限・部屋クローズ同期', async ({
    browser,
  }) => {
    const hostContext = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    });
    // ゲストはマイク権限なし + getUserMedia が NotAllowedError を投げる設定
    const guestContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      permissions: [],
    });
    const thirdContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });

    const hostPage = await hostContext.newPage();
    const guestPage = await guestContext.newPage();
    const thirdPage = await thirdContext.newPage();

    // ゲスト側の getUserMedia を明示的に NotAllowedError にして権限拒否を再現
    await guestPage.addInitScript(() => {
      if (navigator.mediaDevices) {
        navigator.mediaDevices.getUserMedia = async () => {
          const err = new Error('Permission denied');
          err.name = 'NotAllowedError';
          throw err;
        };
      }
    });

    try {
      // ルーム作成・2名入室・役割選択・ゲーム開始
      await hostPage.goto('/');
      await hostPage.getByTestId('create-room-btn').click();
      await expect(hostPage).toHaveURL(/\/room\/[a-zA-Z0-9-]+/);
      const inviteUrl = await hostPage.getByTestId('invite-url-input').inputValue();

      await guestPage.goto(inviteUrl);
      await expect(hostPage.getByTestId('peer-count-badge')).toContainText('2 / 2 人');

      await hostPage.getByTestId('select-role-S').click();
      await guestPage.getByTestId('select-role-M').click();
      await expect(hostPage.getByTestId('start-game-btn')).toBeEnabled();
      await hostPage.getByTestId('start-game-btn').click();

      await expect(hostPage.getByTestId('dominant-view')).toBeVisible();
      await expect(guestPage.getByTestId('submissive-view')).toBeVisible();

      // A-01: 3人目（部外者）が入室した場合のガード表示
      await thirdPage.goto(inviteUrl);
      await expect(thirdPage.getByText('ゲームがすでに進行中です')).toBeVisible();
      await expect(thirdPage.getByTestId('dominant-view')).toBeHidden();
      await expect(thirdPage.getByTestId('submissive-view')).toBeHidden();
      await thirdPage.screenshot({ path: 'test-evidence/screenshots/07-error-third-peer.png' });

      // A-02: マイク権限拒否時のクラッシュ防止＆エラー案内表示
      await guestPage.getByTestId('start-record-btn').click();
      await expect(guestPage.getByTestId('media-error-alert')).toBeVisible();
      await expect(guestPage.getByTestId('media-error-alert')).toContainText(
        'マイクのアクセス権限が拒否されました'
      );
      await guestPage.screenshot({ path: 'test-evidence/screenshots/08-error-mic-denied.png' });

      // A-03: ギブアップ誤タップ防止（600msだけ長押しして離す → 決着しない）
      const giveUpBtn = guestPage.getByTestId('giveup-hold-btn');
      const box = await giveUpBtn.boundingBox();
      expect(box).not.toBeNull();
      await guestPage.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
      await guestPage.mouse.down();
      await guestPage.waitForTimeout(600);
      await guestPage.mouse.up();
      await expect(guestPage.getByTestId('submissive-view')).toBeVisible();
      await expect(guestPage.getByTestId('result-screen')).toBeHidden();

      // A-04: 空入力・スペースのみでの指示送信禁止
      await hostPage.getByTestId('command-input').fill('   ');
      await expect(hostPage.getByTestId('send-command-btn')).toBeDisabled();

      // A-05: 写真選択後のキャンセル（送信されないこと）
      await guestPage.getByTestId('photo-file-input').setInputFiles({
        name: 'cancel-test.png',
        mimeType: 'image/png',
        buffer: Buffer.from(DUMMY_PNG_BASE64, 'base64'),
      });
      await expect(guestPage.getByTestId('photo-preview-box')).toBeVisible();
      await guestPage.getByTestId('photo-preview-box').getByText('キャンセル').click();
      await expect(guestPage.getByTestId('photo-preview-box')).toBeHidden();
      await expect(hostPage.getByTestId('received-photo-card')).toBeHidden();

      // A-06: ルーレット最低項目数ガード（2項目未満への削除禁止）
      await hostPage.getByTestId('toggle-roulette-editor').click();
      const editorPanel = hostPage.getByTestId('roulette-editor-panel');
      await expect(editorPanel).toBeVisible();
      // 8項目 → 6回削除して残り2項目にする
      for (let i = 0; i < 6; i++) {
        await editorPanel.locator('button[title="削除"]').first().click();
      }
      const remainingDeleteBtns = editorPanel.locator('button[title="最低2項目必要です"]');
      await expect(remainingDeleteBtns).toHaveCount(2);
      await expect(remainingDeleteBtns.first()).toBeDisabled();
      await hostPage.getByTestId('toggle-roulette-editor').click();

      // A-07: 「部屋を閉じる」による双方のトップ画面遷移
      await hostPage.getByRole('button', { name: '部屋を閉じる' }).click();
      await expect(hostPage).toHaveURL(/\/$/);
      await expect(guestPage).toHaveURL(/\/$/);
    } finally {
      await hostContext.close();
      await guestContext.close();
      await thirdContext.close();
    }
  });
});
