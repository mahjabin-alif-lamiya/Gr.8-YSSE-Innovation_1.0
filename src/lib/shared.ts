export const SHARED_KEY = "sentinel-shared";

/** The message sent through the phone's Share menu, once. */
export function takeShared(): string {
  try {
    const text = sessionStorage.getItem(SHARED_KEY) ?? "";
    sessionStorage.removeItem(SHARED_KEY);
    return text;
  } catch {
    return "";
  }
}
