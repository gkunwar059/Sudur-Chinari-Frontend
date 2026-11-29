"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import Image from "next/image";
import Link from "@/components/i18n/LocalizedLink";
import {
  Play,
  Heart,
  Share2,
  Eye,
  Clock,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  Film,
} from "lucide-react";
import type { VideoItem } from "@/types";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import AuthModal from "@/components/auth/AuthModal";
import { formatViews, normalizeImageUrl, cn } from "@/lib/utils";
import { parseVideoSource } from "@/lib/video-embed";
import VideoComments from "@/components/video/VideoComments";
import RelativeTime from "@/components/common/RelativeTime";
import FTSectionDivider from "@/components/common/FTSectionDivider";
import AdBanner from "@/components/common/AdBanner";
import { newsApi } from "@/lib/api";

interface VideoPlayerViewProps {
  video: VideoItem;
  otherVideos: VideoItem[];
}

export default function VideoPlayerView({
  video,
  otherVideos,
}: VideoPlayerViewProps) {
  const { t, locale } = useLanguage();
  const { user } = useAuth();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [likes, setLikes] = useState((video as any).likes ?? 0);
  const [hasLiked, setHasLiked] = useState((video as any).has_liked ?? false);
  const [copied, setCopied] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const stopMediaElement = useCallback(() => {
    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.pause();
      try {
        videoEl.currentTime = 0;
      } catch {}
    }
    const iframeEl = iframeRef.current;
    if (iframeEl) {
      try {
        iframeEl.contentWindow?.postMessage(
          JSON.stringify({ event: "command", func: "stopVideo", args: "" }),
          "*",
        );
      } catch {}
      iframeEl.src = "about:blank";
    }
  }, []);

  const stopPlayback = useCallback(() => {
    stopMediaElement();
    setIsPlaying(false);
  }, [stopMediaElement]);

  // Immediately silence iframe/video when unmounted or hidden by Next.js <Activity> cache
  useEffect(() => {
    if (!isPlaying) return;
    return () => {
      stopMediaElement();
      setIsPlaying(false);
    };
  }, [isPlaying, video.id, stopMediaElement]);

  const videoSource = parseVideoSource(video);
  const isIframePlatform =
    videoSource.canEmbed && videoSource.platform !== "direct";
  const isDirectVideo =
    videoSource.canEmbed && videoSource.platform === "direct";
  const hasPlayableSource = videoSource.canEmbed;
  const externalWatchUrl = videoSource.externalUrl;
  const usePortraitStage =
    isPlaying &&
    videoSource.isVertical &&
    (videoSource.platform === "tiktok" ||
      videoSource.platform === "instagram" ||
      videoSource.platform === "facebook");

  useEffect(() => {
    // Record view in backend
    newsApi.viewVideoClient(video.id).catch(() => null);

    // Sync fresh like status for logged-in user from backend
    if (user) {
      newsApi
        .getVideoLikeStatusClient(video.id)
        .then((res) => {
          if (res) {
            if (typeof res.likes === "number") setLikes(res.likes);
            if (typeof res.has_liked === "boolean") setHasLiked(res.has_liked);
          }
        })
        .catch(() => null);
    } else {
      try {
        const saved = localStorage.getItem(`video_like_${video.id}`);
        if (saved === "true") setHasLiked(true);
      } catch {}
    }
  }, [video.id, user]);

  const toggleLike = async () => {
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }

    const prevLiked = hasLiked;
    const prevLikes = likes;
    const nextLiked = !prevLiked;

    // Optimistic UI update
    setHasLiked(nextLiked);
    setLikes((prev: number) => (nextLiked ? prev + 1 : Math.max(0, prev - 1)));

    try {
      const res = await newsApi.likeVideoClient(video.id);

      if (res) {
        if (typeof res.likes === "number") setLikes(res.likes);
        if (typeof res.has_liked === "boolean") {
          setHasLiked(res.has_liked);
          try {
            if (res.has_liked) {
              localStorage.setItem(`video_like_${video.id}`, "true");
            } else {
              localStorage.removeItem(`video_like_${video.id}`);
            }
          } catch {}
        }
      }
    } catch (err: any) {
      // Revert optimistic state on error
      setHasLiked(prevLiked);
      setLikes(prevLikes);
      if (
        err?.status === 401 ||
        err?.statusCode === 401 ||
        err?.response?.status === 401
      ) {
        setIsAuthModalOpen(true);
      }
    }
  };

  const handleShare = async () => {
    if (typeof window === "undefined") return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {}
  };

  const districtName =
    video.district && typeof video.district === "object"
      ? t(video.district.name)
      : typeof video.district === "string"
        ? video.district
        : "";
  const districtSlug =
    video.district && typeof video.district === "object"
      ? video.district.slug
      : typeof video.district === "string"
        ? video.district
        : "";

  return (
    <>
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        initialMode="login"
        onSuccess={() => setIsAuthModalOpen(false)}
      />

      {/* ── Top Broadsheet Breadcrumb & Back Bar (aligns both columns flush) ── */}
      <div className="flex items-center justify-between gap-4 pb-4 mb-6 border-b border-border flex-wrap">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 text-xs text-muted-foreground font-sans min-w-0"
        >
          <Link
            href="/"
            onClick={stopPlayback}
            className="hover:text-brand transition-colors shrink-0"
          >
            {locale === "ne" ? "गृहपृष्ठ" : "Home"}
          </Link>
          <ChevronRight size={12} className="text-border shrink-0" />
          <Link
            href="/videos"
            onClick={stopPlayback}
            className="hover:text-brand transition-colors font-medium shrink-0"
          >
            {locale === "ne" ? "भिडियोहरू" : "Videos"}
          </Link>
          <ChevronRight size={12} className="text-border shrink-0" />
          <span className="text-foreground font-medium truncate max-w-[220px] sm:max-w-md">
            {t(video.title)}
          </span>
        </nav>

        <Link
          href="/videos"
          onClick={stopPlayback}
          className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-brand-secondary hover:text-brand transition-colors shrink-0"
        >
          <ChevronLeft size={14} />
          <span>{locale === "ne" ? "सबै भिडियोहरू" : "All Videos"}</span>
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* ── Left: Video Player, Editorial Metadata & Comments (8 cols) ── */}
        <div className="lg:col-span-8 min-w-0 space-y-6">
          {/* Sharp Editorial Video Player */}
          <div
            className={cn(
              "relative bg-black border border-border overflow-hidden",
              usePortraitStage
                ? "flex items-center justify-center py-3 sm:py-4"
                : "aspect-video",
            )}
          >
            {isPlaying && isIframePlatform ? (
              <iframe
                ref={iframeRef}
                key={`embed-${video.id}-${videoSource.embedUrl}`}
                src={videoSource.embedUrl}
                title={t(video.title)}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className={cn(
                  "border-0 bg-black",
                  usePortraitStage
                    ? "w-full max-w-[360px] aspect-[9/16] max-h-[640px]"
                    : "w-full h-full",
                )}
              />
            ) : isPlaying && isDirectVideo ? (
              <video
                ref={videoRef}
                key={`vid-${video.id}-${videoSource.embedUrl}`}
                src={videoSource.embedUrl}
                poster={
                  normalizeImageUrl(video.thumbnail) ||
                  "/images/places/api_himal.jpg"
                }
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  if (hasPlayableSource) setIsPlaying(true);
                }}
                disabled={!hasPlayableSource}
                aria-label={
                  hasPlayableSource
                    ? locale === "ne"
                      ? "भिडियो प्ले गर्नुहोस्"
                      : "Play video"
                    : locale === "ne"
                      ? "भिडियो उपलब्ध छैन"
                      : "Video unavailable"
                }
                className={cn(
                  "relative block w-full h-full text-left group",
                  hasPlayableSource ? "cursor-pointer" : "cursor-not-allowed",
                )}
              >
                <Image
                  src={
                    normalizeImageUrl(video.thumbnail) ||
                    "/images/places/api_himal.jpg"
                  }
                  alt={t(video.title)}
                  fill
                  className="object-cover brightness-80 group-hover:brightness-90 group-hover:scale-[1.01] transition-all duration-200 ease-out"
                  preload
                  sizes="(max-width: 1024px) 100vw, 66vw"
                />

                {/* Top Left Editorial Dispatch Kicker */}
                <div className="absolute top-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2 pointer-events-none">
                  <span className="inline-flex items-center gap-1.5 bg-brand text-white text-[10px] font-mono font-bold uppercase tracking-widest px-2.5 py-1">
                    <Film size={11} />
                    <span>
                      {video.isShort
                        ? locale === "ne"
                          ? "सर्ट भिडियो"
                          : "Short Reel"
                        : locale === "ne"
                          ? "भिडियो रिपोर्ट"
                          : "Video Dispatch"}
                    </span>
                  </span>

                  {video.duration && (
                    <span className="bg-black/80 border border-white/15 text-white font-mono text-[11px] font-semibold px-2.5 py-0.5">
                      {video.duration}
                    </span>
                  )}
                </div>

                {/* Center Play Trigger */}
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/20 group-hover:bg-black/30 transition-colors">
                  <div className="w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full bg-brand/95 group-hover:bg-brand border-2 border-white/90 text-white flex items-center justify-center shadow-lg group-hover:scale-105 transition-transform duration-150">
                    <Play
                      size={28}
                      fill="currentColor"
                      className="text-white ml-1"
                    />
                  </div>
                  {!hasPlayableSource && (
                    <span className="px-3 py-1 bg-black/80 text-white text-xs font-semibold">
                      {locale === "ne"
                        ? "भिडियो स्रोत उपलब्ध छैन"
                        : "Video source unavailable"}
                    </span>
                  )}
                </div>

                {/* Bottom Gradient Hint */}
                <div className="absolute bottom-0 inset-x-0 px-4 py-3 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex items-center justify-between text-white text-xs">
                  <span className="font-mono text-[11px] text-white/80 uppercase tracking-wider">
                    {districtName ||
                      (locale === "ne"
                        ? "सुदूर चिनारी स्टुडियो"
                        : "Sudur Chinari Studio")}
                  </span>
                  <span className="font-semibold tracking-wide">
                    {hasPlayableSource
                      ? locale === "ne"
                        ? "प्ले गर्न क्लिक गर्नुहोस्"
                        : "Click to Play"
                      : locale === "ne"
                        ? "उपलब्ध छैन"
                        : "Unavailable"}
                  </span>
                </div>
              </button>
            )}
          </div>

          {/* Broadsheet Video Metadata & Actions Card */}
          <div className="bg-background border border-border border-t-[3px] border-t-brand p-5 sm:p-7">
            {/* Editorial Kicker Row */}
            <div className="flex flex-wrap items-center gap-2 mb-2.5">
              <span className="text-[11px] font-mono font-bold uppercase tracking-[0.16em] text-brand">
                {locale === "ne" ? "दृश्य संवाद" : "Visual Journalism"}
              </span>
              {districtName && (
                <>
                  <span className="text-border">•</span>
                  <Link
                    href={
                      districtSlug ? `/district/${districtSlug}` : "/district"
                    }
                    onClick={stopPlayback}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-secondary hover:text-brand transition-colors"
                  >
                    <MapPin size={11} />
                    <span>{districtName}</span>
                  </Link>
                </>
              )}
            </div>

            {/* Serif Broadsheet Headline */}
            <h1 className="text-2xl sm:text-3xl font-bold font-headline text-foreground leading-[1.3] mb-5">
              {t(video.title)}
            </h1>

            {/* Stats & Crisp Broadsheet Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border text-xs sm:text-sm text-muted-foreground">
              <div className="flex flex-wrap items-center gap-4 font-sans">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                  <Eye size={14} className="text-brand" />
                  <span>
                    {formatViews(video.views)}{" "}
                    {locale === "ne" ? "हेराइ" : "views"}
                  </span>
                </span>
                <span className="text-border">|</span>
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock size={14} className="text-brand-secondary" />
                  <RelativeTime date={video.publishedAt} locale={locale} />
                </span>
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleLike}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold border transition-colors cursor-pointer",
                    hasLiked
                      ? "bg-destructive/10 text-destructive border-destructive/40"
                      : "bg-background text-foreground border-border hover:border-brand hover:text-brand",
                  )}
                >
                  <Heart
                    size={15}
                    className={
                      hasLiked ? "fill-destructive text-destructive" : ""
                    }
                  />
                  <span className="font-mono">{likes}</span>
                </button>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-background text-foreground border border-border hover:border-brand hover:text-brand transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check size={15} className="text-brand" />
                      <span>{locale === "ne" ? "कपी भयो" : "Copied"}</span>
                    </>
                  ) : (
                    <>
                      <Share2 size={15} />
                      <span>{locale === "ne" ? "सेयर" : "Share"}</span>
                    </>
                  )}
                </button>

                {externalWatchUrl && (
                  <a
                    href={externalWatchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-background text-foreground border border-border hover:border-brand-secondary hover:text-brand-secondary transition-colors"
                  >
                    <ExternalLink size={14} />
                    <span>
                      {videoSource.platform !== "direct" &&
                      videoSource.platform !== "unknown"
                        ? videoSource.platformLabel
                        : locale === "ne"
                          ? "खोल्नुहोस्"
                          : "Open"}
                    </span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Broadsheet Comments Section */}
          <div className="bg-background border border-border p-5 sm:p-7">
            <VideoComments videoId={video.id} />
          </div>
        </div>

        {/* ── Right Sidebar: Recommended Videos & Ad (4 cols) ── */}
        <aside className="lg:col-span-4 min-w-0 space-y-6">
          <div className="bg-background border border-border border-t-[3px] border-t-brand-secondary p-5 sm:p-6">
            <FTSectionDivider
              title={locale === "ne" ? "अन्य भिडियोहरू" : "More Videos"}
              as="h3"
              className="!mt-0 !mb-5"
            />
            <div className="divide-y divide-border/70">
              {otherVideos.map((item) => (
                <Link
                  key={item.id}
                  href={`/videos/${item.id}`}
                  onClick={stopPlayback}
                  className="group scroll-reveal-card flex gap-3.5 py-3.5 first:pt-0 last:pb-0 transition-colors"
                >
                  <div className="relative w-28 aspect-[16/10] border border-border overflow-hidden shrink-0 bg-surface">
                    <Image
                      src={
                        normalizeImageUrl(item.thumbnail) ||
                        "/images/places/api_himal.jpg"
                      }
                      alt={t(item.title)}
                      fill
                      className="object-cover group-hover:scale-105 transition-transform duration-200 ease-out"
                      sizes="112px"
                    />
                    {item.duration && (
                      <span className="absolute bottom-1 right-1 text-[10px] font-mono font-semibold text-white bg-black/85 px-1.5 py-0.5">
                        {item.duration}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                    <h4 className="text-[13.5px] font-bold font-headline text-foreground leading-snug line-clamp-2 group-hover:text-brand-secondary transition-colors">
                      {t(item.title)}
                    </h4>
                    <div className="flex items-center gap-2 text-[11px] font-mono text-muted-foreground mt-1.5">
                      <span className="inline-flex items-center gap-1">
                        <Eye size={11} />
                        {formatViews(item.views)}
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Video Detail Sidebar Ad */}
          <AdBanner placement="sidebar" page="video" className="!my-0" />
        </aside>
      </div>
    </>
  );
}
