// AI작성: 운영 API 주소가 없으면 개발 서버 프록시를 사용한다.
const backendOrigin = (import.meta.env.VITE_API_ORIGIN || "").trim().replace(/\/+$/, "");

export function backendUrl(path) {
  return path?.startsWith("/") && !path.startsWith("//") ? `${backendOrigin}${path}` : path;
}
