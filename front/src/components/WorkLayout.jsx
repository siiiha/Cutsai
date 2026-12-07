import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { AudioLines, ChevronDown, House, Layers, LogOut, MessageCircleMore, MonitorPlay, Settings, UserRound } from "lucide-react";
import { logout } from "../api/authApi.js";
import { getStudioImage, getStudioProfile } from "../api/studioProfileApi.js";
import { useAuthStore } from "../stores/useAuthStore.js";
import Brand from "./Brand.jsx";

const navigation = [
  { to: "/dashboard", icon: "home", label: "내 작업실", member: true },
  { to: "/episodes", icon: "layers", label: "회차 관리", member: true },
  // AI작성: 원고 메뉴에서 파일 선택 화면을 먼저 열고 미리보기까지 같은 메뉴로 강조한다.
  { to: "/manuscript/upload", icon: "monitor", label: "원고 미리보기", activePrefix: "/manuscript" },
  { to: "/dialogue", icon: "message", label: "대사 점검" },
  { to: "/sound-effects", icon: "audio", label: "효과음 찾기", activePrefix: "/dictionary" },
];

// AI작성: 메뉴 이름에 해당하는 Lucide 아이콘을 공통으로 선택한다.
const icons = { home: House, layers: Layers, monitor: MonitorPlay, message: MessageCircleMore, audio: AudioLines, user: UserRound, settings: Settings, logout: LogOut };

// AI작성: 메뉴와 계정 영역에서 동일한 크기의 아이콘을 사용한다.
function MenuIcon({ name }) {
  const Icon = icons[name];
  return <Icon aria-hidden="true" className="work-nav-icon" strokeWidth={1.8} />;
}

// AI작성: 로그인 상태에 맞는 공통 메뉴와 계정 진입점을 표시한다.
export default function WorkLayout() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const accessToken = useAuthStore((state) => state.accessToken);
  const member = useAuthStore((state) => state.member);
  const nickname = member?.nickname;
  const [accountOpen, setAccountOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState(null);
  const accountRef = useRef(null);
  const accountButtonRef = useRef(null);
  // AI작성: 로그인과 프로필 저장 후 최신 사진을 조회하고 이전 이미지 URL을 정리한다.
  useEffect(() => {
    const controller = new AbortController();
    let url;
    setAvatarUrl(null);
    if (accessToken) {
      getStudioProfile(controller.signal)
        .then(profile => profile.hasAvatar ? getStudioImage("AVATAR", controller.signal) : null)
        .then(image => {
          if (!image || controller.signal.aborted) return;
          url = URL.createObjectURL(image);
          setAvatarUrl(url);
        })
        .catch(() => { if (!controller.signal.aborted) setAvatarUrl(null); });
    }
    return () => { controller.abort(); if (url) URL.revokeObjectURL(url); };
  }, [accessToken, member]);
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

  return <><header className="side">
    <Brand className="work-brand" to={accessToken ? "/dashboard" : "/"} />
    {/* AI작성: 메뉴별 하위 경로를 설정에서 함께 관리한다. */}
    <nav aria-label="주 메뉴">{navigation.filter(item => accessToken || !item.member).map(({ to, icon, label, activePrefix }) => <div className="work-nav-item" key={to}><NavLink to={to} className={({ isActive }) => isActive || (activePrefix && (pathname === activePrefix || pathname.startsWith(`${activePrefix}/`))) ? "active" : undefined}><MenuIcon name={icon} />{label}</NavLink></div>)}</nav>
    {/* AI작성: 프로필 사진을 원형 영역에 맞춰 자르고 계정 메뉴를 표시한다. */}
    {/* AI작성: 비로그인 메뉴의 로그인과 회원가입 사이 간격을 넓힌다. */}
    {accessToken ? <div className="work-account" ref={accountRef} onMouseEnter={() => setAccountOpen(true)} onMouseLeave={() => setAccountOpen(false)}><button ref={accountButtonRef} className="account-trigger" type="button" aria-label="계정 메뉴" aria-expanded={accountOpen} aria-controls="account-menu" onClick={() => setAccountOpen(open => !open)}><span className="account-avatar" style={{ position: "relative", overflow: "hidden", flexShrink: 0 }}>{avatarUrl ? <img src={avatarUrl} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : <MenuIcon name="user" />}</span><ChevronDown className="account-chevron" aria-hidden="true" /></button><div className="account-menu" id="account-menu" data-open={accountOpen} inert={!accountOpen}><div className="account-profile"><span className="account-profile-text"><strong>{nickname || "계정"}</strong><small>내 작업실</small></span></div><Link to="/settings" onClick={() => setAccountOpen(false)}><MenuIcon name="settings" />계정 설정</Link><button type="button" onClick={signOut}><MenuIcon name="logout" />로그아웃</button></div></div> : <div className="work-account" style={{ gap: "24px" }}><Link to="/login" style={{ padding: "8px 4px", color: "#151a17", whiteSpace: "nowrap" }}><UserRound aria-hidden="true" size={18} strokeWidth={1.8} />로그인</Link><Link to="/signup" style={{ padding: "8px 12px", borderRadius: 8, background: "#00dc64", color: "#151a17", whiteSpace: "nowrap" }}>회원가입</Link></div>}
  </header><Outlet /></>;
}
