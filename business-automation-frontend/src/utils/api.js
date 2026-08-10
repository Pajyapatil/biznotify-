export const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000";

export const buildApiUrl = (path) => {
  if (!path) {
    return API_BASE;
  }

  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }

  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
};
