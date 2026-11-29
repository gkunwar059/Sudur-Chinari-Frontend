"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { useLanguage } from "@/context/LanguageContext";
import { useBodyScrollLock } from "@/lib/scroll-lock";
import { stripLocalePrefix } from "@/lib/i18n/paths";
import { newsApi } from "@/lib/api";

export interface PopupAdData {
  id: number | string;
  title: string;
  image: string;
  target_url: string;
  advertiser: string;
  duration_seconds: number;
  is_active: boolean;
}

function isRoadblockRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  const clean = stripLocalePrefix(pathname);
  return clean === "/" || clean === "" || clean.startsWith("/article/");
}

export function useRoadblockAd() {
  const { locale } = useLanguage();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const forcePreview = useMemo(() => {
    if (!searchParams) return false;
    return (
      searchParams.get("showAd") === "1" ||
      searchParams.get("showAd") === "true" ||
      searchParams.get("roadblock") === "1"
    );
  }, [searchParams]);

  const { data: adData = null } = useQuery<PopupAdData | null>({
    queryKey: ["popup-ad-active", locale],
    queryFn: async () => {
      const lang = locale === "ne" ? "ne" : "en";
      const json: any = await newsApi.getActivePopupAdClient(lang);
      if (!json?.active || !json?.data) return null;
      return json.data;
    },
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const [isOpen, setIsOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [countdown, setCountdown] = useState(6);
  const [isHovered, setIsHovered] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const closeTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastTriggeredRouteRef = useRef<string | null>(null);

  const totalDuration = Math.max(1, adData?.duration_seconds || 6);

  const handleClose = useCallback(() => {
    setIsClosing(true);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
    }

    closeTimeoutRef.current = setTimeout(() => {
      setIsOpen(false);
      setIsClosing(false);
      closeTimeoutRef.current = null;
    }, 200);
  }, []);

  // Trigger on every visit to Homepage or any Article page (no session suppression)
  useEffect(() => {
    if (!adData || !adData.image) {
      setIsOpen(false);
      return;
    }

    const shouldShow = forcePreview || isRoadblockRoute(pathname);
    if (!shouldShow) {
      // Clear last triggered route when leaving roadblock routes so returning to
      // homepage or opening another article always triggers the roadblock again.
      lastTriggeredRouteRef.current = null;
      setIsOpen(false);
      setIsClosing(false);
      return;
    }

    const routeKey = `${pathname || "/"}::${adData.id}::${forcePreview ? "1" : "0"}`;
    if (lastTriggeredRouteRef.current === routeKey && !forcePreview) {
      return;
    }

    lastTriggeredRouteRef.current = routeKey;
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setIsClosing(false);
    setCountdown(totalDuration);
    setIsOpen(true);
  }, [adData, pathname, forcePreview, totalDuration]);

  useEffect(() => {
    return () => {
      if (closeTimeoutRef.current) {
        clearTimeout(closeTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen || isClosing || isHovered) return;

    timerRef.current = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isOpen, isClosing, isHovered]);

  useEffect(() => {
    if (isOpen && !isClosing && countdown <= 0) {
      handleClose();
    }
  }, [isOpen, isClosing, countdown]);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  // Prevent background scroll safely with global reference-counted lock
  useBodyScrollLock(isOpen);

  const progressPercent = Math.min(
    100,
    Math.max(0, ((totalDuration - countdown) / totalDuration) * 100)
  );

  return {
    adData,
    isOpen,
    isClosing,
    countdown,
    progressPercent,
    isHovered,
    setIsHovered,
    handleClose,
  };
}
