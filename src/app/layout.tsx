import type { Metadata } from "next";
import Link from "next/link";
import { Inter, Syne, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const syne = Syne({ subsets: ["latin"], variable: "--font-syne" });
const plex = IBM_Plex_Mono({ subsets: ["latin"], weight: "500", variable: "--font-plex" });

export const metadata: Metadata = { title: "CinéPlace" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" translate="no" className={`${inter.variable} ${syne.variable} ${plex.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <header className="border-b border-line">
          <nav className="mx-auto flex max-w-7xl items-center gap-8 px-4 py-4">
            <Link href="/" className="font-display text-xl font-bold">
              Ciné<span className="text-primary">Place</span>
            </Link>
            <Link href="/" className="text-muted hover:text-white">Films</Link>
            <Link href="/compte" className="ml-auto rounded-lg border border-line px-4 py-2">Mon compte</Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}