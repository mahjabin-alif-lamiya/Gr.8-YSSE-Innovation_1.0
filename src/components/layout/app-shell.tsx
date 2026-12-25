"use client";

import { useAccount } from "@/components/providers/account-provider";
import { SiteFooter } from "@/components/home/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { account } = useAccount();
  return (
    <>
      <SiteHeader />
      <main className={`mx-auto min-h-[calc(100vh-73px)] max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8 ${account ? "lg:pl-[17.5rem]" : ""}`}>
        {children}
      </main>
      {!account && <SiteFooter />}
    </>
  );
}
