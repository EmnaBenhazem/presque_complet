import axios from "axios";

const API_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

const api = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Intercepteur pour ajouter le token JWT
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Ne pas forcer application/json pour les exports (blob)
    if (config.responseType === 'blob') {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Intercepteur pour gérer les erreurs
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const code = error.response?.data?.code;

    // Compte suspendu ou inactif : déconnexion immédiate, même session active
    if (status === 403 && (code === "ACCOUNT_SUSPENDED" || code === "ACCOUNT_INACTIVE")) {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      localStorage.setItem("authMessage", error.response.data.message);
      window.location.href = "/login";
      return Promise.reject(error);
    }

    if (status === 401) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

export default api;
