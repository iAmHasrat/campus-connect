import axios from "axios";

// Vercel proxies REST requests to Render. Docker uses its Nginx API proxy.
const API_BASE = import.meta.env.MODE === "vercel"
  ? "/api/v1"
  : import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD ? "/api/v1" : "http://127.0.0.1:8000/api/v1");

const api = axios.create({
  baseURL: API_BASE,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("campus_connect_token");

  if (token && !config.headers.has("Authorization")) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

export default api;