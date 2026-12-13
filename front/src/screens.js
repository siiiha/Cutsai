import { lazy } from "react";
import Landing from "./pages/landing/LandingPage.jsx";

// AI작성: 랜딩 이외의 화면 코드는 해당 경로에 진입할 때 불러온다.
const Signup = lazy(() => import("./pages/auth/SignupPage.jsx"));
const SignupComplete = lazy(() => import("./pages/auth/SignupCompletePage.jsx"));
const Login = lazy(() => import("./pages/auth/LoginPage.jsx"));
const Dashboard = lazy(() => import("./pages/dashboard/DashboardPage.jsx"));
const PasswordReset = lazy(() => import("./pages/auth/PasswordResetPage.jsx"));
const PasswordChanged = lazy(() => import("./pages/auth/PasswordChangedPage.jsx"));
const DashboardAgain = lazy(() => import("./pages/dashboard/DashboardAgainPage.jsx"));
const Settings = lazy(() => import("./pages/settings/SettingsPage.jsx"));
const Withdrawal = lazy(() => import("./pages/settings/WithdrawalPage.jsx"));
const Episodes = lazy(() => import("./pages/episodes/EpisodesPage.jsx"));
// AI작성: 독립 회차 경로를 모달과 분리해 상위 화면의 순환 참조를 막는다.
const EpisodeCreate = lazy(() => import("./pages/episodes/EpisodeRoutes.jsx").then(({ EpisodeCreateRoute }) => ({ default: EpisodeCreateRoute })));
const EpisodeDelete = lazy(() => import("./pages/episodes/EpisodeRoutes.jsx").then(({ EpisodeDeleteRoute }) => ({ default: EpisodeDeleteRoute })));
const LandingAgain = lazy(() => import("./pages/landing/LandingAgainPage.jsx"));
const Dialogue = lazy(() => import("./pages/dialogue/DialoguePage.jsx"));
const DialogueConsent = lazy(() => import("./pages/dialogue/DialogueConsentPage.jsx"));
const ManuscriptUpload = lazy(() => import("./pages/manuscript/ManuscriptUploadPage.jsx"));
const ManuscriptPreview = lazy(() => import("./pages/manuscript/ManuscriptPreviewPage.jsx"));
const DialogueResults = lazy(() => import("./pages/dialogue/DialogueResultsPage.jsx"));
const SoundEffects = lazy(() => import("./pages/soundEffects/SoundEffectsPage.jsx"));
const Dictionary = lazy(() => import("./pages/dictionary/DictionaryPage.jsx"));

export const screens = [
  { id: "Landing", path: "/", label: "랜딩", Component: Landing },
  { id: "Signup", path: "/signup", label: "회원가입", Component: Signup },
  { id: "SignupComplete", path: "/signup/complete", label: "가입 완료", Component: SignupComplete },
  { id: "Login", path: "/login", label: "로그인", Component: Login },
  { id: "Dashboard", path: "/dashboard", label: "대시보드", Component: Dashboard },
  { id: "PasswordReset", path: "/password/reset", label: "비밀번호 재설정", Component: PasswordReset },
  { id: "PasswordChanged", path: "/password/changed", label: "비밀번호 변경 완료", Component: PasswordChanged },
  { id: "DashboardAgain", path: "/dashboard/again", label: "대시보드 재진입", Component: DashboardAgain },
  { id: "Settings", path: "/settings", label: "설정", Component: Settings },
  { id: "Withdrawal", path: "/withdrawal", label: "회원 탈퇴", Component: Withdrawal },
  { id: "Episodes", path: "/episodes", label: "회차 관리", Component: Episodes },
  { id: "EpisodeCreate", path: "/episodes/create", label: "회차 등록", Component: EpisodeCreate },
  { id: "EpisodeDelete", path: "/episodes/delete", label: "회차 삭제", Component: EpisodeDelete },
  { id: "LandingAgain", path: "/landing-again", label: "랜딩 재진입", Component: LandingAgain },
  { id: "Dialogue", path: "/dialogue", label: "대사 점검", Component: Dialogue },
  { id: "DialogueConsent", path: "/dialogue/consent", label: "이용 안내", Component: DialogueConsent },
  { id: "ManuscriptUpload", path: "/manuscript/upload", label: "원고 파일 선택", Component: ManuscriptUpload },
  { id: "ManuscriptPreview", path: "/manuscript/preview", label: "모바일 원고 미리보기", Component: ManuscriptPreview },
  { id: "DialogueResults", path: "/dialogue/results", label: "대사 점검 결과", Component: DialogueResults },
  { id: "SoundEffects", path: "/sound-effects", label: "효과음 소재 검색", Component: SoundEffects },
  { id: "Dictionary", path: "/dictionary", label: "의성어·의태어 사전", Component: Dictionary },
];
