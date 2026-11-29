"use client";

import React, { Suspense, useState, useEffect, useRef } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Plus } from "lucide-react";
import { newsApi } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import AdUploadModal from "@/components/ads/AdUploadModal";
import AuthModal from "@/components/auth/AuthModal";
import { normalizeImageUrl } from "@/lib/utils";

export type AdPlacement =
  | "header-ear"
  | "top-leaderboard"
  | "billboard-mid"
  | "home-mid-2"
  | "home-mid-3"
  | "sidebar"
  | "article-top"
  | "article-below-summary"
  | "in-article"
  | "in-article-2"
  | "in-article-3"
  | "article-sidebar-1"
  | "article-sidebar-2"
  | "article-sidebar-3"
  | "bottom-strip";

interface AdItem {
  id: string | number;
  image: string;
  alt: string;
  href: string;
  advertiser?: string;
  containerClass: string;
}

const PLACEMENT_CONFIG: Record<
  AdPlacement,
  {
    labelNe: string;
    labelEn: string;
    containerClass: string;
    dims: string;
  }
> = {
  "header-ear": {
    labelNe: "डेस्कटप इयर प्यानल (Desktop Ear Panel)",
    labelEn: "Desktop Ear Panel",
    containerClass:
      "w-full max-w-[750px] aspect-[750/85] h-[72px] xl:h-[85px] ml-auto",
    dims: "750×85",
  },
  "top-leaderboard": {
    labelNe: "शीर्ष ब्यानर (Top Leaderboard)",
    labelEn: "Top Leaderboard",
    containerClass:
      "w-full aspect-[320/55] sm:aspect-[1200/120] min-h-[60px] max-h-[120px]",
    dims: "1200×120",
  },
  "billboard-mid": {
    labelNe: "मुख्य ब्यानर १ (First Ad)",
    labelEn: "First Billboard Ad",
    containerClass:
      "w-full max-w-[1200px] mx-auto aspect-[320/80] sm:aspect-[1200/120] min-h-[72px] max-h-[120px]",
    dims: "1200×120",
  },
  "home-mid-2": {
    labelNe: "मुख्य ब्यानर २ (Second Ad)",
    labelEn: "Second Billboard Ad",
    containerClass:
      "w-full max-w-[1200px] mx-auto aspect-[320/80] sm:aspect-[1200/120] min-h-[72px] max-h-[120px]",
    dims: "1200×120",
  },
  "home-mid-3": {
    labelNe: "मुख्य ब्यानर ३ (Large Third Ad)",
    labelEn: "Third Large Billboard Ad",
    containerClass:
      "w-full max-w-[1250px] mx-auto aspect-[320/95] sm:aspect-[1250/150] min-h-[85px] max-h-[150px]",
    dims: "1250×150",
  },
  sidebar: {
    labelNe: "साइडबार ब्यानर (Sidebar Square)",
    labelEn: "Sidebar Square",
    containerClass: "w-full aspect-square max-w-[360px] mx-auto min-h-[250px]",
    dims: "350×350 / 300×250",
  },
  "article-top": {
    labelNe: "समाचार शीर्ष ब्यानर (Article Top)",
    labelEn: "Article Top Banner",
    containerClass:
      "w-full max-w-[1200px] mx-auto aspect-[320/80] sm:aspect-[1200/120] min-h-[72px] max-h-[120px]",
    dims: "1200×120",
  },
  "article-below-summary": {
    labelNe: "सारांश मुनिको ब्यानर (Below Summary)",
    labelEn: "Below Summary Banner",
    containerClass:
      "w-full max-w-[880px] mx-auto aspect-[320/60] sm:aspect-[880/72] min-h-[60px] max-h-[72px]",
    dims: "880×72",
  },
  "in-article": {
    labelNe: "समाचार बीचको ब्यानर १ (In-Article 1)",
    labelEn: "In-Article Banner 1",
    containerClass:
      "w-full max-w-[900px] mx-auto aspect-[320/70] sm:aspect-[900/100] min-h-[70px] max-h-[100px]",
    dims: "900×100",
  },
  "in-article-2": {
    labelNe: "समाचार बीचको ब्यानर २ (In-Article 2)",
    labelEn: "In-Article Banner 2",
    containerClass:
      "w-full max-w-[900px] mx-auto aspect-[320/70] sm:aspect-[900/100] min-h-[70px] max-h-[100px]",
    dims: "900×100",
  },
  "in-article-3": {
    labelNe: "समाचार बीचको ब्यानर ३ (In-Article 3)",
    labelEn: "In-Article Banner 3",
    containerClass:
      "w-full max-w-[900px] mx-auto aspect-[320/70] sm:aspect-[900/100] min-h-[70px] max-h-[100px]",
    dims: "900×100",
  },
  "article-sidebar-1": {
    labelNe: "समाचार साइडबार ब्यानर १ (Sidebar 1)",
    labelEn: "Article Sidebar Ad 1",
    containerClass: "w-full max-w-[320px] mx-auto aspect-[320/220] min-h-[190px]",
    dims: "320×220",
  },
  "article-sidebar-2": {
    labelNe: "समाचार साइडबार ब्यानर २ (Sidebar 2)",
    labelEn: "Article Sidebar Ad 2",
    containerClass: "w-full max-w-[320px] mx-auto aspect-[320/220] min-h-[190px]",
    dims: "320×220",
  },
  "article-sidebar-3": {
    labelNe: "समाचार साइडबार ब्यानर ३ (Sidebar 3)",
    labelEn: "Article Sidebar Ad 3",
    containerClass: "w-full max-w-[320px] mx-auto aspect-[320/220] min-h-[190px]",
    dims: "320×220",
  },
  "bottom-strip": {
    labelNe: "पुछारको ब्यानर ४ (Fourth / Bottom Ad)",
    labelEn: "Fourth / Bottom Strip",
    containerClass:
      "w-full max-w-[1200px] mx-auto aspect-[320/80] sm:aspect-[1200/120] min-h-[72px] max-h-[120px]",
    dims: "1200×120",
  },
};

export interface AdBannerProps {
  placement?: AdPlacement;
  page?: string;
  className?: string;
  containerClassName?: string;
  dimsOverride?: string;
  compactEmpty?: boolean;
  customHref?: string;
  customImage?: string;
  customAlt?: string;
  /**
   * If true, shows the empty slot prompt when no ad is active.
   * Defaults to true so authenticated users can click and request ads.
   */
  allowEmptyUpload?: boolean;
}

export function detectPageFromPath(pathname: string): string {
  if (!pathname) return "home";
  const clean = pathname.replace(/^\/(?:en|ne)(?=\/|$)/, "") || "/";
  if (clean === "/" || clean === "") return "home";
  if (clean.startsWith("/article")) return "article";
  if (clean.startsWith("/category")) return "category";
  if (clean.startsWith("/district")) return "district";
  if (clean.startsWith("/yatayat")) return "yatayat";
  if (clean.startsWith("/products")) return "products";
  if (clean.startsWith("/videos")) return "video";
  if (clean.startsWith("/photos")) return "photo";
  if (clean.startsWith("/sports")) return "sports";
  if (clean.startsWith("/politics")) return "politics";
  if (clean.startsWith("/tourism")) return "tourism";
  if (clean.startsWith("/stay")) return "stay";
  return "all";
}

function AdBannerContent({
  placement = "billboard-mid",
  page: propPage,
  className = "",
  containerClassName,
  dimsOverride,
  compactEmpty,
  customHref,
  customImage,
  customAlt,
  allowEmptyUpload = true,
}: AdBannerProps) {
  const pathname = usePathname();
  const detectedPage = propPage || detectPageFromPath(pathname);
  const { user } = useAuth();
  const { locale } = useLanguage();
  const isNe = locale === "ne";

  const config = PLACEMENT_CONFIG[placement] || PLACEMENT_CONFIG["billboard-mid"];
  const resolvedContainerClass = containerClassName || config.containerClass;
  const resolvedDims = dimsOverride || config.dims;
  const isCompact = compactEmpty ?? placement === "header-ear";

  const queryClient = useQueryClient();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const impressionRecorded = useRef<number | string | null>(null);

  const { data: activeAd = null, isLoading: loading } = useQuery<AdItem | null>({
    queryKey: ["active-banner-ad", placement, detectedPage, locale],
    queryFn: async () => {
      const res: any = await newsApi.getActiveBannerAdClient(
        placement,
        detectedPage,
        locale as any,
      );
      if (
        res &&
        res.active &&
        res.data &&
        (res.data.image || res.data.image_url)
      ) {
        return {
          id: res.data.id,
          image: normalizeImageUrl(res.data.image || res.data.image_url),
          alt: res.data.alt_text || res.data.title || "Advertisement",
          href: res.data.target_url || "#",
          advertiser: res.data.advertiser || "",
          containerClass: config.containerClass,
        };
      }
      return null;
    },
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    if (
      activeAd &&
      typeof activeAd.id === "number" &&
      impressionRecorded.current !== activeAd.id
    ) {
      impressionRecorded.current = activeAd.id;
      newsApi.recordBannerImpressionClient(activeAd.id).catch(() => {});
    }
  }, [activeAd]);

  const handleEmptyClick = () => {
    if (!user) {
      setIsAuthModalOpen(true);
    } else {
      setIsUploadModalOpen(true);
    }
  };

  const handleAdClick = () => {
    if (activeAd && typeof activeAd.id === "number") {
      newsApi.clickBannerAdClient(activeAd.id).catch(() => {});
    }
  };

  const href = customHref || (activeAd ? activeAd.href : "#");
  const image = customImage || (activeAd ? activeAd.image : "");
  const alt = customAlt || (activeAd ? activeAd.alt : "Advertisement");

  return (
    <>
      <div className={`w-full my-3 sm:my-4 ${className}`}>
        {/* ── Active Ad Present ── */}
        {image ? (
          <div className={resolvedContainerClass.includes("mx-auto") || resolvedContainerClass.includes("ml-auto") ? "w-full" : "w-full"}>
            {/* Subtle broadsheet ad label bar (hidden on header ear panel for tight masthead alignment) */}
            {!isCompact && (
              <div className={`flex items-center justify-between text-[10px] font-semibold text-muted-foreground tracking-normal px-1 mb-1 ${resolvedContainerClass.split(" ").filter((c) => c.startsWith("max-w-") || c === "mx-auto" || c === "ml-auto").join(" ")}`}>
                <span className="flex items-center gap-1">
                  <Megaphone size={11} className="text-brand opacity-80" />
                  <span>{isNe ? "विज्ञापन" : "Advertisement"}</span>
                </span>

                <button
                  type="button"
                  onClick={handleEmptyClick}
                  className="inline-flex items-center gap-1 text-[10px] text-muted-foreground hover:text-brand font-medium transition-colors cursor-pointer group"
                >
                  <Plus size={11} className="text-brand group-hover:scale-110 transition-transform" />
                  <span>{isNe ? "यहाँ विज्ञापन राख्नुहोस्" : "Advertise Here"}</span>
                </button>
              </div>
            )}

            <a
              href={href}
              target={href.startsWith("http") ? "_blank" : "_self"}
              rel="noopener noreferrer"
              aria-label={alt}
              onClick={handleAdClick}
              className={`block relative ${resolvedContainerClass} overflow-hidden rounded-none border border-border bg-surface shadow-2xs hover:shadow-xs transition-all duration-300 group`}
            >
              <Image
                src={image}
                alt={alt}
                fill
                className="object-cover object-center opacity-95 group-hover:opacity-100 transition-opacity duration-300"
                sizes="(max-width: 768px) 100vw, (max-width: 1280px) 95vw, 1250px"
              />
              {activeAd?.advertiser && (
                <div className="absolute bottom-1 right-1.5 px-1.5 py-0.5 bg-black/70 text-white text-[9px] font-mono tracking-wider opacity-0 group-hover:opacity-90 transition-opacity">
                  {activeAd.advertiser}
                </div>
              )}
            </a>
          </div>
        ) : loading ? (
          /* ── Loading Skeleton ── */
          <div
            role="status"
            aria-live="polite"
            className={`skeleton-shimmer ${resolvedContainerClass} overflow-hidden rounded-none border border-border flex items-center justify-center`}
          >
            <div className="relative flex flex-col items-center gap-1.5 text-muted-foreground/50">
              <Megaphone size={15} />
              <div className="h-2 w-20 bg-foreground/10" />
            </div>
            <span className="sr-only">
              {isNe ? "विज्ञापन लोड हुँदैछ..." : "Loading advertisement..."}
            </span>
          </div>
        ) : (
          /* ── Empty Ad Slot ── */
          allowEmptyUpload && (
            <div
              onClick={handleEmptyClick}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleEmptyClick();
                }
              }}
              className={`relative ${resolvedContainerClass} overflow-hidden rounded-none border border-dashed border-border/80 hover:border-brand/70 bg-surface/50 hover:bg-surface/80 transition-all duration-200 cursor-pointer flex ${
                isCompact
                  ? "flex-row items-center justify-center gap-3 px-3 py-1.5"
                  : "flex-col items-center justify-center gap-1.5 p-3 sm:p-4"
              } group`}
            >
              <div className={`inline-flex items-center gap-1.5 ${isCompact ? "px-3 py-1 text-[11px]" : "px-3.5 py-2 text-xs"} bg-brand text-white font-bold uppercase tracking-wider transition-all duration-200 group-hover:bg-brand/90 group-hover:scale-105 shadow-xs shrink-0`}>
                <Plus size={isCompact ? 12 : 14} strokeWidth={2.5} />
                <span>
                  {user
                    ? isNe
                      ? "विज्ञापन अनुरोध गर्नुहोस्"
                      : "Upload / Request Ad"
                    : isNe
                      ? "यहाँ विज्ञापन राख्नुहोस्"
                      : "Advertise Here"}
                </span>
              </div>
              <span className="text-[10.5px] font-mono text-muted-foreground text-center truncate">
                {isCompact ? `${isNe ? config.labelNe : config.labelEn} · ` : ""}
                {resolvedDims} px
              </span>
            </div>
          )
        )}
      </div>

      {/* Ad Upload Modal */}
      <AdUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        initialPlacement={placement}
        initialPage={detectedPage}
        initialPath={pathname}
        slotName={config.labelNe}
        slotDims={`${resolvedDims} px`}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["active-banner-ad"] });
        }}
      />

      {/* Auth Modal Trigger */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
      />
    </>
  );
}

export default function AdBanner(props: AdBannerProps) {
  const placement = props.placement || "billboard-mid";
  const config =
    PLACEMENT_CONFIG[placement] || PLACEMENT_CONFIG["billboard-mid"];
  const resolvedContainerClass = props.containerClassName || config.containerClass;
  return (
    <Suspense
      fallback={
        <div className={`w-full my-3 sm:my-4 ${props.className || ""}`}>
          <div
            role="status"
            aria-live="polite"
            className={`skeleton-shimmer ${resolvedContainerClass} overflow-hidden rounded-none border border-border flex items-center justify-center`}
          />
        </div>
      }
    >
      <AdBannerContent {...props} />
    </Suspense>
  );
}
