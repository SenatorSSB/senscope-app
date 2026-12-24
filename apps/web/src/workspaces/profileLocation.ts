export type ProfilePage =
  | "overview"
  | "design"
  | "controller"
  | "review"
  | "files"
  | "settings";
export type IdeLocation =
  | { area: "library" | "glyph" | "files" | "new" }
  | { area: "profile"; id: string; page: ProfilePage }
  | { area: "study"; id: string };

const pages: readonly ProfilePage[] = [
  "overview",
  "design",
  "controller",
  "review",
  "files",
  "settings",
];
export function routeUrl(route: IdeLocation): string {
  if (route.area === "profile")
    return "#/profiles/" + encodeURIComponent(route.id) + "/" + route.page;
  if (route.area === "study")
    return "#/studies/" + encodeURIComponent(route.id);
  return "#/" + (route.area === "library" ? "profiles" : route.area);
}

export function readLocation(hash: string): IdeLocation {
  const [, area, key, page] = hash.split("/");
  try {
    if (area === "profiles" && key && pages.includes(page as ProfilePage))
      return {
        area: "profile",
        id: decodeURIComponent(key),
        page: page as ProfilePage,
      };
    if (area === "studies" && key)
      return { area: "study", id: decodeURIComponent(key) };
    if (area === "glyph" || area === "files" || area === "new") return { area };
  } catch {
    /* An invalid address opens the library. */
  }
  return { area: "library" };
}

export const workspaceNames: Record<ProfilePage, string> = {
  overview: "Overview",
  design: "Design",
  controller: "Controller",
  review: "Review",
  files: "File / Share",
  settings: "Profile settings",
};

export interface ProfileResume {
  page: ProfilePage;
  task: string;
}
const preferenceKey = "senscope.ide.resume.v1";
export function readResume(id: string): ProfileResume | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(preferenceKey) ?? "{}")[id];
    return saved && pages.includes(saved.page) && typeof saved.task === "string"
      ? saved
      : undefined;
  } catch {
    return undefined;
  }
}
export function rememberTask(id: string, page: ProfilePage, task: string) {
  try {
    localStorage.setItem("senscope.ide.last.v1", id);
    if (page === "overview") return;
    const records = JSON.parse(localStorage.getItem(preferenceKey) ?? "{}");
    localStorage.setItem(
      preferenceKey,
      JSON.stringify({ ...records, [id]: { page, task } }),
    );
  } catch {
    /* Browser preferences are optional. */
  }
}
export function recentProfile(): string | undefined {
  try {
    return localStorage.getItem("senscope.ide.last.v1") ?? undefined;
  } catch {
    return undefined;
  }
}
