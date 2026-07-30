import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";

const andika = localFont({
  src: [
    {
      path: "./fonts/Andika-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "./fonts/Andika-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-pinyin",
  display: "swap",
  preload: true,
  fallback: ["Arial", "sans-serif"],
});

export const metadata: Metadata = {
  title: "字芽 - 识字与拼音启蒙",
  description: "拍下生活里的文字，建立识字库，并练习声母、韵母、整体认读音节和拼读。",
  applicationName: "字芽",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "字芽",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8f3" },
    { media: "(prefers-color-scheme: dark)", color: "#151b18" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html className={andika.variable} lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
