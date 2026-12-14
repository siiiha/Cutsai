import { lazy, Suspense, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useLocation } from "react-router-dom";
import WorkLayout from "./components/WorkLayout.jsx";
import NotFound from "./pages/NotFoundPage.jsx";
import { screens } from "./screens.js";
import { restoreSession } from "./api/authApi.js";
import { useAuthStore } from "./stores/useAuthStore.js";
import "./styles/styles.css";

// AI작성: 기능 화면과 공유 상태를 제공하는 Provider를 경로 진입 시 불러온다.
const TeamInvitation = lazy(() => import("./pages/episodes/TeamInvitationPage.jsx"));
// AI작성: 대사 화면과 별도로 공유 상태 제공자를 지연 로딩한다.
const DialogueProvider = lazy(() => import("./pages/dialogue/DialogueContext.jsx").then(({ DialogueProvider }) => ({ default: DialogueProvider })));
// AI작성: 원고 화면과 별도로 공유 상태 제공자를 지연 로딩한다.
const ManuscriptProvider = lazy(() => import("./pages/manuscript/ManuscriptContext.jsx").then(({ ManuscriptProvider }) => ({ default: ManuscriptProvider })));

const workScreenIds = new Set([
  "Dashboard",
  "DashboardAgain",
  "Settings",
  "Withdrawal",
  "Episodes",
  "EpisodeCreate",
  "EpisodeDelete",
]);

const transitions = {
  1: { "로그인": 4, "회원가입": 2, "시작하기 →": 2 },
  2: { "가입하기": 3 },
  3: { "로그인으로 이동": 4 },
  4: { "로그인": 5 },
  6: { "비밀번호 변경": 7 },
  7: { "로그인으로 이동": 4 },
  9: { "로그아웃": 14, "변경": 6, "회원 탈퇴": 10 },
  10: { "취소": 9 },
  11: { "＋ 회차 등록": 12 },
  12: { "취소": 11, "등록": 11 },
  13: { "취소": 11, "삭제": 11 },
  14: { "로그인": 4, "회원가입": 2, "시작하기 →": 2 },
};

// AI작성: 화면 메타데이터를 사용해 공통 클릭 전환과 문서 제목을 적용한다.
function ScreenApp({ screen }) {
  const navigate = useNavigate();
  const { Component, label } = screen;
  useEffect(() => { document.title = "Cutsai · " + label; }, [label]);

  // AI작성: 화면 번호에 해당하는 경로로 이동하고 스크롤을 맨 위로 올린다.
  function go(next) {
    const target = screens[next - 1];
    if (!target) return;
    navigate(target.path);
    window.scrollTo(0, 0);
  }

  // AI작성: 화면의 버튼 텍스트와 전환 맵을 대조해 다음 화면으로 이동한다.
  function handleClick(event) {
    const button = event.target.closest("button");
    if (button) {
      // AI작성: 로그인 제출은 인증 결과를 확인한 뒤 로그인 화면에서 직접 이동한다.
      if (screen.id === "Login" && button.type === "submit") return;
      const next = transitions[screens.indexOf(screen) + 1]?.[button.textContent.trim()];
      if (next) go(next);
      return;
    }
  }

  return <div onClick={handleClick}><Component /></div>;
}

// AI작성: 레거시 page 쿼리 파라미터를 현재 라우트 경로로 변환한다.
function HomeRoute() {
  const { search } = useLocation();
  const legacyPage = new URLSearchParams(search).get("page");
  if (legacyPage === null) return <ScreenApp screen={screens[0]} />;

  const page = Number(legacyPage);
  const target = Number.isInteger(page) && page >= 1 && page <= screens.length ? screens[page - 1] : screens[0];
  return <Navigate to={target.path} replace />;
}

// AI작성: 인증된 사용자만 작업 화면을 렌더링하는 라우트 가드다.
function ProtectedRoute() {
  // AI작성: 새로고침 뒤에도 HttpOnly refresh 쿠키로 세션을 복원한 뒤 보호 화면을 렌더링한다.
  const accessToken = useAuthStore((state) => state.accessToken);
  const initialized = useAuthStore((state) => state.initialized);
  const location = useLocation();

  if (!initialized) return <div className="auth">Loading...</div>;
  if (!accessToken) return <Navigate to="/login" replace state={{ from: location }} />;
  return <WorkLayout />;
}

// AI작성: 공개 화면을 먼저 표시하면서 세션 복원을 시작한다.
function SessionInitializer({ children }) {
  const initialized = useAuthStore((state) => state.initialized);
  useEffect(() => { if (!initialized) restoreSession(); }, [initialized]);
  return children;
}

createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <SessionInitializer>
    {/* AI작성: 본문이 짧아도 후터가 화면 하단에 놓이도록 남는 높이를 본문에 배분한다. */}
    <div style={{ minHeight: "100dvh", display: "flex", flexDirection: "column" }}>
    <div style={{ flex: "1 0 auto" }}>
    <Suspense fallback={<div className="auth" role="status">화면을 불러오는 중입니다.</div>}>
    <Routes>
      <Route path="/" element={<HomeRoute />} />
      {/* AI작성: 비로그인 상태에서도 초대 안내를 열 수 있다. */}
      <Route path="/team-invitations/:token" element={<TeamInvitation />} />
      <Route element={<ManuscriptProvider><WorkLayout /></ManuscriptProvider>}>
        {screens.filter((screen) => ["ManuscriptUpload", "ManuscriptPreview", "SoundEffects", "Dictionary"].includes(screen.id)).map((screen) => (
          <Route key={screen.path} path={screen.path} element={<ScreenApp screen={screen} />} />
        ))}
      </Route>
      <Route element={<DialogueProvider><WorkLayout /></DialogueProvider>}>
        {screens.filter((screen) => ["Dialogue", "DialogueConsent", "DialogueResults"].includes(screen.id)).map((screen) => (
          <Route key={screen.path} path={screen.path} element={<ScreenApp screen={screen} />} />
        ))}
      </Route>
      <Route element={<ProtectedRoute />}>
        {screens.filter((screen) => workScreenIds.has(screen.id)).map((screen) => (
          <Route key={screen.path} path={screen.path} element={<ScreenApp screen={screen} />} />
        ))}
      </Route>
      {screens.filter((screen) => screen.path !== "/" && !workScreenIds.has(screen.id) && !["ManuscriptUpload", "ManuscriptPreview", "SoundEffects", "Dictionary", "Dialogue", "DialogueConsent", "DialogueResults"].includes(screen.id)).map((screen) => (
        <Route key={screen.path} path={screen.path} element={<ScreenApp screen={screen} />} />
      ))}
      <Route path="*" element={<NotFound />} />
    </Routes>
    </Suspense>
    </div>
    {/* AI작성: 모든 화면에서 저작권과 문의 이메일을 확인할 수 있도록 공통 후터를 표시한다. */}
    <footer style={{ background: "#edf1ee", borderTop: "1px solid #dfe6e1", color: "#5f6c64", fontSize: "12px", lineHeight: 1.6 }}>
      <div style={{ width: "min(100% - 40px, 1200px)", margin: "0 auto", padding: "14px 0" }}>
        <div style={{ fontWeight: 700, letterSpacing: "0.02em" }}>© 2026 Cutsai. All rights reserved.</div>
        <div style={{ marginTop: "3px" }}>문의 <a href="mailto:project.cutsai@gmail.com" style={{ marginLeft: "6px", color: "#52665a", textDecorationColor: "#b4c4b8", textUnderlineOffset: "3px" }}>project.cutsai@gmail.com</a></div>
      </div>
    </footer>
    </div>
    </SessionInitializer>
  </BrowserRouter>
);
