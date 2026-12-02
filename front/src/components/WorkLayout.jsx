import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { logout, restoreSession } from "../api/authApi.js";
import { useAuthStore } from "../stores/useAuthStore.js";

const navigation = [
  { to: "/dashboard", icon: "⌂", label: "내 작업실", member: true },
  { to: "/episodes", icon: "◇", label: "회차 관리", member: true },
  { to: "/manuscript/preview", icon: "▣", label: "원고 미리보기" },
  { to: "/dialogue", icon: "◎", label: "대사 점검" },
  { to: "/sound-effects", icon: "♬", label: "효과음 사전" },
];

// AI작성: 로그인 상태에 맞는 공통 메뉴와 계정 진입점을 표시한다.
export default function WorkLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const accessToken = useAuthStore((state) => state.accessToken);
  const initialized = useAuthStore((state) => state.initialized);
  const nickname = useAuthStore((state) => state.member?.nickname);
  // AI작성: 비회원 도구에서 새로고침해도 기존 로그인 세션을 복원한다.
  useEffect(() => { if (!initialized) restoreSession(); }, [initialized]);

  // AI작성: 서버 로그아웃 실패 시에도 로컬 인증 상태를 정리한다.
  async function signOut() {
    try { await logout(); } catch { /* AI작성: 로컬 인증 정보는 logout에서 정리한다. */ }
    navigate("/", { replace: true });
  }

  return <><header className="side">
    <Link className="brand work-brand" to={accessToken ? "/dashboard" : "/"} aria-label="컷사이 홈"><span className="mark">✦</span><span>컷사이 <small>CUTSAI</small></span></Link>
    <nav aria-label="주 메뉴">{navigation.filter(item => accessToken || !item.member).map(({ to, icon, label }) => <NavLink key={to} to={to} className={({ isActive }) => isActive || (to === "/manuscript/preview" && pathname.startsWith("/manuscript")) || (to === "/sound-effects" && pathname.startsWith("/dictionary")) ? "active" : undefined}><i aria-hidden="true">{icon}</i>{label}</NavLink>)}</nav>
    {accessToken ? <div className="work-account"><Link to="/settings" aria-label="계정 설정">◉ <span>{nickname || "계정"}</span></Link><button type="button" onClick={signOut}>로그아웃</button></div> : <div className="work-account"><Link to="/login">로그인</Link><Link to="/signup">회원가입</Link></div>}
  </header><Outlet /></>;
}
