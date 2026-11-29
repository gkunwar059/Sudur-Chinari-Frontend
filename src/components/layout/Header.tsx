"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Search,
  Menu,
  X,
  Sun,
  Moon,
  User,
  ChevronDown,
  LogOut,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";
import { useNavigationMenu } from "@/context/NavigationContext";
import Logo from "@/components/common/Logo";
import CategoryThumb from "@/components/common/CategoryThumb";
import { cn, getCurrentNepaliDateString } from "@/lib/utils";
import { AnimatePresence, motion } from "framer-motion";
import LocalizedLink from "@/components/i18n/LocalizedLink";
import LanguageSwitcher from "@/components/i18n/LanguageSwitcher";
import { stripLocalePrefix } from "@/lib/i18n/paths";
import { useBodyScrollLock } from "@/lib/scroll-lock";
import AuthModal from "@/components/auth/AuthModal";
import AdBanner from "@/components/common/AdBanner";
import type { BilingualText, Category } from "@/types";

interface NavItem {
  key: string;
  label: BilingualText;
  href: string;
  icon?: any;
  children: Category[];
}

/** Primary navigation links displayed in the header */
const HEADER_NAV_CONFIG: {
  key: string;
  label: BilingualText;
  href: string;
  categorySlug?: string;
}[] = [
  {
    key: "home",
    label: { ne: "गृहपृष्ठ", en: "Home" },
    href: "/",
  },
  {
    key: "district",
    label: { ne: "जिल्ला", en: "Districts" },
    href: "/district",
  },
  {
    key: "products",
    label: { ne: "सुदूर उत्पादन", en: "Local Products" },
    href: "/products",
  },
  {
    key: "yatayat",
    label: { ne: "सुदूर यातायात", en: "Sudur Yatayat" },
    href: "/yatayat",
  },
  {
    key: "stay",
    label: { ne: "होटल तथा बासस्थान", en: "Hotel and Stay" },
    href: "/stay",
    categorySlug: "stay",
  },
  {
    key: "news",
    label: { ne: "समाचार", en: "News" },
    href: "/news",
    categorySlug: "news",
  },
];

const LAYOUT_ROUTES = new Set([
  "news",
  "politics",
  "sports",
  "tourism",
  "stay",
]);

const categoryHref = (cat: Category) => {
  const isTopLevel = !cat.parent && !cat.parent_slug;
  const layout = cat.layout_type === "stayor_hotel" ? "stay" : cat.layout_type;

  if (layout && LAYOUT_ROUTES.has(layout)) {
    return isTopLevel ? `/${layout}` : `/${layout}/category/${cat.slug}`;
  }

  return `/category/${cat.slug}`;
};

function isNavItemActive(item: NavItem, path: string) {
  if (item.href === "/") return path === "/";
  if (path === item.href || path.startsWith(`${item.href}/`)) return true;
  return item.children.some((c) => path === categoryHref(c));
}

export default function Header() {
  const pathname = usePathname();
  const unprefixedPath = stripLocalePrefix(pathname);
  const router = useRouter();
  const { locale, setLocale, t, tr } = useLanguage();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);
  const { user, logout } = useAuth();
  const menu = useNavigationMenu();
  const [openSubmenuKey, setOpenSubmenuKey] = useState<string | null>(null);
  const navigationRef = useRef<HTMLDivElement>(null);
  const [expandedMobileKey, setExpandedMobileKey] = useState<string | null>(
    null,
  );
  const [isScrolled, setIsScrolled] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);

  useBodyScrollLock(menuOpen);

  useEffect(() => {
    let frame: number | null = null;
    let scrolled = false;

    const updateScrollState = () => {
      frame = null;
      // Separate thresholds prevent tiny scroll movements from toggling the header.
      const nextScrolled = scrolled ? window.scrollY > 16 : window.scrollY > 64;
      if (nextScrolled !== scrolled) {
        scrolled = nextScrolled;
        setIsScrolled(nextScrolled);
      }
    };
    const handleScroll = () => {
      if (frame === null) frame = window.requestAnimationFrame(updateScrollState);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    updateScrollState();
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frame !== null) window.cancelAnimationFrame(frame);
    };
  }, []);

  const navItems = useMemo<NavItem[]>(() => {
    return HEADER_NAV_CONFIG.map((cfg) => {
      const cat = cfg.categorySlug
        ? menu.find(
            (c) =>
              c.slug === cfg.categorySlug ||
              c.layout_type === cfg.categorySlug,
          )
        : undefined;

      return {
        key: cfg.key,
        label: cfg.label,
        href: cfg.href,
        children: cat?.children ?? [],
      };
    });
  }, [menu]);

  const stripItem = navItems.find(
    (item) => item.key === openSubmenuKey && item.children.length > 0,
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  // Reset transient menu state on navigation
  useEffect(() => {
    setOpenSubmenuKey(null);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!openSubmenuKey) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!navigationRef.current?.contains(event.target as Node)) {
        setOpenSubmenuKey(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const submenu = document.getElementById(`header-submenu-${openSubmenuKey}`);
      if (submenu?.contains(document.activeElement)) {
        document.getElementById(`header-nav-${openSubmenuKey}`)?.focus();
      }
      setOpenSubmenuKey(null);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [openSubmenuKey]);

  useEffect(() => {
    if (!profileOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (
        profileRef.current &&
        !profileRef.current.contains(event.target as Node)
      ) {
        setProfileOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setProfileOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
    }
  };

  // Bikram Sambat / Nepali date format matching reference image
  const getDisplayDate = () => {
    if (locale === "ne") {
      return getCurrentNepaliDateString();
    }
    return new Date().toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  };

  return (
    <>
      {/* ── Top Masthead Bar: Taller Logo + Date underneath (Left) & 750×85 Desktop Ear Panel (Right) ── */}
      <div className="relative isolate border-b border-border/70 bg-background">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
        >
          <Image
            src="/images/header_banner.jpg"
            alt="Sudurpashchim Mountain & River Landscape"
            fill
            sizes="100vw"
            quality={80}
            priority
            className="object-cover object-[center_35%] opacity-40 dark:opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-background/95 via-background/70 to-background/95" />
          <div className="absolute inset-0 bg-gradient-to-r from-brand/10 via-transparent to-brand-secondary/10" />
        </div>

        <div className="container-editorial py-3 sm:py-4 lg:py-4">
          <div className="flex min-h-[76px] sm:min-h-[88px] lg:min-h-[104px] items-center justify-between gap-3 sm:gap-6 min-w-0">
            {/* Left: Logo with Date directly underneath */}
            <div className="flex flex-col items-start justify-center gap-1 shrink-0 min-w-0">
              <Logo />
              <span
                suppressHydrationWarning
                className="text-[11px] sm:text-xs text-muted-foreground font-medium tracking-wide leading-tight pl-0.5"
              >
                {mounted ? getDisplayDate() : ""}
              </span>
            </div>

            {/* Right (Desktop lg+): 750 × 85 px Desktop Ear Panel Ad */}
            <div className="hidden lg:flex flex-1 items-center justify-end min-w-0">
              <AdBanner
                placement="header-ear"
                page="all"
                className="!my-0 max-w-[750px]"
              />
            </div>

            {/* Right (Mobile / Tablet < lg): Compact controls + Menu button */}
            <div className="flex lg:hidden items-center gap-1 sm:gap-2 text-sm shrink-0">
              <LanguageSwitcher />

              {!user ? (
                <button
                  type="button"
                  onClick={() => setIsLoginModalOpen(true)}
                  aria-label={locale === "ne" ? "लगइन" : "Login"}
                  className="text-foreground hover:text-brand transition-colors p-2 min-h-[40px] flex items-center justify-center cursor-pointer"
                >
                  <User size={18} strokeWidth={2} />
                </button>
              ) : (
                <div ref={profileRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileOpen((open) => !open)}
                    aria-label="Open profile"
                    aria-expanded={profileOpen}
                    className="flex items-center justify-center p-1.5 min-h-[40px] cursor-pointer"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">
                      {(user.first_name || user.username || "U")
                        .charAt(0)
                        .toUpperCase()}
                    </span>
                  </button>
                  <AnimatePresence>
                    {profileOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 top-full z-50 mt-2 w-64 rounded-xl border border-border bg-background p-4 shadow-xl"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-bold text-white">
                            {(user.first_name || user.username || "U")
                              .charAt(0)
                              .toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground">
                              {user.first_name
                                ? `${user.first_name} ${user.last_name || ""}`.trim()
                                : user.username}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {user.email}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setProfileOpen(false);
                            logout();
                          }}
                          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-semibold text-muted-foreground hover:border-red-200 hover:bg-red-50 hover:text-red-500 transition-colors cursor-pointer dark:hover:bg-red-950/30"
                        >
                          <LogOut size={14} />
                          {locale === "ne" ? "लगआउट" : "Logout"}
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              <button
                type="button"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                aria-label="Toggle theme"
                className="hidden sm:flex text-foreground hover:text-brand transition-colors p-2 min-h-[40px] min-w-[40px] items-center justify-center cursor-pointer rounded-full hover:bg-surface"
              >
                {mounted && theme === "dark" ? (
                  <Moon size={18} className="text-brand" />
                ) : (
                  <Sun size={18} className="text-warning" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                aria-label="Search"
                className="text-foreground hover:text-brand transition-colors p-2 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
              >
                <Search size={18} strokeWidth={2} />
              </button>

              <button
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-label="Toggle menu"
                className="text-foreground hover:text-brand transition-colors p-2 min-h-[40px] min-w-[40px] flex items-center justify-center cursor-pointer"
              >
                {menuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Sticky Main Nav Bar: Navigation Links + Desktop Controls (Language, Login, Theme, Search) ── */}
      <header
        ref={navigationRef}
        onMouseLeave={() => setOpenSubmenuKey(null)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setOpenSubmenuKey(null);
          }
        }}
        className={cn(
          "sticky top-0 isolate border-b border-border bg-background/98 backdrop-blur-xs transition-shadow duration-300",
          isScrolled
            ? "shadow-md bg-background/95"
            : "shadow-[0_1px_3px_rgba(0,0,0,0.03)]",
          menuOpen ? "z-[200]" : "z-50",
        )}
      >
        <div className="container-editorial">
          <div className="flex min-h-12 sm:min-h-[3.25rem] items-center justify-between gap-4 min-w-0">
            {/* Primary Navigation Links */}
            <div className="flex-1 min-w-0 overflow-x-auto no-scrollbar">
              <nav
                className="flex min-h-12 items-center justify-start flex-nowrap gap-x-5 sm:gap-x-7 lg:gap-x-8 xl:gap-x-10"
                aria-label="Main"
              >
                {navItems.map((item) => {
                  const isActive = isNavItemActive(item, unprefixedPath);
                  const hasChildren = item.children.length > 0;
                  const isExpanded = stripItem?.key === item.key;

                  return (
                    <LocalizedLink
                      key={item.key}
                      id={`header-nav-${item.key}`}
                      href={item.href}
                      onMouseEnter={() =>
                        setOpenSubmenuKey(hasChildren ? item.key : null)
                      }
                      onFocus={() =>
                        setOpenSubmenuKey(hasChildren ? item.key : null)
                      }
                      onClick={() => setOpenSubmenuKey(null)}
                      aria-expanded={hasChildren ? isExpanded : undefined}
                      aria-controls={
                        isExpanded ? `header-submenu-${item.key}` : undefined
                      }
                      className={cn(
                        "relative inline-flex min-h-12 items-center text-[13.5px] sm:text-[14.5px] tracking-normal transition-colors whitespace-nowrap shrink-0 group",
                        isActive
                          ? "text-brand font-bold"
                          : "text-foreground/85 hover:text-brand font-medium",
                      )}
                    >
                      <span>{t(item.label)}</span>
                      <span
                        className={cn(
                          "absolute bottom-0 left-0 right-0 h-[3px] bg-brand rounded-none transition-all duration-200",
                          isActive
                            ? "opacity-100 scale-x-100"
                            : "opacity-0 scale-x-0 group-hover:opacity-60 group-hover:scale-x-100",
                        )}
                      />
                    </LocalizedLink>
                  );
                })}
              </nav>
            </div>

            {/* Right Controls inside Main Nav Bar (Desktop lg+): ने|EN, Login, Theme, Search */}
            <div className="hidden lg:flex items-center gap-2.5 text-sm shrink-0 pl-3 border-l border-border/70">
              {/* Language Switch: ने | EN */}
              <LanguageSwitcher />

              {/* User Profile / Login */}
              {user ? (
                <div className="flex items-center gap-2.5 ml-1">
                  <span className="text-sm font-semibold truncate max-w-[110px]">
                    {user.username}
                  </span>
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="text-xs font-semibold text-muted-foreground hover:text-red-500 transition-colors cursor-pointer"
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsLoginModalOpen(true)}
                  className="flex items-center justify-center gap-1.5 px-3.5 py-1.5 bg-brand hover:bg-brand-dark text-white transition-colors cursor-pointer font-bold shadow-sm"
                >
                  <User size={14} strokeWidth={2.5} />
                  <span className="text-xs">
                    {locale === "ne" ? "लगइन" : "Login"}
                  </span>
                </button>
              )}

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
                aria-label="Toggle theme"
                className="flex text-foreground hover:text-brand transition-colors p-2 min-h-[38px] min-w-[38px] items-center justify-center cursor-pointer rounded-full hover:bg-surface"
              >
                {mounted && theme === "dark" ? (
                  <Moon size={18} className="text-brand" />
                ) : (
                  <Sun size={18} className="text-warning" />
                )}
              </button>

              {/* Search Icon button */}
              <button
                type="button"
                onClick={() => setSearchOpen(!searchOpen)}
                aria-label="Search"
                className="flex text-foreground hover:text-brand transition-colors p-2 min-h-[38px] min-w-[38px] items-center justify-center cursor-pointer rounded-full hover:bg-surface"
              >
                <Search size={18} strokeWidth={2} />
              </button>
            </div>
          </div>

          {/* Inline Search Bar when search button clicked */}
          {searchOpen && (
            <form
              onSubmit={handleSearchSubmit}
              className="relative max-w-xl mx-auto pb-3 animate-fadeIn"
            >
              <input
                autoFocus
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={tr("searchPlaceholder")}
                className="w-full pl-10 pr-24 py-2.5 border border-border bg-background rounded-none text-sm focus:outline-none focus:border-brand shadow-xs"
              />
              <Search
                size={16}
                className="absolute left-3.5 top-3.5 text-gray-400"
              />
              <button
                type="submit"
                className="absolute right-1.5 top-1.5 bottom-4.5 px-3.5 bg-brand text-white text-xs font-semibold rounded-none hover:bg-brand-dark transition-colors cursor-pointer flex items-center"
              >
                {tr("search")}
              </button>
            </form>
          )}
        </div>

        {/* ── Sub-menu Strip: sub-categories with images (hover on desktop / active section) ── */}
        <AnimatePresence initial={false}>
          {stripItem && (
            <motion.div
              key={stripItem.key}
              id={`header-submenu-${stripItem.key}`}
              initial={{ opacity: 0, y: -3 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.1, ease: "easeOut" }}
              className="absolute top-full left-0 border-t border-border/70 bg-background w-full overflow-hidden shadow-md"
            >
              <div className="container-editorial overflow-x-auto no-scrollbar">
                <nav
                  className="flex items-center justify-center gap-2 sm:gap-4 py-2"
                  aria-label={t(stripItem.label)}
                >
                  {stripItem.children.map((child) => {
                    const childHref = categoryHref(child);
                    const isChildActive = unprefixedPath === childHref;
                    const childLabel = t(child.name);
                    return (
                      <LocalizedLink
                        key={child.slug}
                        href={childHref}
                        onClick={() => setOpenSubmenuKey(null)}
                        className={cn(
                          "group flex items-center gap-2 px-3 py-1 rounded-none text-xs sm:text-sm font-medium transition-colors shrink-0 whitespace-nowrap",
                          isChildActive
                            ? "text-brand font-semibold"
                            : "text-muted-foreground hover:text-brand",
                        )}
                      >
                        {child.image && (
                          <CategoryThumb
                            image={child.image}
                            label={childLabel}
                            size={24}
                            className="transition-transform duration-200 group-hover:scale-105"
                          />
                        )}
                        <span>{childLabel}</span>
                      </LocalizedLink>
                    );
                  })}
                </nav>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* ── Mobile Menu Sidebar ── */}
      {mounted &&
        createPortal(
          <AnimatePresence>
            {menuOpen && (
              <>
                {/* Backdrop */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  onClick={() => setMenuOpen(false)}
                  className="fixed inset-0 bg-black/45 z-[300] lg:hidden"
                />

                {/* Sidebar */}
                <motion.div
                  initial={{ x: "100%" }}
                  animate={{ x: 0 }}
                  exit={{ x: "100%" }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="fixed top-0 right-0 bottom-0 w-[280px] bg-background z-[301] lg:hidden shadow-2xl flex flex-col"
                >
                  <div className="flex items-center justify-between p-4 border-b border-border">
                    <span className="font-bold text-lg text-foreground">Menu</span>
                    <button
                      type="button"
                      onClick={() => setMenuOpen(false)}
                      aria-label="Close menu"
                      className="p-2 text-muted-foreground hover:text-foreground transition-colors bg-surface rounded-full min-h-[38px] min-w-[38px] flex items-center justify-center cursor-pointer"
                    >
                      <X size={20} />
                    </button>
                  </div>

                  <div className="flex items-center gap-3 px-4 py-4 border-b border-border">
                    <div
                      className={cn(
                        "flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg font-bold",
                        user
                          ? "bg-brand text-white"
                          : "bg-surface text-muted-foreground",
                      )}
                    >
                      {user ? (
                        (user.first_name || user.username || "U")
                          .charAt(0)
                          .toUpperCase()
                      ) : (
                        <User size={22} />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      {user ? (
                        <>
                          <p className="truncate text-sm font-semibold text-foreground">
                            {user.first_name
                              ? `${user.first_name} ${user.last_name || ""}`.trim()
                              : user.username}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {user.email}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-semibold text-foreground">
                            {locale === "ne" ? "अतिथि" : "Guest"}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {locale === "ne"
                              ? "खातामा लगइन गर्नुहोस्"
                              : "Sign in to your account"}
                          </p>
                        </>
                      )}
                    </div>
                    {user ? (
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setMenuOpen(false);
                        }}
                        aria-label={locale === "ne" ? "लगआउट" : "Logout"}
                        title={locale === "ne" ? "लगआउट" : "Logout"}
                        className="p-2 text-muted-foreground hover:text-red-500 transition-colors bg-surface rounded-full min-h-[38px] min-w-[38px] flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <LogOut size={18} />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          setIsLoginModalOpen(true);
                        }}
                        className="text-xs font-semibold text-brand hover:text-brand-dark transition-colors shrink-0"
                      >
                        {locale === "ne" ? "लगइन" : "Login"}
                      </button>
                    )}
                  </div>

                  <div className="flex-1 overflow-y-auto overscroll-contain py-4 px-4">
                    <nav className="flex flex-col gap-1">
                      {navItems.map((item) => {
                        const isActive = isNavItemActive(item, unprefixedPath);
                        const hasChildren = item.children.length > 0;
                        const isExpanded =
                          expandedMobileKey === item.key ||
                          (expandedMobileKey === null && isActive && hasChildren);
                        return (
                          <div key={item.key}>
                            <div className="flex items-center gap-1">
                              <LocalizedLink
                                href={item.href}
                                onClick={() => setMenuOpen(false)}
                                className={cn(
                                  "flex-1 px-4 py-2.5 rounded-xl text-base font-medium transition-all flex items-center gap-2.5",
                                  isActive
                                    ? "bg-brand/10 text-brand"
                                    : "text-foreground hover:bg-surface",
                                )}
                              >
                                {item.icon && (
                                  <item.icon size={18} className="shrink-0" />
                                )}
                                {t(item.label)}
                              </LocalizedLink>
                              {hasChildren && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedMobileKey(isExpanded ? "" : item.key)
                                  }
                                  aria-label={`Toggle ${t(item.label)} sub-menu`}
                                  aria-expanded={isExpanded}
                                  className="p-2.5 rounded-xl text-muted-foreground hover:bg-surface hover:text-brand transition-colors"
                                >
                                  <ChevronDown
                                    size={18}
                                    className={cn(
                                      "transition-transform duration-200",
                                      isExpanded && "rotate-180",
                                    )}
                                  />
                                </button>
                              )}
                            </div>

                            <AnimatePresence initial={false}>
                              {hasChildren && isExpanded && (
                                <motion.div
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.2 }}
                                  className="overflow-hidden"
                                >
                                  <div className="ml-4 pl-3 border-l-2 border-brand/20 py-1 flex flex-col gap-0.5">
                                    {item.children.map((child) => {
                                      const childHref = categoryHref(child);
                                      const childLabel = t(child.name);
                                      return (
                                        <LocalizedLink
                                          key={child.slug}
                                          href={childHref}
                                          onClick={() => setMenuOpen(false)}
                                          className={cn(
                                            "flex items-center gap-3 px-2 py-2 rounded-lg text-sm font-medium transition-colors",
                                            unprefixedPath === childHref
                                              ? "text-brand bg-brand/5"
                                              : "text-foreground hover:bg-surface",
                                          )}
                                        >
                                          <CategoryThumb
                                            image={child.image}
                                            label={childLabel}
                                            size={30}
                                          />
                                          {childLabel}
                                        </LocalizedLink>
                                      );
                                    })}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        );
                      })}
                    </nav>
                  </div>

                  <div className="p-4 pb-safe border-t border-border bg-surface/50 flex items-center justify-between gap-2">
                    <LanguageSwitcher />
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs text-muted-foreground font-medium font-sans">
                        {mounted && theme === "dark"
                          ? locale === "ne"
                            ? "डार्क"
                            : "Dark"
                          : locale === "ne"
                            ? "लाइट"
                            : "Light"}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setTheme(theme === "dark" ? "light" : "dark")
                        }
                        aria-label="Toggle theme"
                        className={cn(
                          "relative inline-flex h-[26px] w-[50px] items-center rounded-full transition-colors cursor-pointer shrink-0 border border-transparent shadow-inner",
                          theme === "dark" ? "bg-brand" : "bg-gray-300",
                        )}
                      >
                        <span
                          className={cn(
                            "inline-flex flex-shrink-0 items-center justify-center h-[20px] w-[20px] transform rounded-full bg-white transition-transform duration-200 ease-in-out shadow-sm",
                            theme === "dark"
                              ? "translate-x-[26px]"
                              : "translate-x-[4px]",
                          )}
                        >
                          {mounted && theme === "dark" ? (
                            <Moon size={12} className="text-brand" />
                          ) : (
                            <Sun size={12} className="text-warning" />
                          )}
                        </span>
                      </button>
                    </div>
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>,
          document.body,
        )}

      {/* ── Auth Modal (Extracted Component) ── */}
      <AuthModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
      />
    </>
  );
}
