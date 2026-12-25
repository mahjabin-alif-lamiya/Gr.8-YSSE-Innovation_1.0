import type { Metadata } from "next";
import "./globals.css";
import { SiteFooter } from "@/components/home/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { LanguageProvider } from "@/components/providers/language-provider";
import { AccountProvider } from "@/components/providers/account-provider";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AssistantWidget } from "@/components/assistant/assistant-widget";

export const metadata: Metadata = {
  title: { default: "SentinelAI", template: "%s | SentinelAI" },
  description: "Helps a helpdesk tell customers whether a message or link is a scam, in Bangla, Banglish or English.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <body className="min-h-screen overflow-x-clip bg-background">
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <LanguageProvider>
            <AccountProvider>
            <TooltipProvider>
              <SiteHeader />
              <main className="mx-auto min-h-[calc(100vh-73px)] max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">{children}</main>
              <SiteFooter />
              <Toaster />
              <AssistantWidget />
            </TooltipProvider>
            </AccountProvider>
          </LanguageProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
