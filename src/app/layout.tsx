import type { Metadata, Viewport } from "next";
import { Inter, Geist_Mono } from "next/font/google";
import "./globals.css";
import { LocaleProvider } from "@/i18n/client";
import { getLocale, getMessages } from "@/i18n/server";

const inter = Inter({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const nl = await getMessages();
  return {
    title: `${nl.app.name}, ${nl.app.tagline}`,
    description: "Karate coaching platform voor Lu Gia Jen",
  };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Without `cover` iOS reports every safe-area inset as 0, and the tab bar and
  // docks pad the home indicator through `env(safe-area-inset-bottom)`.
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await getLocale();
  return (
    <html
      lang={locale}
      className={`${inter.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}
