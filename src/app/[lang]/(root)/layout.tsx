import React, { Suspense } from "react";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import MobileBottomNav from "@/components/layout/MobileBottomNav";
import RoadblockAdModal from "@/components/ads/RoadblockAdModal";
import ScrollObserver from "@/components/common/ScrollObserver";
import { isLocale, defaultLocale } from "@/lib/i18n/config";
import type { Locale } from "@/lib/i18n/config";

function HeaderSkeleton() {
  return (
    <div className="bg-background border-b border-border shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
      <div className="container-editorial py-3 sm:py-4">
        <div className="flex min-h-[76px] sm:min-h-[88px] lg:min-h-[104px] items-center justify-between gap-4 min-w-0">
          <div className="flex flex-col gap-1.5">
            <div className="h-11 sm:h-12 lg:h-14 aspect-[364/171] bg-muted animate-pulse" />
            <div className="h-3 w-32 bg-muted animate-pulse" />
          </div>
          <div className="hidden lg:block w-full max-w-[750px] h-[85px] bg-muted animate-pulse" />
          <div className="flex lg:hidden items-center gap-2">
            <div className="h-8 w-8 bg-muted animate-pulse" />
            <div className="h-8 w-8 bg-muted animate-pulse" />
          </div>
        </div>
      </div>
      <div className="border-t border-border/60">
        <div className="container-editorial flex min-h-12 items-center justify-between gap-6 overflow-hidden">
          <div className="flex items-center gap-6">
            {[72, 56, 64, 48, 60, 68].map((w, i) => (
              <div
                key={i}
                className={`h-4 bg-muted animate-pulse ${i > 3 ? "hidden lg:block" : ""}`}
                style={{ width: w }}
              />
            ))}
          </div>
          <div className="hidden lg:flex items-center gap-3">
            <div className="h-7 w-16 bg-muted animate-pulse" />
            <div className="h-7 w-20 bg-muted animate-pulse" />
            <div className="h-7 w-7 rounded-full bg-muted animate-pulse" />
            <div className="h-7 w-7 rounded-full bg-muted animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

function MobileBottomNavSkeleton() {
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-background/95 backdrop-blur-md border-t border-border pb-safe shadow-[0_-4px_12px_rgba(0,0,0,0.05)]">
      <div className="flex items-center justify-around h-16">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="flex flex-col items-center justify-center gap-1.5 px-3 py-1 min-h-[48px] min-w-[48px]"
          >
            <div className="h-5 w-5 rounded-full bg-muted animate-pulse" />
            <div className="h-2.5 w-8 bg-muted animate-pulse" />
          </div>
        ))}
      </div>
    </nav>
  );
}

export default async function RootRouteGroupLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  const locale: Locale = isLocale(lang) ? lang : defaultLocale;

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground w-full max-w-full">
      <Suspense fallback={<HeaderSkeleton />}>
        <Header />
      </Suspense>
      <div className="flex-1 flex flex-col min-w-0 overflow-x-clip">
        {children}
      </div>
      <Footer locale={locale} />
      <Suspense fallback={<MobileBottomNavSkeleton />}>
        <MobileBottomNav />
      </Suspense>
      <RoadblockAdModal />
      <ScrollObserver />
    </div>
  );
}
