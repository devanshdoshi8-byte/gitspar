import type { Metadata } from "next";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";

export const metadata: Metadata = {
  title: "GitSpar | Verify AI code before it merges",
  description:
    "Probe high-risk AI-written functions, confirm edge-case intent in 25 seconds, and lock Vitest regression tests.",
  keywords: [
    "gitspar",
    "ai code verification",
    "mutation testing",
    "intent contract",
    "vitest",
    "pull request check",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen flex flex-col bg-[#FAFAFA] text-[#09090B] antialiased selection:bg-[#18181B] selection:text-[#FFFFFF]">
        <Navbar />
        <main className="flex-1 min-w-0 w-full">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
