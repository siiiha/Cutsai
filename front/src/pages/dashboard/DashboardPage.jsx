import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlarmClock, CalendarClock, CircleCheck, Pencil, UserRound } from "lucide-react";
import { useDashboardData } from "./useDashboardData.js";
import DashboardStyles from "./DashboardStyles.jsx";
import DashboardBanner from "./DashboardBanner.jsx";
import { DEFAULT_CHARACTER_DIALOGUE, DEFAULT_CHARACTER_NAME } from "./dashboardModel.js";
import { getStudioProfile, getStudioSceneImage, getStudioScenes } from "../../api/studioProfileApi.js";
import { useStudioImage } from "../settings/studioProfileImages.js";
import { useAuthStore } from "../../stores/useAuthStore.js";
import defaultCharacter from "./dashboard-default-character.webp";

// AI작성: 이미지 전환과 이전 이미지 정리에 같은 시간을 사용한다.
const CHARACTER_TRANSITION_MS = 350;

// AI작성: 준비된 장면 이미지와 대사를 같은 시점에 표시한다.
function DashboardSceneBanner({ scene, scenes, scenesLoaded, profile, view, active, onAdvance, dialogueKey, images, backgroundUrl }) {
  const characterName = profile?.characterName?.trim() || DEFAULT_CHARACTER_NAME;
  const characterDialogue = scene?.dialogue?.trim() || DEFAULT_CHARACTER_DIALOGUE;

  return <>
    <DashboardBanner view={view} active={active} backgroundUrl={backgroundUrl} characterUrl={images.current} previousCharacterUrl={images.previous} characterTransitionKey={dialogueKey} characterTransitionMs={CHARACTER_TRANSITION_MS} isDefaultCharacter={!scene?.imageId} showCharacter={Boolean(profile) && scenesLoaded} characterName={characterName} characterDialogue={characterDialogue} dialogueReserve={(scenes || []).map(item => item.dialogue?.trim() || DEFAULT_CHARACTER_DIALOGUE)} onAdvance={onAdvance} dialogueKey={dialogueKey} />
  </>;
}

// AI작성: 회원의 회차와 마감 상태를 작업실에 표시한다.
export default function Dashboard() {
  const member = useAuthStore(state => state.member);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(false);
  const [scenes, setScenes] = useState(null);
  const [sceneIndex, setSceneIndex] = useState(null);
  const [dialogueRevision, setDialogueRevision] = useState(0);
  const [sceneError, setSceneError] = useState(false);
  const [images, setImages] = useState({ current: null, previous: null });
  const imageCache = useRef(new Map());
  const defaultImageReady = useRef(false);
  const imageController = useRef(null);
  const requestVersion = useRef(0);
  const avatar = useStudioImage("AVATAR", profile?.hasAvatar);
  const background = useStudioImage("BACKGROUND", profile?.hasBackground);
  const selectedScene = scenes?.[sceneIndex];
  const nickname = profile?.nickname ?? member?.nickname;
  // AI작성: 사용자 지정 제목이 없으면 기존 닉네임 기반 제목을 사용한다.
  const studioTitle = profile?.studioTitle ?? (nickname ? `${nickname}의 작업실` : "내 작업실");

  // AI작성: 전환이 끝나면 이전 이미지를 제거해 투명한 새 이미지 뒤에 남지 않게 한다.
  useEffect(() => {
    if (!images.previous) return undefined;
    const timer = window.setTimeout(() => setImages(current => ({ ...current, previous: null })), CHARACTER_TRANSITION_MS);
    return () => window.clearTimeout(timer);
  }, [images.previous, images.current]);

  // AI작성: 작업실 설정은 회차 목록과 별도로 불러온다.
  useEffect(() => {
    const controller = new AbortController();
    getStudioProfile(controller.signal).then(setProfile).catch(() => {
      if (!controller.signal.aborted) setProfileError(true);
    });
    return () => controller.abort();
  }, []);

  // AI작성: 원본을 미리 읽고 디코딩한 후에만 장면과 대사를 함께 전환한다.
  async function selectScene(list, index) {
    const version = ++requestVersion.current;
    const signal = imageController.current.signal;
    const imageId = list[index]?.imageId;
    let url = imageId ? imageCache.current.get(imageId) : defaultCharacter;
    try {
      if (!imageId && !defaultImageReady.current) {
        const image = new Image();
        image.src = defaultCharacter;
        await image.decode();
        if (signal.aborted) return;
        defaultImageReady.current = true;
      }
      if (imageId && !url) {
        const blob = await getStudioSceneImage(imageId, signal);
        if (signal.aborted) return;
        url = URL.createObjectURL(blob);
        try {
          const image = new Image();
          image.src = url;
          await image.decode();
        } catch (error) { URL.revokeObjectURL(url); throw error; }
        if (signal.aborted) { URL.revokeObjectURL(url); return; }
        const cached = imageCache.current.get(imageId);
        if (cached) { URL.revokeObjectURL(url); url = cached; }
        else imageCache.current.set(imageId, url);
      }
      if (version !== requestVersion.current || signal.aborted) return;
      setImages(current => ({ previous: current.current, current: url }));
      setSceneIndex(index); setDialogueRevision(value => value + 1); setSceneError(false);
    } catch {
      if (version === requestVersion.current && !signal.aborted) setSceneError(true);
    }
  }

  // AI작성: 현재 장면을 제외하고 선택하며 한 장면만 있으면 대사를 다시 출력한다.
  function advanceScene() {
    if (scenes?.length > 1) selectScene(scenes, (sceneIndex + 1 + Math.floor(Math.random() * (scenes.length - 1))) % scenes.length);
    else setDialogueRevision(value => value + 1);
  }

  // AI작성: 작업실에 저장된 장면 중 하나를 진입할 때 무작위로 선택한다.
  useEffect(() => {
    const controller = new AbortController();
    imageController.current = controller;
    getStudioScenes(controller.signal).then(result => {
      if (!controller.signal.aborted) { setScenes(result); selectScene(result, Math.floor(Math.random() * result.length)); }
    }).catch(() => {
      if (!controller.signal.aborted) setSceneError(true);
    });
    return () => { controller.abort(); requestVersion.current++; imageCache.current.forEach(url => URL.revokeObjectURL(url)); imageCache.current.clear(); };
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
      {!loading && !error && view && <DashboardSceneBanner scene={selectedScene} scenes={scenes} scenesLoaded={Boolean(scenes) && sceneIndex !== null} profile={profile} view={view} active={active} onAdvance={advanceScene} dialogueKey={dialogueRevision} images={images} backgroundUrl={background?.url} />}
    </div>
    {(profileError || sceneError || avatar?.error || background?.error) && <p role="status">작업실 프로필 일부를 불러오지 못했습니다.</p>}
    {loading ? <p role="status">작업실을 불러오는 중입니다.</p> : error ? <p role="alert">{error} <button onClick={load}>다시 시도</button></p> : null}
  </main></div>;
}
