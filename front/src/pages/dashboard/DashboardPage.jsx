import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlarmClock, CalendarClock, CircleCheck, Pencil, UserRound } from "lucide-react";
import { useDashboardData } from "./useDashboardData.js";
import DashboardStyles from "./DashboardStyles.jsx";
import DashboardBanner from "./DashboardBanner.jsx";
import { getStudioProfile, getStudioScenes } from "../../api/studioProfileApi.js";
import { useStudioImage } from "../settings/studioProfileImages.js";
import { useAuthStore } from "../../stores/useAuthStore.js";
import defaultCharacter from "./dashboard-default-character.webp";

// AI작성: 회원의 회차와 마감 상태를 작업실에 표시한다.
export default function Dashboard() {
  const member = useAuthStore(state => state.member);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(false);
  const [scenes, setScenes] = useState(null);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [sceneError, setSceneError] = useState(false);
  const avatar = useStudioImage("AVATAR", profile?.hasAvatar);
  const selectedScene = scenes?.[sceneIndex];
  const character = useStudioImage(`SCENE:${selectedScene?.imageId || "none"}`, Boolean(selectedScene?.imageId));
  // AI작성: 선택한 장면의 이미지가 없으면 기본 캐릭터를 사용한다.
  const characterUrl = scenes ? (selectedScene?.imageId ? character?.url : defaultCharacter) : null;
  // AI작성: 직접 입력한 이름과 한마디가 없으면 기본 캐릭터 안내를 표시한다.
  const characterName = profile?.characterName?.trim() || "사이";
  const characterDialogue = selectedScene?.dialogue?.trim() || "프로필 편집에서 메시지를 수정할 수 있어요!";
  const nickname = profile?.nickname ?? member?.nickname;
  // AI작성: 사용자 지정 제목이 없으면 기존 닉네임 기반 제목을 사용한다.
  const studioTitle = profile?.studioTitle ?? (nickname ? `${nickname}의 작업실` : "내 작업실");

  // AI작성: 작업실 설정은 회차 목록과 별도로 불러온다.
  useEffect(() => {
    const controller = new AbortController();
    getStudioProfile(controller.signal).then(setProfile).catch(() => {
      if (!controller.signal.aborted) setProfileError(true);
    });
    return () => controller.abort();
  }, []);

  // AI작성: 작업실에 저장된 장면 중 하나를 진입할 때 무작위로 선택한다.
  useEffect(() => {
    const controller = new AbortController();
    getStudioScenes(controller.signal).then(result => {
      if (!controller.signal.aborted) { setSceneIndex(Math.floor(Math.random() * result.length)); setScenes(result); }
    }).catch(() => {
      if (!controller.signal.aborted) setSceneError(true);
    });
    return () => controller.abort();
  }, []);

  const { view, error, loading, load, active } = useDashboardData();
  const completed = view?.completed ?? 0;
  const soon = active.filter(item => item.dDay !== null && item.dDay >= 0 && item.dDay <= 2).length;

  return <div className="workspace dashboard-workspace"><main className="main dashboard-main">
    {/* AI작성: 프로필 바와 캐릭터 배너를 본문 너비에 맞춰 배치한다. */}
    <DashboardStyles />
    <div className="dashboard-top">
      {/* AI작성: 실제 프로필과 설정 화면 링크를 가로형 프로필 바에 표시한다. */}
      <header className="card dashboard-profile"><div className="dashboard-profile-info">{avatar?.url ? <img className="dashboard-avatar" style={{ objectFit: "cover" }} src={avatar.url} alt="" /> : <span className="dashboard-avatar dashboard-default-avatar" role="img" aria-label="기본 프로필"><UserRound size={36} strokeWidth={1.8} aria-hidden="true" /></span>}<div className="dashboard-profile-text"><h1>{studioTitle}</h1>{profile?.statusMessage && <p className="dashboard-profile-message">{profile.statusMessage}</p>}</div></div><Link className="dashboard-outline" to="/settings">프로필 편집</Link>{!loading && !error && view && <section className="dashboard-summary" aria-label="회차 요약"><div><Pencil aria-hidden="true" size={21} strokeWidth={2} color="#087744" /> 작업 중 <b>{view.inProgress}</b></div><div><AlarmClock aria-hidden="true" size={21} strokeWidth={2} color="#b98125" /> 마감 임박 <b>{soon}</b></div><div><CalendarClock aria-hidden="true" size={21} strokeWidth={2} color="#c15470" /> 지연 <b>{view.late}</b></div><div><CircleCheck aria-hidden="true" size={21} strokeWidth={2} color="#7955a3" /> 완료 <b>{completed}</b></div></section>}</header>
      {/* AI작성: 캐릭터 화면에는 이름과 한마디만 표시한다. */}
      {/* AI작성: 캐릭터 사진이 없어도 같은 배너와 회차 현황을 표시한다. */}
      {!loading && !error && view && <DashboardBanner view={view} active={active} characterUrl={characterUrl} isDefaultCharacter={!selectedScene?.imageId} showCharacter={Boolean(profile) && Boolean(scenes)} characterName={characterName} characterDialogue={characterDialogue} />}
    </div>
    {(profileError || sceneError || avatar?.error || character?.error) && <p role="status">작업실 프로필 일부를 불러오지 못했습니다.</p>}
    {loading ? <p role="status">작업실을 불러오는 중입니다.</p> : error ? <p role="alert">{error} <button onClick={load}>다시 시도</button></p> : null}
  </main></div>;
}
