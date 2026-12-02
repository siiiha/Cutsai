import { useEffect, useRef, useState } from "react";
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
    user: <><circle cx="12" cy="8" r="4" /><path d="M5 21a7 7 0 0 1 14 0" /></>,
    settings: <><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.86 3.22-.09-.03a1.7 1.7 0 0 0-1.8.63l-.05.08h-3.72l-.05-.08a1.7 1.7 0 0 0-1.8-.63l-.09.03-1.86-3.22.06-.06A1.7 1.7 0 0 0 8.6 15l-.09-.02v-3.72l.09-.02a1.7 1.7 0 0 0 .34-1.88l-.06-.06 1.86-3.22.09.03a1.7 1.7 0 0 0 1.8-.63l.05-.08h3.72l.05.08a1.7 1.7 0 0 0 1.8.63l.09-.03 1.86 3.22-.06.06a1.7 1.7 0 0 0-.34 1.88l.09.02v3.72L19.4 15Z" transform="translate(-2 -1)" /></>,
    logout: <><path d="M10 17v3H4V4h6v3M14 8l4 4-4 4M8 12h10" /></>,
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
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef(null);
  const accountButtonRef = useRef(null);
  // AI작성: 비회원 도구에서 새로고침해도 기존 로그인 세션을 복원한다.
  useEffect(() => { if (!initialized) restoreSession(); }, [initialized]);

  // AI작성: 메뉴 바깥을 누르거나 Escape를 누르면 계정 메뉴를 닫는다.
  useEffect(() => {
    if (!accountOpen) return;
    function closeOnOutside(event) {
      if (!accountRef.current?.contains(event.target)) setAccountOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") { setAccountOpen(false); accountButtonRef.current?.focus(); }
    }
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => { document.removeEventListener("pointerdown", closeOnOutside); document.removeEventListener("keydown", closeOnEscape); };
  }, [accountOpen]);

  // AI작성: 서버 로그아웃 실패 시에도 로컬 인증 상태를 정리한다.
  async function signOut() {
    try { await logout(); } catch { /* AI작성: 로컬 인증 정보는 logout에서 정리한다. */ }
    navigate("/", { replace: true });
  }

  return <><style>{`
    /* AI작성: 시안에 맞춰 상단바의 높이, 글자, 구분선과 아이콘을 통일한다. */
    .side{min-height:62px;align-items:center;gap:0;padding:5px max(32px,calc((100% - 1120px)/2));background:#fff}
    .side .work-brand{flex:none;align-items:center;padding-right:18px;border-right:1px solid #bdccc5;font-size:29px;font-weight:800;font-style:italic;letter-spacing:-0.5px}
    .side .work-brand .brand-symbol{display:block;flex:none;width:38px;height:38px;margin-right:8px;color:#00dc64}
    .side .work-brand>span:last-child{display:inline-flex;align-items:flex-start;line-height:1}
    .side .work-brand small{font-size:9px;font-weight:800;font-style:normal;letter-spacing:2px;margin:1px 0 0 6px}
    .side nav{align-self:center;align-items:center;gap:0;flex:1;min-width:0;overflow-x:auto}
    .side .work-nav-item{flex:1 0 145px;display:flex;justify-content:center;align-items:center;position:relative;padding:0 8px}
    .side .work-nav-item:not(:last-child)::after{content:"";position:absolute;right:0;height:18px;width:1px;background:#bdccc5}
    .side nav a{display:inline-flex;align-items:center;gap:7px;margin:0;padding:8px 10px;color:#171b19;font-size:14px;font-weight:700;line-height:1;border-radius:9px}
    .side nav a.active{background:#c1f9d3;color:#102118}
    .side .work-nav-icon{flex:none;width:19px;height:19px}
    .side .work-account{align-self:center;padding-left:18px;border-left:1px solid #bdccc5;font-size:15px}
    .side .work-account a{display:inline-flex;align-items:center;gap:5px}
    .side .work-account button{font-size:14px}
    /* AI작성: 프로필 버튼과 계정 메뉴를 헤더 위에 겹치지 않게 표시한다. */
    .side .work-account{position:relative;flex:none}
    .side .account-trigger{display:flex;align-items:center;gap:7px;height:auto;padding:0;border:0;background:transparent;cursor:pointer}
    .side .account-avatar{display:grid!important;place-items:center;width:36px;height:36px;border:1px solid #af9bcc;border-radius:50%;background:#eee8fa;color:#6c538e}
    .side .account-chevron{width:15px;height:15px;color:#202723;transition:transform .15s}
    .side .account-trigger[aria-expanded="true"] .account-chevron{transform:rotate(180deg)}
    .side .account-menu{position:absolute;right:0;top:calc(100% + 10px);z-index:20;min-width:170px;padding:8px;border:1px solid #d9e6df;border-radius:10px;background:#fff;box-shadow:0 8px 24px #14271b24;opacity:0;visibility:hidden;transform:translateY(-6px);transition:opacity .18s ease,transform .18s ease,visibility 0s linear .18s}
    .side .account-menu[data-open="true"]{opacity:1;visibility:visible;transform:translateY(0);transition-delay:0s}
    @media(prefers-reduced-motion:reduce){.side .account-menu{transition:none}}
    .side .account-menu::before{content:"";position:absolute;left:0;right:0;top:-11px;height:11px}
    .side .account-profile{display:flex;align-items:center;gap:10px;padding:9px 8px 13px;margin-bottom:5px;border-bottom:1px solid #edf2ef}
    .side .account-profile-text{display:grid!important;gap:3px;min-width:0}
    .side .account-profile-text strong{color:#26362d;font-size:14px;overflow-wrap:anywhere}
    .side .account-profile-text small{color:#89988e;font-size:11px;line-height:1.2}
    .side .account-menu a,.side .account-menu button{display:flex;align-items:center;gap:9px;width:100%;height:auto;padding:10px;border:0;border-radius:6px;background:transparent;color:#34463a;text-align:left;text-decoration:none;font-size:13px;font-weight:600;cursor:pointer}
    .side .account-menu .work-nav-icon{width:16px;height:16px;color:#73867a}
    .side .account-menu a:hover,.side .account-menu button:hover{background:#e8f9ef}
    @media(max-width:800px){.side{gap:8px;padding:8px 14px}.side nav{justify-content:flex-start}.side .work-nav-item{flex:0 0 auto;padding:0 5px}.side nav a{padding:8px 10px}.side .work-brand{border:0;padding:0}.side .work-account{border:0}}
  `}</style><header className="side">
    <Link className="brand work-brand" to={accessToken ? "/dashboard" : "/"} aria-label="컷사이 홈"><svg className="brand-symbol" aria-hidden="true" viewBox="0 0 32 32" fill="none"><path d="M9 3h17a3 3 0 0 1 3 3l-2 15a4 4 0 0 1-4 3H12l-6 5 1-6a3 3 0 0 1-3-3L6 7a4 4 0 0 1 3-4Z" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"/><path d="m17 8 1.2 3.8L22 13l-3.8 1.2L17 18l-1.2-3.8L12 13l3.8-1.2L17 8Z" fill="currentColor"/></svg><span>컷사이 <small>CUTSAI</small></span></Link>
    <nav aria-label="주 메뉴">{navigation.filter(item => accessToken || !item.member).map(({ to, icon, label }) => <div className="work-nav-item" key={to}><NavLink to={to} className={({ isActive }) => isActive || (to === "/manuscript/preview" && pathname.startsWith("/manuscript")) || (to === "/sound-effects" && pathname.startsWith("/dictionary")) ? "active" : undefined}><MenuIcon name={icon} />{label}</NavLink></div>)}</nav>
    {/* AI작성: 마우스를 프로필이나 메뉴 위에 두는 동안 계정 메뉴를 표시한다. */}
    {accessToken ? <div className="work-account" ref={accountRef} onMouseEnter={() => setAccountOpen(true)} onMouseLeave={() => setAccountOpen(false)}><button ref={accountButtonRef} className="account-trigger" type="button" aria-label="계정 메뉴" aria-expanded={accountOpen} aria-controls="account-menu" onClick={() => setAccountOpen(open => !open)}><span className="account-avatar"><MenuIcon name="user" /></span><svg className="account-chevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg></button><div className="account-menu" id="account-menu" data-open={accountOpen} inert={!accountOpen}><div className="account-profile"><span className="account-profile-text"><strong>{nickname || "계정"}</strong><small>내 작업실</small></span></div><Link to="/settings" onClick={() => setAccountOpen(false)}><MenuIcon name="settings" />계정 설정</Link><button type="button" onClick={signOut}><MenuIcon name="logout" />로그아웃</button></div></div> : <div className="work-account"><Link to="/login">로그인</Link><Link to="/signup">회원가입</Link></div>}
  </header><Outlet /></>;
}
