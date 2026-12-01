import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Inter, Heebo } from "next/font/google";

import "./globals.css";

import SideNav from "./_components/side-nav";
import Nav from "./_components/nav";
import { ThemeProvider } from "../lib/context/theme-provider";

import { Toaster } from "@/components/ui/toaster";

import { ClerkProvider } from "@clerk/nextjs";
import { getClerkPublishableKey } from "@/lib/env";
import { GuestDataMigrator } from "./_components/guest-data-migrator";
import { NuqsAdapter } from "nuqs/adapters/next/app";

// Inter and Plus Jakarta Sans have no Hebrew glyphs. Their automatic
// metric-adjusted fallback is a local Arial with no unicode-range, so it
// would catch Hebrew text before Heebo. Turning it off lets Hebrew fall
// through to Heebo, listed right after them in globals.css.
const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
  adjustFontFallback: false,
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
  adjustFontFallback: false,
});

// Only used for Hebrew text, so it is not preloaded on every page.
const heebo = Heebo({
  subsets: ["hebrew"],
  variable: "--font-hebrew",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});

export const metadata: Metadata = {
  title: "Job Application Tracker",
  description: "Stay organized and focused on landing your dream job.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider publishableKey={getClerkPublishableKey()}>
      <html
        lang="en"
        suppressHydrationWarning
        className={`${plusJakartaSans.variable} ${inter.variable} ${heebo.variable}`}
      >
        <body suppressHydrationWarning className="min-h-screen antialiased">
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            <NuqsAdapter>
              <Toaster />
              <div className="flex min-h-screen bg-background text-foreground">
                <SideNav />
                <div className="flex-1 flex flex-col min-w-0">
                  <Nav />
                  <GuestDataMigrator />
                  <div className="flex-1 min-w-0">{children}</div>
                </div>
              </div>
            </NuqsAdapter>
          </ThemeProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
