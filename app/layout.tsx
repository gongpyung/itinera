import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "itinera — 여행 일정 · AI 에이전트",
  description: "멀티 트립 관리와 Gemini AI 조사·일정 편집 플래너",
  applicationName: "itinera",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ff385c",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" data-theme="airbnb" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
