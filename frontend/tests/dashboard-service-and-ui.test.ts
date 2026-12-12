import { afterEach, describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router";

import { GlobalOverviewStripView } from "@/features/projects/components/GlobalOverviewStrip";
import { ProjectDashboardView } from "@/features/projects/components/ProjectDashboardTab";
import {
  DASHBOARD_QUERY_KEYS,
  globalDashboardQueryOptions,
  projectDashboardQueryOptions,
} from "@/features/projects/queries/dashboard.queries";
import { ApiError, DEFAULT_API_BASE_URL, apiClient, isApiError } from "@/lib/api";
import { formatDurationMs } from "@/lib/format";
import {
  dashboardService,
  type GlobalDashboardSummary,
  type ProjectDashboardSummary,
} from "@/services/dashboard";
import type { HealthResponse } from "@/services/health";
import type { Project } from "@/services/projects";

const FRONTEND_ROOT = resolve(import.meta.dirname, "..");

const originalFetch = globalThis.fetch;
const originalAdapter = apiClient.defaults.adapter;

afterEach(() => {
  globalThis.fetch = originalFetch;
  apiClient.defaults.adapter = originalAdapter;
});

function makeHealthResponse(overrides: Partial<HealthResponse> = {}): HealthResponse {
  return {
    status: "ok",
    service: "Dubbing V2 API",
    environment: "test",
    database: "connected",
    detail: null,
    scheduler: "running",
    ...overrides,
  };
}

function makeGlobalSummary(
  overrides: Partial<GlobalDashboardSummary> = {},
): GlobalDashboardSummary {
  return {
    projects: {
      active: 4,
      archived: 1,
      total: 5,
    },
    media: {
      total: 18,
      total_duration_ms: 5_420_000,
    },
    profiles: {
      active: 6,
      total: 7,
    },
    speakers: {
      total: 24,
    },
    jobs: {
      total: 14,
      queued: 2,
      running: 1,
      active: 3,
      completed: 8,
      needs_review: 1,
      failed: 1,
      cancelled: 1,
    },
    recent_jobs: [
      {
        id: "42",
        project_id: "3",
        project_name: "Phim tài liệu Trùng Khánh",
        media_id: "19",
        media_name: "Tập 01 · Chuyến tàu đêm",
        media_deleted: false,
        mode: "both",
        status: "running",
        profile: "cpu",
        created_at: "2026-12-06T04:10:00Z",
        updated_at: "2026-12-06T04:12:00Z",
      },
      {
        id: "41",
        project_id: "5",
        project_name: null,
        media_id: "18",
        media_name: "Clip đã lưu trữ",
        media_deleted: true,
        mode: "sub",
        status: "needs_review",
        profile: "cuda_8gb",
        created_at: "2026-12-06T03:00:00Z",
        updated_at: "2026-12-06T03:20:00Z",
      },
    ],
    ...overrides,
  };
}

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: "3",
    name: "Phim tài liệu Trùng Khánh",
    description: "Dự án lồng tiếng phim tài liệu",
    archived_at: null,
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-06T04:12:00Z",
    media_count: 6,
    active_jobs_count: 2,
    profiles_count: 2,
    completed_jobs_count: 4,
    ...overrides,
  };
}

function makeProjectSummary(
  overrides: Partial<ProjectDashboardSummary> = {},
): ProjectDashboardSummary {
  const project = overrides.project ?? makeProject();
  return {
    project,
    counts: {
      media_count: 6,
      total_duration_ms: 1_840_000,
      speakers_count: 9,
      speakers_with_voice_count: 7,
      profiles_active_count: 2,
      profiles_archived_count: 1,
      jobs_total: 8,
      jobs_queued: 1,
      jobs_running: 1,
      jobs_active: 2,
      jobs_completed: 4,
      jobs_needs_review: 1,
      jobs_failed: 0,
      jobs_cancelled: 1,
    },
    default_profile: {
      id: "5",
      project_id: project.id,
      name: "Mặc định · Sub + Dub",
      mode: "both",
      options_json: {
        default_voice_id: "vi-VN-NamMinhNeural",
      },
      is_default: true,
      archived_at: null,
      created_at: "2026-12-01T00:00:00Z",
      updated_at: "2026-12-05T00:00:00Z",
    },
    recent_media: [
      {
        id: "19",
        project_id: project.id,
        name: "Tập 01 · Chuyến tàu đêm",
        source_type: "input_dir",
        source_filename: "tap01.mp4",
        source_path: "/input/tap01.mp4",
        byte_size: 42_000_000,
        duration_ms: 625_000,
        timeline_version: 2,
        transcript_fingerprint: null,
        metadata_json: {},
        speakers_count: 3,
        latest_job_id: "42",
        latest_job_status: "running",
        created_at: "2026-12-05T10:00:00Z",
        updated_at: "2026-12-06T04:12:00Z",
      },
    ],
    recent_jobs: [
      {
        id: "42",
        project_id: project.id,
        media_id: "19",
        media_name: "Tập 01 · Chuyến tàu đêm",
        media_deleted: false,
        processing_profile_id: "5",
        processing_profile_name: "Mặc định · Sub + Dub",
        mode: "both",
        status: "running",
        profile: "cpu",
        error_code: null,
        error_message: null,
        created_at: "2026-12-06T04:10:00Z",
        updated_at: "2026-12-06T04:12:00Z",
      },
    ],
    recent_activity: [
      {
        id: "job-42",
        kind: "job",
        action: "running",
        title: "Job #42 · Tập 01 · Chuyến tàu đêm",
        subtitle: "Mode both · cpu",
        status: "running",
        entity_id: "42",
        media_id: "19",
        occurred_at: "2026-12-06T04:12:00Z",
      },
      {
        id: "media-21",
        kind: "media",
        action: "added",
        title: "Thêm video Tập 02 · Sương mù",
        subtitle: "10:25",
        status: null,
        entity_id: "21",
        media_id: "21",
        occurred_at: "2026-12-06T04:05:00Z",
      },
      {
        id: "speaker-88",
        kind: "speaker",
        action: "updated",
        title: "Gán giọng Người dẫn chuyện",
        subtitle: "vi-VN-NamMinhNeural",
        status: null,
        entity_id: "88",
        media_id: "22",
        occurred_at: "2026-12-06T04:01:00Z",
      },
      {
        id: "profile-5",
        kind: "profile",
        action: "updated",
        title: "Cập nhật profile Mặc định · Sub + Dub",
        subtitle: "both",
        status: null,
        entity_id: "5",
        media_id: null,
        occurred_at: "2026-12-06T03:50:00Z",
      },
    ],
    ...overrides,
  };
}

function renderGlobalOverview(
  props: Partial<Parameters<typeof GlobalOverviewStripView>[0]> = {},
): string {
  const defaultProps: Parameters<typeof GlobalOverviewStripView>[0] = {
    summary: makeGlobalSummary(),
    isPending: false,
    isError: false,
    error: null,
    health: makeHealthResponse(),
    healthLoading: false,
    isBackendUp: true,
    isDbConnected: true,
    onRetrySummary: () => {},
    onRefreshHealth: () => {},
    onCreateProject: () => {},
    onFilterArchived: () => {},
  };

  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ["/"] },
      createElement(GlobalOverviewStripView, { ...defaultProps, ...props }),
    ),
  );
}

function renderProjectDashboard(
  props: Partial<Parameters<typeof ProjectDashboardView>[0]> = {},
): string {
  const project = props.project ?? makeProject();
  const defaultProps: Parameters<typeof ProjectDashboardView>[0] = {
    project,
    summary: makeProjectSummary({ project }),
    isPending: false,
    isError: false,
    error: null,
    onRetry: () => {},
    onOpenAddMedia: () => {},
    onOpenEnqueueJob: () => {},
  };

  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/projects/${encodeURIComponent(project.id)}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: "/projects/:projectId/*",
          element: createElement(ProjectDashboardView, { ...defaultProps, ...props }),
        }),
      ),
    ),
  );
}

describe("Dashboard direct backend integration (R3)", () => {
  test("dashboardService.getGlobalSummary calls http://127.0.0.1:8000/api/dashboard/summary directly", async () => {
    const requested: Array<{ url: string; method: string }> = [];
    const mockSummary = makeGlobalSummary();

    apiClient.defaults.adapter = "fetch";
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const requestUrl =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      const method = input instanceof Request ? input.method : (init?.method ?? "GET");
      requested.push({ url: requestUrl, method });
      return new Response(JSON.stringify(mockSummary), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const result = await dashboardService.getGlobalSummary();
    expect(DEFAULT_API_BASE_URL).toBe("http://127.0.0.1:8000/api");
    expect(requested).toEqual([
      { url: "http://127.0.0.1:8000/api/dashboard/summary", method: "GET" },
    ]);
    expect(result).toEqual(mockSummary);
  });

  test("dashboardService.getProjectSummary calls direct project dashboard endpoint with URL encoding", async () => {
    const requestedUrls: string[] = [];
    const mockProjectSummary = makeProjectSummary();

    apiClient.defaults.adapter = "fetch";
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const requestUrl =
        typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      requestedUrls.push(requestUrl);
      return new Response(JSON.stringify(mockProjectSummary), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;

    const result = await dashboardService.getProjectSummary("proj-1");
    expect(result).toEqual(mockProjectSummary);

    await dashboardService.getProjectSummary("proj / special");
    expect(requestedUrls).toEqual([
      "http://127.0.0.1:8000/api/projects/proj-1/dashboard",
      "http://127.0.0.1:8000/api/projects/proj%20%2F%20special/dashboard",
    ]);
  });

  test("dashboardService propagates ApiError when backend returns non-2xx JSON error envelope", async () => {
    apiClient.defaults.adapter = "fetch";
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          code: "PROJECT_NOT_FOUND",
          message: "Không tìm thấy project yêu cầu.",
          request_id: "req-dash-404",
          errors: [],
        }),
        {
          status: 404,
          statusText: "Not Found",
          headers: {
            "Content-Type": "application/json",
            "X-Request-Id": "req-dash-404",
          },
        },
      )) as typeof fetch;

    try {
      await dashboardService.getProjectSummary("9999");
      expect.unreachable("Expected ApiError to be thrown for 404 response");
    } catch (error) {
      expect(isApiError(error)).toBe(true);
      if (isApiError(error)) {
        expect(error.status).toBe(404);
        expect(error.code).toBe("PROJECT_NOT_FOUND");
        expect(error.message).toBe("Không tìm thấy project yêu cầu.");
        expect(error.requestId).toBe("req-dash-404");
      }
    }
  });

  test("DASHBOARD_QUERY_KEYS and query options align deterministically", () => {
    expect(DASHBOARD_QUERY_KEYS.all).toEqual(["dashboard"]);
    expect(DASHBOARD_QUERY_KEYS.global()).toEqual(["dashboard", "global"]);
    expect(DASHBOARD_QUERY_KEYS.project("proj-1")).toEqual(["dashboard", "project", "proj-1"]);

    const globalOpts = globalDashboardQueryOptions();
    expect(globalOpts.queryKey).toEqual(["dashboard", "global"]);

    const projectOpts = projectDashboardQueryOptions("proj-1");
    expect(projectOpts.queryKey).toEqual(["dashboard", "project", "proj-1"]);
    expect(projectOpts.enabled).toBe(true);

    const emptyProjectOpts = projectDashboardQueryOptions("");
    expect(emptyProjectOpts.enabled).toBe(false);
  });

  test("vite.config.ts does not configure a Vite dev proxy (R3 direct backend connection)", () => {
    const viteConfig = readFileSync(resolve(FRONTEND_ROOT, "vite.config.ts"), "utf-8");
    expect(viteConfig).not.toMatch(/\bproxy\s*:/);
    expect(viteConfig).not.toContain("/api");
  });
});

describe("GlobalOverviewStripView SSR rendering (R1)", () => {
  test("loaded state renders cross-project counts, job statuses, system health, and recent jobs links", () => {
    const summary = makeGlobalSummary();
    const html = renderGlobalOverview({ summary });

    expect(html).toContain('aria-label="Tổng quan toàn studio"');
    expect(html).toContain("Tổng quan toàn studio");
    expect(html).toContain("6/7 profile đang bật");

    // Projects counts
    expect(html).toContain("Dự án");
    expect(html).toContain(">5<");
    expect(html).toContain("4 hoạt động");
    expect(html).toContain("1 lưu trữ");

    // Media & Speakers counts + formatted duration
    expect(html).toContain("Video nguồn");
    expect(html).toContain(">18<");
    expect(html).toContain(formatDurationMs(5_420_000));
    expect(html).toContain(">24<");
    expect(html).toContain("người nói");

    // Job counts & statuses
    expect(html).toContain("Hàng đợi xử lý");
    expect(html).toContain(">3<");
    expect(html).toContain("2 chờ · 1 chạy");
    expect(html).toContain("8 xong");
    expect(html).toContain("1 duyệt");
    expect(html).toContain("1 lỗi");

    // System health & direct backend URL
    expect(html).toContain("Sức khoẻ hệ thống");
    expect(html).toContain("PostgreSQL Sẵn sàng");
    expect(html).toContain("Scheduler: đang chạy");
    expect(html).toContain("http://127.0.0.1:8000/api");
    expect(html).toContain('href="/settings"');
    expect(html).toContain("Cài đặt");

    // Recent jobs compact rail & links
    expect(html).toContain("Job xử lý gần đây");
    expect(html).toContain("14 tổng · 2 gần nhất");
    expect(html).toContain("#42");
    expect(html).toContain("Tập 01 · Chuyến tàu đêm");
    expect(html).toContain("Phim tài liệu Trùng Khánh");
    expect(html).toContain('href="/projects/3/jobs"');
    expect(html).toContain("Đang chạy");
    expect(html).toContain("Đã xoá media");
    expect(html).toContain('href="/projects/5/jobs"');
    expect(html).toContain("Cần duyệt");
  });

  test("empty state renders zero-state telemetry and onboarding CTAs", () => {
    const emptySummary = makeGlobalSummary({
      projects: { active: 0, archived: 0, total: 0 },
      media: { total: 0, total_duration_ms: 0 },
      profiles: { active: 0, total: 0 },
      speakers: { total: 0 },
      jobs: {
        total: 0,
        queued: 0,
        running: 0,
        active: 0,
        completed: 0,
        needs_review: 0,
        failed: 0,
        cancelled: 0,
      },
      recent_jobs: [],
    });

    const html = renderGlobalOverview({ summary: emptySummary });

    expect(html).toContain("00:00");
    expect(html).toContain("0 hoạt động");
    expect(html).toContain("0 lưu trữ");
    expect(html).toContain("Chưa có project nào trong studio.");
    expect(html).toContain("Tạo project");
    expect(html).toContain("Cấu hình thư mục");
    expect(html).toContain('href="/settings"');
    expect(html).toContain("Chưa có job xử lý nào gần đây trên toàn studio.");
  });

  test("loading state renders aria-busy skeletons", () => {
    const html = renderGlobalOverview({
      summary: null,
      isPending: true,
    });

    expect(html).toContain('aria-label="Tổng quan toàn studio"');
    expect(html).toContain('aria-busy="true"');
  });

  test("error state renders recoverable alert, retry button, and offline/degraded health states", () => {
    const errorHtml = renderGlobalOverview({
      summary: null,
      isError: true,
      error: new ApiError("Máy chủ đang bảo trì.", {
        status: 503,
        code: "SERVICE_UNAVAILABLE",
      }),
      isBackendUp: false,
      isDbConnected: false,
      health: null,
    });

    expect(errorHtml).toContain('role="alert"');
    expect(errorHtml).toContain("Không tải được thống kê toàn studio");
    expect(errorHtml).toContain("Máy chủ đang bảo trì.");
    expect(errorHtml).toContain("Thử lại");
    expect(errorHtml).toContain("API Ngoại tuyến");
    expect(errorHtml).toContain("Scheduler: chưa kết nối");
    expect(errorHtml).toContain('href="/settings"');

    const dbDisconnectedHtml = renderGlobalOverview({
      summary: null,
      isError: true,
      error: new Error("Unknown error"),
      isBackendUp: true,
      isDbConnected: false,
      health: makeHealthResponse({ database: "disconnected", scheduler: "stopped" }),
    });

    expect(dbDisconnectedHtml).toContain("DB Mất kết nối");
    expect(dbDisconnectedHtml).toContain("Scheduler: tạm dừng");
  });
});

describe("ProjectDashboardView SSR rendering (R2)", () => {
  test("loaded state renders project counts, default profile, 6 job statuses, recent activity, media, and quick actions", () => {
    const html = renderProjectDashboard();

    // Quick actions
    expect(html).toContain('aria-label="Thao tác nhanh"');
    expect(html).toContain("Thêm video");
    expect(html).toContain("Tạo job mới");
    expect(html).toContain("Quản lý Media");
    expect(html).toContain("Cấu hình Profiles");
    expect(html).toContain("Hàng đợi Jobs");
    expect(html).toContain("Gán giọng người nói");
    expect(html).toContain('href="/projects/3/media"');
    expect(html).toContain('href="/projects/3/profiles"');
    expect(html).toContain('href="/projects/3/jobs"');
    expect(html).toContain('href="/projects/3/media/19/speakers"');

    // Media & Speakers breakdown
    expect(html).toContain("Media &amp; Người nói");
    expect(html).toContain(">6<");
    expect(html).toContain(formatDurationMs(1_840_000));
    expect(html).toContain(">9<");
    expect(html).toContain("7/9");
    expect(html).toContain("đã gán giọng");

    // Profiles & default profile highlight
    expect(html).toContain("Profiles xử lý");
    expect(html).toContain(">2<");
    expect(html).toContain("1 lưu trữ");
    expect(html).toContain("Mặc định · Sub + Dub");
    expect(html).toContain("Phụ đề + Lồng tiếng");
    expect(html).toContain("Giọng: vi-VN-NamMinhNeural");

    // All 6 job status pills
    expect(html).toContain("Phân bổ trạng thái Jobs");
    expect(html).toContain("2 đang mở");
    expect(html).toContain("Đang chờ");
    expect(html).toContain("Đang chạy");
    expect(html).toContain("Hoàn tất");
    expect(html).toContain("Cần duyệt");
    expect(html).toContain("Lỗi");
    expect(html).toContain("Đã huỷ");

    // Recent activity contextual links per kind
    expect(html).toContain("Hoạt động gần đây");
    expect(html).toContain("4 sự kiện");
    expect(html).toMatch(
      /<a[^>]*href="\/projects\/3\/jobs"[^>]*>(?:(?!<\/a>)[\s\S])*Job #42 · Tập 01 · Chuyến tàu đêm(?:(?!<\/a>)[\s\S])*<\/a>/,
    );
    expect(html).toMatch(
      /<a[^>]*href="\/projects\/3\/media\/21\/speakers"[^>]*>(?:(?!<\/a>)[\s\S])*Thêm video Tập 02 · Sương mù(?:(?!<\/a>)[\s\S])*<\/a>/,
    );
    expect(html).toMatch(
      /<a[^>]*href="\/projects\/3\/media\/22\/speakers"[^>]*>(?:(?!<\/a>)[\s\S])*Gán giọng Người dẫn chuyện(?:(?!<\/a>)[\s\S])*<\/a>/,
    );
    expect(html).toMatch(
      /<a[^>]*href="\/projects\/3\/profiles"[^>]*>(?:(?!<\/a>)[\s\S])*Cập nhật profile Mặc định · Sub \+ Dub(?:(?!<\/a>)[\s\S])*<\/a>/,
    );

    // Recent media rail
    expect(html).toContain("Video gần đây");
    expect(html).toContain("Xem tất cả media");
    expect(html).toContain(formatDurationMs(625_000));
    expect(html).toContain("#42 · Đang chạy");
    expect(html).toContain(">3<");
  });

  test("archived project state shows read-only notice and disables mutating actions", () => {
    const archivedProject = makeProject({ archived_at: "2026-12-06T01:00:00Z" });
    const html = renderProjectDashboard({
      project: archivedProject,
      summary: makeProjectSummary({ project: archivedProject }),
    });

    expect(html).toContain("Project đang ở chế độ lưu trữ (chỉ đọc).");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>.*Thêm video<\/button>/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>.*Tạo job mới<\/button>/);
  });

  test("empty state renders Vietnamese onboarding guidance and disables job/speaker actions", () => {
    const emptyProject = makeProject({
      media_count: 0,
      active_jobs_count: 0,
      profiles_count: 0,
      completed_jobs_count: 0,
    });
    const emptySummary = makeProjectSummary({
      project: emptyProject,
      counts: {
        media_count: 0,
        total_duration_ms: 0,
        speakers_count: 0,
        speakers_with_voice_count: 0,
        profiles_active_count: 0,
        profiles_archived_count: 0,
        jobs_total: 0,
        jobs_queued: 0,
        jobs_running: 0,
        jobs_active: 0,
        jobs_completed: 0,
        jobs_needs_review: 0,
        jobs_failed: 0,
        jobs_cancelled: 0,
      },
      default_profile: null,
      recent_media: [],
      recent_jobs: [],
      recent_activity: [],
    });

    const html = renderProjectDashboard({
      project: emptyProject,
      summary: emptySummary,
    });

    expect(html).toContain("Project đã sẵn sàng để bắt đầu");
    expect(html).toContain("Thêm video đầu tiên");
    expect(html).toContain("Thiết lập Profile");
    expect(html).toContain("Chưa đặt profile mặc định cho project này.");
    expect(html).toContain("Chưa có hoạt động nào được ghi nhận trong project này.");
    expect(html).toContain("Chưa có video nào trong project.");
    expect(html).toContain("Thêm ít nhất 1 video để tạo job và gán giọng người nói.");
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>.*Tạo job mới<\/button>/);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>.*Gán giọng người nói<\/button>/);
  });

  test("loading state renders aria-busy skeletons", () => {
    const html = renderProjectDashboard({
      summary: null,
      isPending: true,
    });

    expect(html).toContain('aria-label="Tổng quan project"');
    expect(html).toContain('aria-busy="true"');
  });

  test("error state renders recoverable alert and retry button", () => {
    const html = renderProjectDashboard({
      summary: null,
      isError: true,
      error: new ApiError("Project không tồn tại hoặc đã bị xoá.", {
        status: 404,
        code: "PROJECT_NOT_FOUND",
      }),
    });

    expect(html).toContain('role="alert"');
    expect(html).toContain("Không tải được tổng quan project");
    expect(html).toContain("Project không tồn tại hoặc đã bị xoá.");
    expect(html).toContain("Thử lại");
  });
});

describe("Studio Design Tokens & Component Styling Compliance (R4)", () => {
  test("semantic.css and primitives.css define Dark and Light Studio CSS tokens", () => {
    const semanticCss = readFileSync(
      resolve(FRONTEND_ROOT, "src/styles/tokens/semantic.css"),
      "utf-8",
    );
    const primitivesCss = readFileSync(
      resolve(FRONTEND_ROOT, "src/styles/tokens/primitives.css"),
      "utf-8",
    );

    // Dark-first and Light Studio theme selectors
    expect(semanticCss).toContain(":root,");
    expect(semanticCss).toContain(".dark {");
    expect(semanticCss).toContain(":root:not(.dark) {");
    expect(semanticCss).toContain("color-scheme: dark;");
    expect(semanticCss).toContain("color-scheme: light;");

    // Semantic telemetry & status tokens used by both dashboards
    for (const token of [
      "--studio-cyan-signal",
      "--studio-cyan-bg",
      "--studio-cyan-border",
      "--studio-cyan-ink",
      "--studio-ok-bg",
      "--studio-ok-border",
      "--studio-ok-ink",
      "--studio-ok-dot",
      "--studio-warn-bg",
      "--studio-warn-border",
      "--studio-warn-ink",
      "--studio-danger-bg",
      "--studio-danger-border",
      "--studio-danger-ink",
      "--studio-accent-text",
      "--studio-accent-border",
      "--studio-surface-inset",
      "--studio-surface-hover",
    ]) {
      expect(semanticCss).toContain(token);
    }

    // Primitive color scales backing semantic tokens
    expect(primitivesCss).toContain("--p-emerald-400");
    expect(primitivesCss).toContain("--p-amber-400");
    expect(primitivesCss).toContain("--p-rose-600");
    expect(primitivesCss).toContain("--p-cyan-400");
  });

  test("GlobalOverviewStrip.tsx and ProjectDashboardTab.tsx do not hardcode raw hex colors", () => {
    const globalOverviewSource = readFileSync(
      resolve(FRONTEND_ROOT, "src/features/projects/components/GlobalOverviewStrip.tsx"),
      "utf-8",
    );
    const projectDashboardSource = readFileSync(
      resolve(FRONTEND_ROOT, "src/features/projects/components/ProjectDashboardTab.tsx"),
      "utf-8",
    );

    const rawHexColorPattern = /#[0-9a-fA-F]{3,8}\b/;
    expect(rawHexColorPattern.test(globalOverviewSource)).toBe(false);
    expect(rawHexColorPattern.test(projectDashboardSource)).toBe(false);
  });
});
