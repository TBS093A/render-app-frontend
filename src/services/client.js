// One HTTP client for the xgpu backend. The API is always reached through the relative /api
// prefix: nginx (container) and gatsby develop (developMiddleware) proxy it to the backend.
import axios from 'axios';
import { session } from './session';

export const API_PREFIX = '/api';
export const DEFAULT_PAGE_LIMIT = 10;
export const MAX_PAGE_LIMIT = 100;

const client = axios.create({ baseURL: API_PREFIX });

let unauthorizedHandler = () => {};

/** Called once when an authenticated request comes back 401 (expired or revoked token). */
export function setUnauthorizedHandler(handler) {
    unauthorizedHandler = handler;
}

client.interceptors.request.use((config) => {
    const token = session.getToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
});

client.interceptors.response.use(
    (response) => response,
    (error) => {
        const sentToken = Boolean(error.config?.headers?.Authorization);
        if (error.response?.status === 401 && sentToken) {
            session.clear();
            unauthorizedHandler();
        }
        return Promise.reject(error);
    },
);

export const data = (response) => response.data;

/** Human readable message from an axios error (FastAPI `detail` is a string or a list). */
export function apiErrorMessage(error) {
    const detail = error?.response?.data?.detail;
    if (typeof detail === 'string') return detail;
    if (Array.isArray(detail)) {
        return detail
            .map((item) => {
                const field = (item.loc || []).filter((part) => part !== 'body').join('.');
                return field ? `${field}: ${item.msg}` : item.msg;
            })
            .join('; ');
    }
    if (error?.response) return `Request failed (${error.response.status})`;
    return error?.message || 'Network error';
}

export default client;
