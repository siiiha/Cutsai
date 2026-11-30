import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { logout } from "../api/authApi.js";
import { useAuthStore } from "../stores/useAuthStore.js";

const navigation = [
  { to: "/dashboard", icon: "⌂", label: "대시보드" },
  { to: "/episodes", icon: "▤", label: "회차 관리" },
  { to: "/dialogue", icon: "✦", label: "대사 작업" },
  { to: "/sound-effects", icon: "♫", label: "효과음 소재" },
  { to: "/manuscript/preview", icon: "▣", label: "원고 미리보기" },
  { to: "/settings", icon: "⚙", label: "설정" },
];

// AI작성: 보호 화면의 공통 상단 메뉴와 중첩 라우트 콘텐츠를 표시한다.
export default function WorkLayout() {
  const navigate = useNavigate();
  const accessToken = useAuthStore((state) => state.accessToken);

  // AI작성: 로그아웃 API를 호출한 뒤 랜딩 페이지로 이동한다.
  async function signOut() {
    // AI작성: 서버의 refresh 토큰을 폐기한 뒤 메모리 토큰을 비우고 랜딩으로 이동한다.
    await logout();
    navigate("/", { replace: true });
  }

  return <><header className="side"><div className="brand"><span className="mark">✦</span>Cutsai</div><nav aria-label="작업실 메뉴">{navigation.map(({ to, icon, label }) => <NavLink key={to} to={to}><i aria-hidden="true">{icon}</i>{label}</NavLink>)}</nav>{accessToken ? <button type="button" className="logout" onClick={signOut}>로그아웃</button> : <button type="button" className="logout" onClick={() => navigate("/login")}>로그인</button>}</header><Outlet /></>;
}
