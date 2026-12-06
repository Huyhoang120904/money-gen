export function normalizeProjectQuery(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .trim()
    .toLowerCase();
}

export function resolveProjectSwitchPath(nextProjectId: string, currentPathname: string): string {
  const encodedId = encodeURIComponent(nextProjectId);
  if (/^\/projects\/[^/]+\/media\/?$/.test(currentPathname)) {
    return `/projects/${encodedId}/media`;
  }
  if (/^\/projects\/[^/]+\/profiles\/?$/.test(currentPathname)) {
    return `/projects/${encodedId}/profiles`;
  }
  if (/^\/projects\/[^/]+\/jobs\/?$/.test(currentPathname)) {
    return `/projects/${encodedId}/jobs`;
  }
  return `/projects/${encodedId}`;
}
