import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError<ApiErrorBody>(error) && error.response?.status === 401) {
      const isAuthCall = (error.config?.url ?? '').startsWith('/auth/');
      if (!isAuthCall && window.location.pathname !== '/login') {
        window.location.assign('/login');
      }
    }
    return Promise.reject(error);
  },
);

interface ApiErrorBody {
  error?: { message?: string; details?: { path: string; message: string }[] };
}

export function getErrorMessage(err: unknown, fallback = 'Something went wrong'): string {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    const apiError = err.response?.data?.error;
    if (apiError?.details?.length) {
      return apiError.details.map((detail) => detail.message).join('. ');
    }
    if (apiError?.message) return apiError.message;
  }
  return fallback;
}
