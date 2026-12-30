import type { Metadata } from "next";
import { Inter, Caveat, JetBrains_Mono } from "next/font/google";
import { VersionGuard } from "@/components/ui/VersionGuard";
import "katex/dist/katex.min.css";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const caveat = Caveat({
  subsets: ["latin"],
  variable: "--font-caveat",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
});

export const metadata: Metadata = {
  title: "AxiomBoard — Next-Gen Math Teaching Digital Whiteboard",
  description:
    "Infinite canvas digital teaching board for mathematics: precision & sketch geometry, LaTeX equations, live function graphing, virtual ruler/protractor/compass, PDF annotation, and presentation frames.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${caveat.variable} ${jetbrains.variable}`}
    >
      <body className="font-sans antialiased overflow-hidden bg-slate-50 text-slate-900">
        <VersionGuard />
        {children}
      </body>
    </html>
  );
}
