"use client";

import React, { Suspense } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useRoadblockAd } from "@/hooks/useRoadblockAd";
import { normalizeImageUrl } from "@/lib/utils";

function RoadblockAdModalContent() {
  const { locale } = useLanguage();

  const {
    adData,
    isOpen,
    isClosing,
    countdown,
    progressPercent,
    setIsHovered,
    handleClose,
  } = useRoadblockAd();

  if (!isOpen || !adData || !adData.image) {
    return null;
  }

  const isEn = locale === "en";
  const title = adData.title || (isEn ? "Advertisement" : "विज्ञापन");
  const targetUrl = adData.target_url || "#";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? "Main Advertisement" : "मुख्य विज्ञापन"}
      className={`fixed inset-0 z-[9999] w-screen h-screen bg-background text-foreground flex flex-col overflow-y-auto transition-opacity duration-200 ${
        isClosing
          ? "opacity-0 pointer-events-none"
          : "opacity-100 animate-fadeIn"
      }`}
    >
      {/* Hairline progress indicator */}
      <div className="w-full h-[2px] bg-border/50 shrink-0 overflow-hidden">
        <div
          className="h-full bg-brand transition-all duration-300 ease-linear"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Minimal centered full-screen stage */}
      <div
        className={`flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 flex flex-col items-center justify-center transition-all duration-200 ${
          isClosing
            ? "scale-[0.99] opacity-0"
            : "scale-100 opacity-100 animate-scaleUp"
        }`}
      >
        <Image
          src="/images/sudur-logo.png"
          alt="सुदूर चिनारी"
          width={364}
          height={171}
          preload
          className="object-contain w-auto h-12 sm:h-16 mb-5 select-none"
        />

        <div className="w-full flex flex-col">
          <div className="flex items-center justify-between pb-2 select-none">
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-muted-foreground">
              {isEn ? "Advertisement" : "विज्ञापन"}
            </span>

            <button
              onClick={handleClose}
              type="button"
              className="inline-flex items-center gap-1.5 px-3 py-1 bg-brand hover:bg-brand-dark text-brand-foreground text-xs font-semibold tracking-wide transition-colors cursor-pointer"
            >
              <span>{isEn ? "Skip" : "हटाउनुहोस्"}</span>
              {countdown > 0 ? (
                <span className="font-mono text-[11px] opacity-85">
                  {countdown}s
                </span>
              ) : (
                <X size={13} strokeWidth={2.5} />
              )}
            </button>
          </div>

          <a
            href={targetUrl}
            target={targetUrl.startsWith("http") ? "_blank" : "_self"}
            rel="noopener noreferrer"
            onClick={handleClose}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="relative block w-full aspect-[4/3] sm:aspect-[16/9] max-h-[70vh] bg-surface border border-border overflow-hidden cursor-pointer"
            title={title}
          >
            <Image
              src={normalizeImageUrl(adData.image)}
              alt={title}
              fill
              preload
              sizes="(max-width: 768px) 95vw, 896px"
              className="object-contain object-center"
            />
          </a>
        </div>
      </div>
    </div>
  );
}

export default function RoadblockAdModal() {
  return (
    <Suspense fallback={null}>
      <RoadblockAdModalContent />
    </Suspense>
  );
}
