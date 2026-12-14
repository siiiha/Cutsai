import axios from "axios";
import { backendUrl } from "./backendUrl.js";
import { useAuthStore } from "../stores/useAuthStore.js";

// AI작성: 인증 요청과 인터셉터에서 같은 경로 및 쿠키 전송 설정을 사용한다.
export const AUTH_ENDPOINTS = Object.freeze({ login: "/auth/login", refresh: "/auth/refresh", logout: "/auth/logout", accountRecovery: "/auth/account-recoveries" });
export const REFRESH_OPTIONS = { headers: { "X-Refresh-Transport": "cookie" } };
const client = axios.create({ baseURL: backendUrl("/api"), timeout: 10000, withCredentials: true });
let refreshInFlight = null;

// AI작성: 공통 API 응답 봉투에서 data 값을 꺼낸다.
export function tokenData(response) { return response.data?.data; }

// AI작성: 인증 토큰으로 내 정보를 조회한다.
export async function loadMember() { return tokenData(await client.get("/members/me")); }

// AI작성: refresh 쿠키로 access token을 재발급하고 동시에 들어온 요청은 하나의 Promise를 공유한다.
export function refreshAccessToken() {
  if (!refreshInFlight) {
    refreshInFlight = client.post(AUTH_ENDPOINTS.refresh, undefined, REFRESH_OPTIONS).then(async (response) => {
      const tokens = tokenData(response);
      if (!tokens?.accessToken) throw new Error("Refresh response has no access token");
      useAuthStore.getState().setAuth({ accessToken: tokens.accessToken });
      useAuthStore.getState().setAuth({ accessToken: tokens.accessToken, member: await loadMember() });
      return tokens.accessToken;
    }).finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

client.interceptors.request.use((config) => {
  const accessToken = useAuthStore.getState().accessToken;
  if (accessToken && ![AUTH_ENDPOINTS.login, AUTH_ENDPOINTS.refresh, AUTH_ENDPOINTS.accountRecovery].includes(config.url)) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

client.interceptors.response.use(undefined, async (error) => {
  const request = error.config;
  const isTokenRequest = [AUTH_ENDPOINTS.login, AUTH_ENDPOINTS.refresh, AUTH_ENDPOINTS.accountRecovery].includes(request?.url);
  // AI작성: 이미지 응답용 blob 요청에서도 만료 오류를 읽어 JWT를 재발급한다.
  let data = error.response?.data;
  if (error.response?.status === 401 && data instanceof Blob && data.type.includes("json")) {
    try { data = JSON.parse(await data.text()); } catch { /* 기존 오류를 그대로 반환한다. */ }
  }
  const code = data?.error?.code;
  if (code !== "TOKEN_EXPIRED" || !request || request._retried || isTokenRequest) return Promise.reject(error);
  request._retried = true;
  try { request.headers.Authorization = `Bearer ${await refreshAccessToken()}`; return client(request); }
  catch (refreshError) { useAuthStore.getState().clearAuth(); return Promise.reject(refreshError); }
});

export default client;
