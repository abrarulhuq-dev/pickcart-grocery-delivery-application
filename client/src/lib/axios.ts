import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.PUBLIC_API_URL,
  withCredentials: true,
});

export const apiWithoutToken = axios.create({
  baseURL: import.meta.env.PUBLIC_API_URL,
  withCredentials: true,
});

api.interceptors.request.use(
  (config) => {
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("admin_token");

      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    }

    return config;
  },
  (error) => Promise.reject(error),
);


