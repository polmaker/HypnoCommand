import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'HypnoCommand | 1対1 リアルタイム心理・指令ゲーム',
  description:
    'ログイン不要、招待URLだけで2人が繋がる。ダーク×ネオンピンク×催眠モチーフの1対1リアルタイム指令・リアクションWebアプリ。',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#0A0510',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" className="dark h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#0A0510] text-[#F8F0FC] font-sans selection:bg-[#FF1E8A]/40 selection:text-white">
        {children}
      </body>
    </html>
  );
}
