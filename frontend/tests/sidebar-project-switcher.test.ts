import { describe, expect, test } from "bun:test";

import {
  normalizeProjectQuery,
  resolveProjectSwitchPath,
} from "../src/components/layout/sidebar-project-switcher";

describe("SidebarProjectSwitcher helpers", () => {
  test("normalizeProjectQuery strips Vietnamese diacritics and trims", () => {
    expect(normalizeProjectQuery("  Phim tài liệu Trùng Khánh  ")).toBe(
      "phim tai lieu trung khanh",
    );
    expect(normalizeProjectQuery("Đà Nẵng")).toBe("da nang");
    expect(normalizeProjectQuery("Đọc truyện Đêm Khuya")).toBe("doc truyen dem khuya");
  });

  test("resolveProjectSwitchPath preserves active top-level workspace tab", () => {
    expect(resolveProjectSwitchPath("proj-2", "/projects/proj-1/media")).toBe(
      "/projects/proj-2/media",
    );
    expect(resolveProjectSwitchPath("proj-2", "/projects/proj-1/profiles")).toBe(
      "/projects/proj-2/profiles",
    );
    expect(resolveProjectSwitchPath("proj-2", "/projects/proj-1/jobs")).toBe(
      "/projects/proj-2/jobs",
    );
  });

  test("resolveProjectSwitchPath falls back to project landing dashboard from root, settings, project overview, or nested media routes", () => {
    expect(resolveProjectSwitchPath("proj-2", "/")).toBe("/projects/proj-2");
    expect(resolveProjectSwitchPath("proj-2", "/settings")).toBe("/projects/proj-2");
    expect(resolveProjectSwitchPath("proj-2", "/projects/proj-1")).toBe("/projects/proj-2");
    expect(resolveProjectSwitchPath("proj-2", "/projects/proj-1/media/med-9/speakers")).toBe(
      "/projects/proj-2",
    );
    expect(resolveProjectSwitchPath("proj / special", "/projects/proj-1/profiles")).toBe(
      "/projects/proj%20%2F%20special/profiles",
    );
  });
});
