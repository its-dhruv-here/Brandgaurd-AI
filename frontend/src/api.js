const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");
export const RUNS_IN_BROWSER = import.meta.env.MODE === "pages" && !API_BASE;

async function request(path, fields, signal) {
  const body = fields && new FormData();
  if (body) {
    for (const [name, value] of Object.entries(fields)) {
      if (value !== undefined && value !== null) body.append(name, value);
    }
  }
  let response;
  try {
    response = await fetch(`${API_BASE}/api/${path}`, {
      ...(body ? { method: "POST", body } : { cache: "no-store" }),
      signal,
    });
  } catch {
    throw new Error("Couldn't reach the API. Make sure the backend is running, then try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.error) {
    if (!data && response.status >= 500) {
      throw new Error("The API is unavailable. Make sure the backend is running, then try again.");
    }
    const detail = data?.detail || data?.error;
    const message = Array.isArray(detail) ? detail[0]?.msg : detail;
    throw new Error(typeof message === "string" ? message : `Request failed (${response.status}). Please try again.`);
  }
  return data;
}

export async function getHealth() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    return await request("health", undefined, controller.signal);
  } finally {
    clearTimeout(timeout);
  }
}
function withBrowser(name, apiCall) {
  return RUNS_IN_BROWSER ? (...args) => import("./browser-api").then((browser) => browser[name](...args)) : apiCall;
}

export const generateCaption = withBrowser("generateCaption", (image, tone) => request("caption", { image, tone }));
export const createPost = withBrowser("createPost", (caption) => request("posts", { caption }));
export const listPosts = withBrowser("listPosts", () => request("posts"));
export const addComment = withBrowser("addComment", (postId, text) => request(`posts/${postId}/comments`, { text }));
export const getReviewQueue = withBrowser("getReviewQueue", () => request("review-queue"));
export const approveComment = withBrowser("approveComment", (id) => request(`review-queue/${id}/approve`, {}));
export const rejectComment = withBrowser("rejectComment", (id) => request(`review-queue/${id}/reject`, {}));
export const predictEngagement = withBrowser("predictEngagement", (caption, hashtag_count, has_cta, image_description, image) =>
  request("predict-engagement", { caption, hashtag_count, has_cta, image_description, image }));
