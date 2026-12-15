import { expect, test } from '@playwright/test';
import {
  HYPNO_SAFETY_TOKENS,
  blendHexOverBg,
  computeCpdAtPhoneDistance,
  computeRedRatio,
  computeRelativeLuminance,
  parseEricksonText,
} from '../src/lib/hypnoSafety';

test.describe('HypnoCommand 催眠安全基準・新演出 検証テスト', () => {
  test('S-SAFE: PSE・パターン・グレア安全定数とエリクソン言語パーサーの単体検証', () => {
    const bgLum = computeRelativeLuminance(
      blendHexOverBg(HYPNO_SAFETY_TOKENS.bgSafeHex, 1.0)
    );

    const cyanRgb = blendHexOverBg(
      HYPNO_SAFETY_TOKENS.spiralCyanHex,
      HYPNO_SAFETY_TOKENS.spiralCyanAlpha
    );
    const cyanDeltaL = computeRelativeLuminance(cyanRgb) - bgLum;
    expect(cyanDeltaL).toBeLessThan(0.09);
    expect(computeRedRatio(cyanRgb)).toBeLessThan(0.7);

    const violetRgb = blendHexOverBg(
      HYPNO_SAFETY_TOKENS.spiralVioletHex,
      HYPNO_SAFETY_TOKENS.spiralVioletAlpha
    );
    const violetDeltaL = computeRelativeLuminance(violetRgb) - bgLum;
    expect(violetDeltaL).toBeLessThan(0.09);
    expect(computeRedRatio(violetRgb)).toBeLessThan(0.7);

    const cpd = computeCpdAtPhoneDistance(HYPNO_SAFETY_TOKENS.spiralCyclePx);
    expect(cpd).toBeLessThanOrEqual(0.73);
    expect(HYPNO_SAFETY_TOKENS.maxFlashHz).toBeLessThanOrEqual(3.0);

    const parsed = parseEricksonText('深く[[委ねて]]{{pause:1200}}そのまま');
    expect(parsed).toEqual([
      { type: 'text', value: '深く' },
      { type: 'embedded', value: '委ねて', pauseMs: 350 },
      { type: 'pause', value: '', pauseMs: 1200 },
      { type: 'text', value: 'そのまま' },
    ]);
  });

  test('U-SAFE: 0.1Hz呼吸・埋め込みコマンド・緊急グラウンディング・低刺激・バイノーラル/スピーカー切替', async ({
    browser,
  }) => {
    const hostCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const guestCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const host = await hostCtx.newPage();
    const guest = await guestCtx.newPage();

    try {
      await host.goto('/');
      await host.getByTestId('create-room-btn').click();
      await expect(host).toHaveURL(/\/room\/[a-zA-Z0-9-]+/);
      const inviteUrl = await host.getByTestId('invite-url-input').inputValue();

      await guest.goto(inviteUrl);
      await expect(host.getByTestId('peer-count-badge')).toContainText('2 / 2 人');

      await host.getByTestId('select-role-S').click();
      await guest.getByTestId('select-role-M').click();
      await expect(host.getByTestId('start-game-btn')).toBeEnabled();
      await host.getByTestId('start-game-btn').click();

      await expect(guest.getByTestId('submissive-view')).toBeVisible();

      // 低刺激モード & バイノーラル/スピーカー切替
      await guest.getByTestId('toggle-reduced-motion-btn').click();
      await expect(guest.getByTestId('toggle-reduced-motion-btn')).toContainText('低刺激ON');
      await guest.getByTestId('toggle-reduced-motion-btn').click();

      await guest.getByTestId('toggle-audio-mode-btn').click();
      await expect(guest.getByTestId('toggle-audio-mode-btn')).toHaveAttribute(
        'title',
        /スピーカー/
      );

      // エリクソン埋め込み構文付きトランス発動 -> 0.1Hz呼吸リング & 緊急グラウンディング
      await host.getByTestId('trance-message-input').fill('深く[[委ねて]]みなさい');
      await host.getByTestId('trigger-trance-btn').click();

      await expect(guest.getByTestId('hypno-trance-overlay')).toBeVisible();
      await expect(guest.getByTestId('breathing-guide-ring')).toBeVisible();
      await expect(guest.getByTestId('trance-message')).toContainText('委ねて');

      await guest.screenshot({ path: 'test-evidence/screenshots/10-hypno-01hz-trance.png' });

      // 緊急グラウンディング（「今すぐ戻る」）
      await guest.getByTestId('emergency-grounding-btn').click();
      await expect(guest.getByTestId('emergency-grounding-screen')).toBeVisible();
      await guest.screenshot({ path: 'test-evidence/screenshots/11-emergency-grounding.png' });
      await guest.getByTestId('close-grounding-btn').click();
      await expect(guest.getByTestId('emergency-grounding-screen')).toBeHidden();
    } finally {
      await hostCtx.close();
      await guestCtx.close();
    }
  });
});
