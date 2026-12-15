# HypnoCommand

1対1リアルタイム心理・指令Webアプリケーション「HypnoCommand」の実装リポジトリです。

## 主な特徴
- **ログイン不要・招待URL共有**: トップ画面からルームを作成し、URLを共有するだけで2人が即座に接続。
- **ダーク × ネオンピンク × 催眠UI**: 背景の同心円・波紋アニメーション、フラッシュ演出、限界ゲージの鼓動アニメーション、ルーレット回転演出を搭載。
- **自動同期フォールバック**:
  - `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` が設定されている場合は **Supabase Realtime (Broadcast & Presence) + Storage** を使用。
  - 未設定のローカル環境では **BroadcastChannel + `/api/local-sync`（メモリ内揮発性リレー）+ DataURL/Blob** に自動切替。
- **プライバシー保護**: チャット・命令・リアクション履歴はデータベースに永続保存せず、部屋を閉じると一時メディアも含め破棄されます。

## 開発・ビルド・テストコマンド

```bash
# 開発サーバー起動
npm run dev

# 型チェック / Lint / プロダクションビルド
npx tsc --noEmit
npm run lint
npm run build

# Playwright 2ブラウザ同時接続 E2Eテスト
npx playwright test
```

## ドキュメント
- [要件定義書 (SPEC.md)](./SPEC.md)
- [機能・ルーレット・指示一覧 (docs/FEATURES_AND_COMMANDS.md)](./docs/FEATURES_AND_COMMANDS.md)

## Supabase 環境変数（本番運用時）
`.env.local` 等に以下を設定してください（未設定時はローカル同期モードで動作します）：

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
NEXT_PUBLIC_SUPABASE_MEDIA_BUCKET=hypno-temp-media
```
