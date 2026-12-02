import { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { logout, restoreSession } from "../api/authApi.js";
import { useAuthStore } from "../stores/useAuthStore.js";

const navigation = [
  { to: "/dashboard", icon: "home", label: "내 작업실", member: true },
  { to: "/episodes", icon: "layers", label: "회차 관리", member: true },
  { to: "/manuscript/preview", icon: "monitor", label: "원고 미리보기" },
  { to: "/dialogue", icon: "message", label: "대사 점검" },
  { to: "/sound-effects", icon: "audio", label: "효과음 사전" },
];

/* AI작성: Lucide 아이콘과 시안에 맞춰 조정한 경로를 공통 선 스타일로 표시한다.
 * Lucide Icons, Copyright (c) 2026 Lucide Icons and Contributors.
 * ISC License: Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.
 * THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.
 */
function MenuIcon({ name }) {
  const shapes = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9" /><path d="M9 20v-6h6v6" /></>,
    layers: <><path d="m12 2 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5" /><path d="m3 17 9 5 9-5" /></>,
    monitor: <><path d="M15.033 9.44a.647.647 0 0 1 0 1.12l-4.065 2.352a.645.645 0 0 1-.968-.56V7.648a.645.645 0 0 1 .967-.56z" /><path d="M12 17v4M8 21h8" /><rect x="2" y="3" width="20" height="14" rx="2" /></>,
    message: <><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5A8.5 8.5 0 1 1 21 11.5Z" /><path d="M8 11.5h.01M12 11.5h.01M16 11.5h.01" /></>,
    audio: <><path d="M2 10v3M6 6v11M10 3v18M14 8v7M18 5v13M22 10v3" /></>,
  };
  return <svg aria-hidden="true" className="work-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{shapes[name]}</svg>;
}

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

  return <><style>{`
    /* AI작성: 시안에 맞춰 상단바의 높이, 글자, 구분선과 아이콘을 통일한다. */
    .side{min-height:62px;gap:0;padding:5px 16px;background:#fff}
    .side .work-brand{flex:none;padding-right:22px;border-right:1px solid #bdccc5;font-size:22px;font-weight:800;font-style:italic;letter-spacing:-1.5px}
    .side .work-brand .mark{width:28px;height:28px;margin-right:8px;border-width:2px;border-radius:7px;font-size:16px}
    .side .work-brand small{font-size:9px;font-weight:800;font-style:normal;letter-spacing:2px;margin-left:4px}
    .side nav{gap:0;flex:1;justify-content:space-evenly;overflow-x:auto}
    .side nav a{position:relative;display:inline-flex;align-items:center;gap:7px;margin:0 9px;padding:8px 13px;color:#171b19;font-size:14px;font-weight:700;line-height:1;border-radius:9px}
    .side nav a:not(:last-child)::after{content:"";position:absolute;right:-10px;height:18px;width:1px;background:#bdccc5}
    .side nav a.active{background:#c1f9d3;color:#102118}
    .side .work-nav-icon{flex:none;width:19px;height:19px}
    .side .work-account{padding-left:14px;border-left:1px solid #bdccc5;font-size:13px}
    @media(max-width:800px){.side{gap:8px;padding:8px 14px}.side nav{justify-content:flex-start}.side nav a{margin:0 5px;padding:8px 10px}.side nav a:not(:last-child)::after{right:-5px}.side .work-brand{border:0;padding:0}.side .work-account{border:0}}
  `}</style><header className="side">
    <Link className="brand work-brand" to={accessToken ? "/dashboard" : "/"} aria-label="컷사이 홈"><span className="mark">✦</span><span>컷사이 <small>CUTSAI</small></span></Link>
    <nav aria-label="주 메뉴">{navigation.filter(item => accessToken || !item.member).map(({ to, icon, label }) => <NavLink key={to} to={to} className={({ isActive }) => isActive || (to === "/manuscript/preview" && pathname.startsWith("/manuscript")) || (to === "/sound-effects" && pathname.startsWith("/dictionary")) ? "active" : undefined}><MenuIcon name={icon} />{label}</NavLink>)}</nav>
    {accessToken ? <div className="work-account"><Link to="/settings" aria-label="계정 설정">◉ <span>{nickname || "계정"}</span></Link><button type="button" onClick={signOut}>로그아웃</button></div> : <div className="work-account"><Link to="/login">로그인</Link><Link to="/signup">회원가입</Link></div>}
  </header><Outlet /></>;
}
