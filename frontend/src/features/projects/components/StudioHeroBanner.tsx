import { useEffect, useRef, useState } from "react";
import { AutoHeight } from "@animate-ui/react/primitives/effects/auto-height";
import { Fade } from "@animate-ui/react/primitives/effects/fade";
import { ChevronDown, ChevronUp, Cpu, Layers, Plus, Sparkles } from "lucide-react";

import heroAcousticBackdrop from "@/assets/hero-sculptural-3d-acoustic.jpg";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { Button } from "@/components/ui/button";
import { STUDIO_EASE_OUT } from "@/lib/motion";
import { cn } from "@/lib/utils";

const HERO_COLLAPSE_KEY = "dubbing-studio-hero-collapsed";

interface StudioHeroBannerProps {
  totalProjects: number;
  activeJobs: number;
  onCreateProject: () => void;
}

const WAVE_HEIGHTS = [28, 54, 82, 46, 94, 64, 38, 76, 90, 52, 68, 42, 86, 60, 34];

export function StudioHeroBanner({
  totalProjects,
  activeJobs,
  onCreateProject,
}: StudioHeroBannerProps) {
  const bannerRef = useRef<HTMLElement | null>(null);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(HERO_COLLAPSE_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [isHovered, setIsHovered] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(() =>
    typeof document === "undefined" ? true : !document.hidden,
  );

  useEffect(() => {
    try {
      localStorage.setItem(HERO_COLLAPSE_KEY, collapsed ? "1" : "0");
    } catch {
      // Ignore storage errors
    }
  }, [collapsed]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    function handleVisibility() {
      setIsTabVisible(!document.hidden);
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  useEffect(() => {
    const node = bannerRef.current;
    if (!node || typeof IntersectionObserver === "undefined" || collapsed) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]) {
          setIsInView(entries[0].isIntersecting);
        }
      },
      { threshold: 0.1 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [collapsed]);

  const waveActive = isInView && isTabVisible && (isHovered || activeJobs > 0);

  return (
    <AutoHeight deps={[collapsed]} transition={{ duration: 0.24, ease: STUDIO_EASE_OUT }}>
      <Fade
        key={collapsed ? "collapsed" : "expanded"}
        initialOpacity={0}
        opacity={1}
        transition={{ duration: 0.18, ease: STUDIO_EASE_OUT }}
      >
        {collapsed ? (
          <section
            aria-label="Giới thiệu Studio"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3"
          >
            <div className="flex min-w-0 items-center gap-3">
              <BrandLogo className="size-5 shrink-0" />
              <span className="truncate text-sm font-medium text-foreground">
                Dubbing Studio · Trung → Việt chuẩn timeline
              </span>
              <span className="hidden rounded-full border border-[var(--studio-cyan-border)] bg-[var(--studio-cyan-bg)] px-2.5 py-0.5 font-mono text-xs text-[var(--studio-cyan-ink)] tabular-nums sm:inline-flex">
                {totalProjects} project · {activeJobs} job
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={onCreateProject} className="gap-1.5">
                <Plus className="size-4" />
                Tạo project
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setCollapsed(false)}
                aria-expanded={false}
                className="gap-1 text-muted-foreground"
              >
                <ChevronDown className="size-4" />
                Mở rộng
              </Button>
            </div>
          </section>
        ) : (
          <section
            ref={bannerRef}
            aria-label="Không gian xử lý Dubbing Studio"
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            className="studio-hero-surface relative overflow-hidden rounded-2xl border border-border p-5 sm:p-7"
          >
            <img
              src={heroAcousticBackdrop}
              alt=""
              aria-hidden="true"
              className="studio-hero-artwork pointer-events-none absolute inset-0 h-full w-full object-cover object-right select-none"
            />
            <div
              aria-hidden="true"
              className="studio-hero-scrim pointer-events-none absolute inset-0"
            />

            <div className="relative z-10 grid grid-cols-1 gap-6 lg:grid-cols-[1.35fr_0.95fr] lg:items-center">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 pr-12 sm:pr-24 lg:pr-0">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--studio-accent-border)] bg-accent px-2.5 py-1 text-xs font-medium text-accent-foreground">
                    <Sparkles className="size-3.5 shrink-0" />
                    Phụ đề &amp; Lồng tiếng Local
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--studio-cyan-border)] bg-[var(--studio-cyan-bg)] px-2.5 py-1 font-mono text-xs text-[var(--studio-cyan-ink)]">
                    <Cpu className="size-3.5 shrink-0" />
                    CPU Local · PostgreSQL
                  </span>
                </div>

                <h2 className="mt-3.5 text-xl font-semibold tracking-tight text-foreground sm:text-3xl">
                  Tổ chức project &amp; lồng tiếng Trung → Việt chuẩn timeline
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--studio-text-secondary)]">
                  Quản lý video nguồn bất biến, gán người nói theo từng clip và chốt profile xử lý{" "}
                  <span className="font-mono text-xs text-foreground">sub / dub / both</span> ngay
                  trên máy Windows của bạn.
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-3">
                  <Button size="lg" onClick={onCreateProject} className="h-10 gap-2 px-4">
                    <Plus className="size-4" />
                    Tạo project mới
                  </Button>
                  <span className="inline-flex items-center gap-2 text-xs text-muted-foreground tabular-nums">
                    <Layers className="size-4 shrink-0 text-[var(--studio-accent-text)]" />
                    <span>
                      <strong className="font-semibold text-foreground">{totalProjects}</strong>{" "}
                      project &middot;{" "}
                      <strong className="font-semibold text-foreground">{activeJobs}</strong> job
                      đang xử lý
                    </span>
                  </span>
                </div>
              </div>

              {/* Bilingual Timeline & Acoustic Wave Preview */}
              <div className="studio-hero-panel min-w-0 rounded-xl p-4 lg:mt-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <BrandLogo className="size-5 shrink-0" />
                    <span className="truncate text-xs font-medium text-foreground">
                      Timeline đồng bộ lời Việt
                    </span>
                  </div>
                  <span className="font-mono text-xs text-[var(--studio-cyan-ink)] tabular-nums">
                    00:12.400 → 00:15.000
                  </span>
                </div>

                <div className="mt-3 divide-y divide-border rounded-lg bg-card">
                  <div className="flex items-center justify-between gap-3 px-3 py-2">
                    <span className="shrink-0 text-xs font-medium text-muted-foreground">ZH</span>
                    <span className="min-w-0 flex-1 truncate text-xs text-foreground">
                      这里是重庆，夜晚的列车穿过城市。
                    </span>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                      ASR
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3 bg-accent/55 px-3 py-2">
                    <span className="shrink-0 text-xs font-semibold text-accent-foreground">
                      VI
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-foreground">
                      Đây là Trùng Khánh, chuyến tàu đêm băng qua phố.
                    </span>
                    <span className="shrink-0 font-mono text-xs text-[var(--studio-cyan-ink)] tabular-nums">
                      1.04×
                    </span>
                  </div>
                </div>

                <div
                  aria-hidden="true"
                  className={cn(
                    "mt-3 flex h-7 items-center justify-between gap-1 px-1",
                    waveActive && "studio-hero-wave-active",
                  )}
                >
                  {WAVE_HEIGHTS.map((height, idx) => (
                    <span
                      key={idx}
                      className="wave-bar block w-1.5 rounded-full bg-[var(--studio-cyan-signal)]"
                      style={{
                        height: `${Math.round((height / 100) * 22)}px`,
                        animationDelay: `${idx * 90}ms`,
                        opacity: idx % 3 === 0 ? 0.95 : 0.65,
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-expanded={true}
              aria-label="Thu gọn banner"
              title="Thu gọn banner"
              className="absolute top-3.5 right-3.5 z-20 inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-card/85 px-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronUp className="size-3.5" />
              <span className="hidden sm:inline">Thu gọn</span>
            </button>
          </section>
        )}
      </Fade>
    </AutoHeight>
  );
}
