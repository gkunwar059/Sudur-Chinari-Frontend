import { normalizeImageUrl } from "@/lib/utils";
import type { VideoItem } from "@/types";

export type VideoPlatform =
  | "youtube"
  | "tiktok"
  | "instagram"
  | "facebook"
  | "direct"
  | "unknown";

export interface ParsedVideoSource {
  platform: VideoPlatform;
  /** Iframe src (for youtube/tiktok/instagram/facebook) or media src (for direct) */
  embedUrl: string;
  /** External watch URL for "Open on <Platform>" fallback links */
  externalUrl: string;
  youtubeId?: string;
  isVertical: boolean;
  platformLabel: string;
  /** True when the platform supports inline iframe or HTML5 video playback */
  canEmbed: boolean;
}

function extractYouTubeIdFromString(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (/^[\w-]{11}$/.test(trimmed)) return trimmed;
  const match = trimmed.match(
    /(?:youtube\.com\/(?:watch\?.*v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/i,
  );
  return match?.[1] || "";
}

function extractTikTokId(url: string): string {
  const match = url.match(
    /(?:tiktok\.com\/(?:@[^/]+\/video|embed\/v2|player\/v1|v)\/|m\.tiktok\.com\/v\/)(\d+)/i,
  );
  return match?.[1] || "";
}

function extractInstagramEmbed(
  url: string,
): { embedUrl: string; externalUrl: string } | null {
  const match = url.match(
    /instagram\.com\/(?:[^/]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i,
  );
  if (!match) return null;
  const rawType = match[1].toLowerCase();
  const shortcode = match[2];
  const canonicalType = rawType === "p" ? "p" : "reel";
  return {
    embedUrl: `https://www.instagram.com/${canonicalType}/${shortcode}/embed/`,
    externalUrl: `https://www.instagram.com/${canonicalType}/${shortcode}/`,
  };
}

function isFacebookVideoUrl(url: string): boolean {
  return /(?:^https?:\/\/)?(?:www\.|m\.|web\.)?(?:facebook\.com\/|fb\.watch\/)/i.test(
    url,
  );
}

function buildFacebookEmbedUrl(url: string): string {
  if (/facebook\.com\/plugins\/video\.php/i.test(url)) {
    try {
      const parsed = new URL(url);
      parsed.searchParams.set("show_text", "false");
      parsed.searchParams.set("autoplay", "true");
      return parsed.toString();
    } catch {
      return url;
    }
  }
  const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(normalized)}&show_text=false&autoplay=true`;
}

/**
 * Resolves a VideoItem's youtube_id / video_url into a unified playback descriptor
 * supporting YouTube, TikTok, Instagram Reels/Posts, Facebook Videos/Reels, and direct MP4/media files.
 */
export function parseVideoSource(
  video: Pick<VideoItem, "youtube_id" | "video_url" | "isShort">,
): ParsedVideoSource {
  const rawYt = (video.youtube_id || "").trim();
  const rawUrl = (video.video_url || "").trim();

  // 1. YouTube (check youtube_id first, then video_url)
  const ytFromId = extractYouTubeIdFromString(rawYt);
  const ytFromUrl = extractYouTubeIdFromString(rawUrl);
  const youtubeId = ytFromId || ytFromUrl;
  if (youtubeId) {
    const isShort = Boolean(
      video.isShort ||
        /youtube\.com\/shorts\//i.test(rawUrl) ||
        /youtube\.com\/shorts\//i.test(rawYt),
    );
    return {
      platform: "youtube",
      embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&playsinline=1&rel=0&modestbranding=1&enablejsapi=1`,
      externalUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
      youtubeId,
      isVertical: isShort,
      platformLabel: "YouTube",
      canEmbed: true,
    };
  }

  // Allow users/admins who accidentally pasted a social URL into youtube_id
  const candidateUrl = rawUrl || (/^https?:\/\//i.test(rawYt) ? rawYt : "");
  if (!candidateUrl) {
    return {
      platform: "unknown",
      embedUrl: "",
      externalUrl: "",
      isVertical: Boolean(video.isShort),
      platformLabel: "Video",
      canEmbed: false,
    };
  }

  // 2. TikTok
  if (/tiktok\.com/i.test(candidateUrl)) {
    const tiktokId = extractTikTokId(candidateUrl);
    if (tiktokId) {
      return {
        platform: "tiktok",
        embedUrl: `https://www.tiktok.com/player/v1/${tiktokId}?autoplay=1&music_info=0&description=0&rel=0`,
        externalUrl: candidateUrl,
        isVertical: true,
        platformLabel: "TikTok",
        canEmbed: true,
      };
    }
    // Short link (vm.tiktok.com / vt.tiktok.com) without numeric ID
    return {
      platform: "tiktok",
      embedUrl: "",
      externalUrl: candidateUrl,
      isVertical: true,
      platformLabel: "TikTok",
      canEmbed: false,
    };
  }

  // 3. Instagram (Reels / Posts / TV)
  if (/instagram\.com/i.test(candidateUrl)) {
    const ig = extractInstagramEmbed(candidateUrl);
    if (ig) {
      return {
        platform: "instagram",
        embedUrl: ig.embedUrl,
        externalUrl: ig.externalUrl,
        isVertical: true,
        platformLabel: "Instagram",
        canEmbed: true,
      };
    }
    return {
      platform: "instagram",
      embedUrl: "",
      externalUrl: candidateUrl,
      isVertical: true,
      platformLabel: "Instagram",
      canEmbed: false,
    };
  }

  // 4. Facebook (Videos / Reels / Watch)
  if (isFacebookVideoUrl(candidateUrl)) {
    const isReel = Boolean(
      video.isShort || /facebook\.com\/(?:reel|share\/r)\//i.test(candidateUrl),
    );
    return {
      platform: "facebook",
      embedUrl: buildFacebookEmbedUrl(candidateUrl),
      externalUrl: /^https?:\/\//i.test(candidateUrl)
        ? candidateUrl
        : `https://${candidateUrl}`,
      isVertical: isReel,
      platformLabel: "Facebook",
      canEmbed: true,
    };
  }

  // 5. Direct MP4 / WebM / media stream URL
  const normalizedDirect = normalizeImageUrl(candidateUrl);
  return {
    platform: "direct",
    embedUrl: normalizedDirect,
    externalUrl: normalizedDirect,
    isVertical: Boolean(video.isShort),
    platformLabel: "Video",
    canEmbed: true,
  };
}
