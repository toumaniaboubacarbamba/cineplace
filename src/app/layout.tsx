import type { Metadata } from "next";
import { Inter, Syne, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { Suspense } from "react";
import Navbar from "./Navbar";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const syne = Syne({ subsets: ["latin"], variable: "--font-syne" });
const plex = IBM_Plex_Mono({ subsets: ["latin"], weight: "500", variable: "--font-plex" });

export const metadata: Metadata = { title: "CinéPlace" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" translate="no" className={`${inter.variable} ${syne.variable} ${plex.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <Suspense fallback={<div className="h-16 border-b border-line" />}>
  <Navbar />
</Suspense>
        {children}
      </body>
    </html>
  );
}