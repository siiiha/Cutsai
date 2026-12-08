import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AlarmClock, CalendarClock, CircleCheck, Pencil, UserRound } from "lucide-react";
import client from "../api/client.js";
import { getDefaultWorkspace, getTeamWorkspaces, getEpisodes, teamEpisodeApi } from "../api/episodeApi.js";
import { buildDashboard, formatDDay } from "./dashboardModel.js";
import { getStudioProfile } from "../api/studioProfileApi.js";
import { useStudioImage } from "./studioProfileImages.js";
import { useAuthStore } from "../stores/useAuthStore.js";
import defaultBackground from "./dashboard-background.webp";
import defaultCharacter from "./dashboard-default-character.webp";

// AI작성: 회원의 회차와 마감 상태를 작업실에 표시한다.
export default function Dashboard() {
  const member = useAuthStore(state => state.member);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(false);
  const avatar = useStudioImage("AVATAR", profile?.hasAvatar);
  const character = useStudioImage("CHARACTER", profile?.hasCharacterImage);
  // AI작성: 사용자 캐릭터가 없는 경우에만 기본 이미지를 사용한다.
  const characterUrl = profile ? (profile.hasCharacterImage ? character?.url : defaultCharacter) : null;
  // AI작성: 직접 입력한 이름과 한마디가 없으면 기본 캐릭터 안내를 표시한다.
  const characterName = profile?.characterName?.trim() || "사이";
  const characterDialogue = profile?.characterDialogue?.trim() || "프로필 편집에서 메시지를 수정할 수 있어요!";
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

  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const loadVersion = useRef(0);

  // AI작성: 기존 요약과 회차 목록을 함께 조회해 동일한 기준으로 집계한다.
  async function load() {
    const requestVersion = ++loadVersion.current;
    setLoading(true); setError(""); setView(null);
    try {
      // AI작성: 권한 상실로 404가 발생하면 기본방과 참여 목록을 다시 확인한다.
      const fetchWorkspace = async retry => {
        const [preference, rooms] = await Promise.all([getDefaultWorkspace(), getTeamWorkspaces()]);
        const workspaceId = preference.data.data.workspaceId;
        // AI작성: 현재 대시보드 범위의 작업방 이름을 제목에 사용한다.
        const workspaceName = workspaceId == null ? "내 작업방" : rooms.data.data.items.find(room => String(room.workspaceId) === String(workspaceId))?.name || "작업방";
        if (requestVersion !== loadVersion.current) return null;
        // AI작성: 기본방이 없으면 개인 회차를 내 작업방의 기본 화면으로 사용한다.
        const api = workspaceId == null ? { getEpisodes } : teamEpisodeApi(workspaceId);
        try {
          const [summary, first] = await Promise.all([client.get("/dashboard", workspaceId == null ? undefined : { params: { workspaceId } }), api.getEpisodes({ page: 1, size: 100 })]);
          const episodes = [...first.data.data.items];
          for (let page = 2; page <= first.data.data.totalPages; page += 1) episodes.push(...(await api.getEpisodes({ page, size: 100 })).data.data.items);
          return { summary, episodes, workspaceName };
        } catch (error) {
          if (workspaceId != null && retry && error.response?.status === 404) return fetchWorkspace(false);
          throw error;
        }
      };
      const result = await fetchWorkspace(true);
      if (!result) return;
      const { summary, episodes, workspaceName } = result;
      if (requestVersion === loadVersion.current) setView({ ...buildDashboard(episodes, summary.data.data), workspaceName, inProgress: summary.data.data.inProgressCount, completed: summary.data.data.completedCount });
    } catch (error) {
      if (requestVersion === loadVersion.current) setError("작업실을 불러오지 못했습니다. 다시 시도해 주세요.");
    }
    finally { if (requestVersion === loadVersion.current) setLoading(false); }
  }
  useEffect(() => { load(); return () => { loadVersion.current += 1; }; }, []);

  // AI작성: 작업 현황에는 완료되지 않은 회차만 표시한다.
  const active = view?.items.filter(item => !item.isCompleted) || [];
  // AI작성: 완료 처리된 회차 수를 요약에 표시한다.
  const completed = view?.completed ?? 0;
  const soon = active.filter(item => item.dDay !== null && item.dDay >= 0 && item.dDay <= 2).length;

  return <div className="workspace dashboard-workspace"><main className="main dashboard-main">
    {/* AI작성: 프로필 바와 캐릭터 배너를 본문 너비에 맞춰 배치한다. */}
    <style>{`
      /* AI작성: 다른 작업 화면과 같은 헤더 아래 여백을 적용한다. */
      .workspace.dashboard-workspace{padding-top:36px}@media(max-width:700px){.workspace.dashboard-workspace{padding-top:26px}}
      /* AI작성: 회차 관리와 같은 단계와 표 행 여백을 적용한다. */
      .dashboard-main .dashboard-list{padding:12px 16px}.dashboard-main .dashboard-list-heading{margin-bottom:6px}.dashboard-list .episode-list-table{min-width:600px;table-layout:fixed}.dashboard-list .episode-list-table th{font-size:13px}.dashboard-list .episode-list-table tbody td{padding:9px 17px;font-size:13px}.dashboard-list .episode-stage-button{cursor:default}
      /* AI작성: 요약 네 항목의 세로 여백과 글자 크기를 줄인다. */
      .dashboard-main .dashboard-summary{grid-template-columns:repeat(4,minmax(0,1fr));padding:6px 10px}.dashboard-summary b{font-size:14px}.dashboard-summary div:nth-child(4) b{background:#eee6fa;color:#70519b}@media(max-width:600px){.dashboard-summary div{flex-wrap:wrap;gap:4px;font-size:12px}.dashboard-summary svg{width:16px;height:16px}}
      .dashboard-top{align-items:stretch}.dashboard-top .dashboard-profile{min-width:0;min-height:200px;margin:0;padding:18px;display:flex;flex-direction:column;align-items:flex-start;justify-content:space-between;gap:12px}.dashboard-top .dashboard-profile-info{width:100%;min-width:0;align-items:flex-start;flex-direction:column;gap:8px}.dashboard-top .dashboard-profile-info>div{min-width:0;width:100%}.dashboard-top .dashboard-profile h1{font-size:20px;overflow-wrap:anywhere}.dashboard-top .dashboard-profile p{margin:5px 0 0;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.dashboard-top .dashboard-avatar{width:58px;height:58px}.dashboard-top .dashboard-outline{font-size:13px;padding:7px 10px}.dashboard-top .dashboard-hero{min-width:0;min-height:200px;padding:16px 20px;gap:12px;background-size:cover;background-position:center}.dashboard-top .dashboard-hero:before{display:none}.dashboard-top .hero-labels{justify-content:flex-end;align-items:flex-start}.dashboard-top .hero-labels span{padding:6px 10px;overflow-wrap:anywhere}.dashboard-top .hero-art{right:4%;top:8%;height:84%;z-index:0}.dashboard-top .hero-dialogue{width:min(100%,480px);padding:10px 14px}.dashboard-top .hero-dialogue-content{gap:12px}.dashboard-top .hero-dialogue p{margin:3px 0 0;font-size:16px;overflow-wrap:anywhere}.dashboard-top .hero-action{padding:8px 12px;gap:8px}.dashboard-top .hero-dialogue-content p{min-width:0}
      /* AI작성: 프로필은 가운데 모으고 회차 정보와 대사는 배너의 위아래에 배치한다. */
      .dashboard-top .dashboard-profile{align-items:center;justify-content:center;text-align:center;gap:8px}.dashboard-top .dashboard-profile-info{align-items:center;gap:8px}.dashboard-top .dashboard-avatar{width:72px;height:72px}.dashboard-top .dashboard-hero{border:1px solid #ded1f0}.dashboard-top .hero-labels{justify-content:flex-start}.dashboard-top .hero-dialogue{display:flex;align-items:center;gap:8px;width:100%;padding:0;border:0;background:transparent}.dashboard-top .hero-name{flex:none;padding:7px 10px;border-radius:8px;background:#76599c;color:white}.dashboard-top .hero-dialogue-content{flex:1;min-width:0}.dashboard-top .hero-dialogue p{flex:1;min-width:0;margin:0;padding:8px 12px;border:1px solid #d9cdea;border-radius:8px;background:rgba(255,255,255,.96);color:#282033;font-size:14px}.dashboard-top .hero-action{background:#16834e;color:white}
      @media(max-width:800px){.dashboard-top .dashboard-profile{min-height:0;flex-direction:row;align-items:center}.dashboard-top .dashboard-profile-info{flex-direction:row;align-items:center}.dashboard-top .dashboard-hero{min-height:180px;gap:12px}.dashboard-top .hero-dialogue{width:min(100%,480px)}.dashboard-top .hero-dialogue-content{flex-direction:row;align-items:center}.dashboard-top .hero-action{align-self:auto}.dashboard-top .hero-art{right:3%}}
      @media(max-width:800px){.dashboard-top .dashboard-profile{text-align:left;justify-content:space-between}.dashboard-top .dashboard-profile-info{width:auto}.dashboard-top .hero-dialogue{width:100%}}
      @media(max-width:480px){.dashboard-top .dashboard-profile{align-items:flex-start;flex-wrap:wrap}.dashboard-top .hero-dialogue{align-items:flex-start}.dashboard-top .hero-dialogue-content{flex-wrap:wrap}.dashboard-top .hero-dialogue p{flex-basis:100%}.dashboard-top .hero-action{margin-left:auto}.dashboard-top .hero-art{opacity:.5}.dashboard-top .hero-labels{justify-content:flex-start}}
      /* AI작성: 시안처럼 프로필 사진을 제목 아래에 두고 카드와 회차 영역의 여백을 줄인다. */
      .dashboard-top .dashboard-profile{min-height:220px;padding:12px;background:#fffaf1;border-color:#eee4d6;gap:5px}.dashboard-top .dashboard-profile-info{gap:5px}.dashboard-top .dashboard-profile h1{font-size:19px;line-height:1.2}.dashboard-top .dashboard-avatar{width:78px;height:78px;border:4px solid white;border-radius:4px;box-shadow:0 2px 6px #6b568022}.dashboard-top .dashboard-profile p{margin:0;font-size:13px;line-height:1.35}.dashboard-top .dashboard-outline{font-size:12px;padding:5px 9px}.dashboard-top .dashboard-hero{min-height:220px;padding:12px;gap:10px;border-radius:10px}.dashboard-top .hero-labels{gap:6px}.dashboard-top .hero-labels span{padding:5px 10px;border:1px solid #c7afe9;border-radius:999px;background:#f5edff;color:#654795;font-size:12px}.dashboard-top .hero-labels .hero-date{border-color:#f7a4ca;background:#fff1f7;color:#b72d6d}.dashboard-top .hero-dialogue{gap:6px}.dashboard-top .hero-name{font-size:12px}.dashboard-top .hero-dialogue-content{gap:8px}.dashboard-top .hero-dialogue p{font-size:14px;font-weight:600}.dashboard-top .hero-action{font-size:13px}.dashboard-main .dashboard-summary{margin:12px 0;padding:6px 10px}.dashboard-main .dashboard-list{padding:16px}.dashboard-main .dashboard-list-heading{margin-bottom:10px}.dashboard-main .dashboard-list th,.dashboard-main .dashboard-list td{padding-top:9px;padding-bottom:9px}
      @media(max-width:800px){.dashboard-top .dashboard-profile{min-height:0}.dashboard-top .dashboard-profile-info{flex:1}.dashboard-top .dashboard-profile h1{order:0}.dashboard-top .dashboard-avatar{width:64px;height:64px}.dashboard-top .dashboard-hero{min-height:180px}.dashboard-main .dashboard-list{padding:14px}}
      /* AI작성: 작업실 제목 아래에 사진, 닉네임, 상태 메시지를 순서대로 표시한다. */
      .dashboard-top .dashboard-profile{background:white;border-color:var(--studio-border);text-align:center}.dashboard-top .dashboard-profile-info{width:100%;flex-direction:column;align-items:center}.dashboard-top .dashboard-profile .dashboard-profile-name{color:#263d2e;font-weight:700;font-size:14px}
      /* AI작성: 프로필 사진과 텍스트 사이에 여백을 둔다. */
      .dashboard-top .dashboard-profile-info{gap:9px}
      /* AI작성: 프로필 카드의 제목, 사진과 텍스트를 조금 더 크게 표시한다. */
      .dashboard-top .dashboard-profile h1{font-size:21px}.dashboard-top .dashboard-avatar{width:104px;height:104px}.dashboard-top .dashboard-profile .dashboard-profile-name{font-size:16px}.dashboard-top .dashboard-profile p{font-size:14px}
      /* AI작성: 사진이 없을 때 설정과 같은 보라색 사람 아이콘을 표시한다. */
      .dashboard-top .dashboard-avatar.dashboard-default-avatar{background:#eee8fa;color:#6c538e}
      /* AI작성: 상단 프로필과 캐릭터 영역에 동일한 높이 여유를 준다. */
      .dashboard-top .dashboard-profile,.dashboard-top .dashboard-hero{min-height:310px}@media(max-width:800px){.dashboard-top .dashboard-profile{min-height:290px}.dashboard-top .dashboard-hero{min-height:260px}}
      /* AI작성: 캐릭터 이미지의 원래 비율을 유지하며 창 너비 안에서 표시한다. */
      .dashboard-top .hero-art{top:0;right:0;bottom:0;width:auto;max-width:100%;height:100%;aspect-ratio:auto;border:0;border-radius:0;background:none}.dashboard-top .hero-art img{display:block;width:auto;max-width:100%;height:100%;object-fit:contain;object-position:right bottom}
      /* AI작성: 민트색 외곽과 흰색 정보 패널을 사용해 프로필 시안의 구성을 반영한다. */
      .dashboard-top .dashboard-profile{display:flex;flex-direction:column;justify-content:flex-start;align-items:stretch;padding:12px;background:#f1e9fb;border:2px solid #b79bd8;border-radius:18px;text-align:center}.dashboard-top .dashboard-profile h1{display:flex;align-items:center;justify-content:center;gap:5px;width:100%;min-width:0;margin:2px 0 10px;font-size:18px;line-height:1.25;overflow-wrap:anywhere}.dashboard-top .dashboard-profile h1::before,.dashboard-top .dashboard-profile h1::after{content:"✦";flex:none;color:#af8ad1;font-size:14px}.dashboard-top .dashboard-profile-info{flex:1;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:8px;width:100%;min-width:0;padding:10px 8px;background:#fff;border-radius:14px}.dashboard-top .dashboard-avatar{width:104px;height:104px;border:4px solid #fff;border-radius:8px;box-shadow:0 2px 6px #6b568033}.dashboard-top .dashboard-profile .dashboard-profile-name{width:min(100%,140px);padding-bottom:7px;border-bottom:2px solid #dac6ed;font-size:18px}.dashboard-top .dashboard-profile .dashboard-profile-message{font-size:14px;color:#827b89}.dashboard-top .dashboard-profile-info>p{max-width:100%}
      /* AI작성: 한 줄 메시지의 양옆에 여백을 둔다. */
      .dashboard-top .dashboard-profile .dashboard-profile-message{width:min(100%,140px)}
      /* AI작성: 캐릭터 한마디를 밝은 보라색 말풍선으로 강조한다. */
      .dashboard-top .hero-dialogue{display:flex;flex-direction:column;align-items:stretch;gap:8px;width:min(100%,520px);padding:14px 16px;border:2px solid #ae8bd3;border-radius:16px 16px 16px 4px;background:#faf6ff;box-shadow:0 5px 18px #35204440}
      .dashboard-top .hero-name{align-self:flex-start;padding:4px 10px;border-radius:8px;background:#76599c;color:#fff;font-size:13px}
      .dashboard-top .hero-dialogue-content{display:flex;align-items:center;gap:12px}
      .dashboard-top .hero-dialogue p{margin:0;padding:0;border:0;background:transparent;color:#30213f;font-size:16px;line-height:1.5;font-weight:700}
      .dashboard-top .hero-action{border-radius:9px;white-space:nowrap}
      @media(max-width:480px){.dashboard-top .hero-dialogue{padding:12px}.dashboard-top .hero-dialogue-content{flex-wrap:wrap}.dashboard-top .hero-dialogue p{font-size:15px}.dashboard-top .hero-action{margin-left:auto}}
      /* AI작성: 기존 본문 폭 안에서 프로필 바와 배너를 세로로 정렬한다. */
      .dashboard-top{display:grid;grid-template-columns:minmax(0,1fr);gap:14px}
      .dashboard-top .dashboard-profile{min-height:0;display:flex;flex-direction:row;align-items:center;justify-content:space-between;gap:16px;padding:14px 18px;background:#fff;border:1px solid var(--studio-border);border-radius:14px;text-align:left}
      .dashboard-top .dashboard-profile-info{flex:1;min-width:0;width:auto;display:flex;flex-direction:row;justify-content:flex-start;align-items:center;gap:14px;padding:0;background:transparent}
      .dashboard-top .dashboard-avatar{width:64px;height:64px;flex:none;border:0;border-radius:9px;box-shadow:none}
      .dashboard-top .dashboard-profile-info .dashboard-profile-text{flex:1;min-width:0;width:auto}
      .dashboard-top .dashboard-profile h1{display:block;width:auto;margin:0;font-size:20px;line-height:1.3;overflow-wrap:anywhere}
      .dashboard-top .dashboard-profile h1::before,.dashboard-top .dashboard-profile h1::after{content:none}
      .dashboard-top .dashboard-profile .dashboard-profile-message{display:block;width:auto;max-width:100%;margin:4px 0 0;color:#718379;font-size:14px;overflow-wrap:anywhere}
      .dashboard-top .dashboard-outline{flex:none;padding:9px 14px;font-size:13px}
      /* AI작성: 캐릭터 배너에 충분한 세로 공간을 확보한다. */
      .dashboard-top .dashboard-hero{min-height:240px;display:flex;align-items:flex-start;justify-content:flex-end;position:relative;overflow:hidden;padding:16px;background-size:cover;background-position:center}
      .dashboard-top .dashboard-hero.has-character{min-height:370px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:end;gap:16px}
      .dashboard-top .hero-art{position:relative;grid-column:2;grid-row:1;top:auto;right:auto;bottom:auto;width:100%;max-width:100%;height:340px;opacity:1;display:flex;justify-content:flex-end;align-items:flex-end}
      .dashboard-top .hero-dialogue{position:relative;z-index:1;width:min(100%,520px);min-width:0;align-self:end}
      .dashboard-top .has-character .hero-dialogue{grid-column:1;grid-row:1}
      @media(max-width:600px){.dashboard-top .dashboard-profile{padding:12px;gap:10px}.dashboard-top .dashboard-profile-info{gap:10px}.dashboard-top .dashboard-avatar{width:52px;height:52px}.dashboard-top .dashboard-profile h1{font-size:17px}.dashboard-top .dashboard-outline{padding:8px;font-size:12px}.dashboard-top .dashboard-hero.has-character{grid-template-columns:minmax(0,1fr);gap:8px}.dashboard-top .hero-art{grid-column:1;grid-row:1;height:240px}.dashboard-top .has-character .hero-dialogue{grid-column:1;grid-row:2}.dashboard-top .dashboard-hero{min-height:200px}}
      /* AI작성: 캐릭터 배너와 회차 현황을 분리해 긴 내용도 겹치지 않게 표시한다. */
      /* AI작성: 프로필 바의 높이와 사진 크기를 함께 늘린다. */
      .dashboard-top .dashboard-profile{padding:16px 18px}.dashboard-top .dashboard-avatar{width:72px;height:72px}
      .dashboard-top .dashboard-greeting{margin:4px 0 0;font-size:13px;color:#58635d;overflow-wrap:anywhere}
      /* AI작성: 작업 상태 요약 줄의 위아래 여백을 늘린다. */
      .dashboard-main .dashboard-summary{padding-top:20px;padding-bottom:20px}.dashboard-main .dashboard-summary div{flex-wrap:nowrap;white-space:nowrap;min-width:0;font-size:16px}.dashboard-main .dashboard-summary svg{width:24px;height:24px}.dashboard-main .dashboard-summary b{flex:none;font-size:16px}
      /* AI작성: 회차 현황의 폭을 확보하고 남은 공간을 캐릭터 영역에 배분한다. */
      .dashboard-top .dashboard-hero.has-character{display:grid;grid-template-columns:minmax(0,min(440px,46%)) minmax(0,1fr);align-items:stretch;gap:16px;min-height:420px}
      /* AI작성: 배너 안의 회차 현황을 위쪽에 정렬한다. */
      .dashboard-banner-list{align-self:start;min-width:0;width:min(100%,400px);padding:14px 22px;background:rgba(255,255,255,.96);border:1px solid var(--studio-border);border-radius:14px;color:var(--studio-ink);box-shadow:0 8px 24px #173b2926}
      /* AI작성: 배너의 회차 작업 현황 제목을 더 잘 보이도록 키운다. */
      .dashboard-banner-heading{display:flex;align-items:center;justify-content:space-between;gap:8px}.dashboard-banner-heading h2{margin:0;font-size:21px}.dashboard-banner-heading a,.dashboard-banner-empty a{color:var(--studio-green);font-size:13px;font-weight:700;text-decoration:none;white-space:nowrap}
      /* AI작성: 회차 목록 구분선의 최종 색상을 한곳에서 지정한다. */
      .dashboard-banner-row{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:10px;padding:8px 0;border-top:1px solid #e5eee8;font-size:13px}.dashboard-banner-row:first-child{margin-top:8px}.dashboard-banner-row strong{min-width:0;overflow-wrap:anywhere}.dashboard-banner-row strong::before{content:"·";margin-right:7px;color:#087744;font-weight:700}.dashboard-banner-row span{white-space:nowrap}.dashboard-banner-empty{padding:18px 0 4px;font-size:13px}.dashboard-banner-empty p{margin:8px 0}
      /* AI작성: 회차 현황 제목에 민트색 포인트를 적용한다. */
      .dashboard-banner-heading h2{display:flex;align-items:center;gap:8px;color:#263d2e}.dashboard-banner-heading h2::before{content:"✦";color:#00a953;font-size:17px}.dashboard-banner-heading a{padding:7px 9px;border-radius:9px;background:#f1faf4}
      /* AI작성: 작업 진행률과 남은 기간을 한 배지에 표시한다. */
      .dashboard-banner-row strong{color:#263d2e}.dashboard-banner-row span:nth-child(2){padding:4px 9px;border-radius:999px;background:#e5f9ec;color:#087744;font-weight:700}.dashboard-banner-row span.deadline-today:nth-child(2){background:#fff3d6;color:#805500}.dashboard-banner-row span.deadline-overdue:nth-child(2){background:#ffeaee;color:#a52342}.dashboard-banner-row span.deadline-unset:nth-child(2){background:#edf2ee;color:#64776b}
      /* AI작성: 이미지 비율을 유지하며 캐릭터 영역의 위아래를 채운다. */
      .dashboard-character-area{position:relative;min-width:0;min-height:360px;margin:-16px -16px -16px 0;display:flex;flex-direction:column;justify-content:flex-end;align-items:flex-end;padding:16px}
      /* AI작성: 이미지의 비율과 전체 높이를 유지하며 배너 오른쪽에 맞춘다. */
      .dashboard-character-area img{position:absolute;top:0;right:-24px;bottom:0;left:auto;display:block;width:calc(100% + 24px);height:100%;max-width:none;max-height:none;object-fit:contain;object-position:right center}
      @media(max-width:600px){.dashboard-character-area img{right:-20px;width:calc(100% + 20px)}}
      /* AI작성: 캐릭터 대사를 넓은 말풍선에 표시하고 이름표 공간을 확보한다. */
      .dashboard-top .dashboard-character-area .hero-dialogue{position:relative;flex:none;align-self:flex-end;width:100%;overflow-wrap:anywhere;display:block;margin-top:16px;padding:30px 18px 24px;border:2px solid #79dea2;border-radius:12px;background:rgba(16,43,30,.94);box-shadow:0 5px 18px #173b2933;color:#fff}
      /* AI작성: 캐릭터 한마디 창 오른쪽 아래에 흰색 역삼각형을 표시한다. */
      .dashboard-top .dashboard-character-area .hero-dialogue::after{content:"▼";position:absolute;right:12px;bottom:7px;color:#fff;font-size:10px;line-height:1}
      /* AI작성: 대사창의 진행 표시를 부드럽게 깜빡이며 움직임 최소화 설정을 존중한다. */
      .dashboard-top .dashboard-character-area .hero-dialogue::after{animation:dashboard-dialogue-blink 1.2s ease-in-out infinite}
      @keyframes dashboard-dialogue-blink{0%,100%{opacity:1}50%{opacity:.2}}
      @media(prefers-reduced-motion:reduce){.dashboard-top .dashboard-character-area .hero-dialogue::after{animation:none}}
      .dashboard-top .dashboard-character-area .hero-name{position:absolute;left:14px;top:0;transform:translateY(-50%);padding:5px 14px;border:2px solid #79dea2;border-radius:8px;background:#173c29;color:#fff;font-size:18px;white-space:normal;overflow-wrap:anywhere}
      .dashboard-top .dashboard-character-area .hero-dialogue p{color:#fff;font-size:16px;line-height:1.5}
      @media(max-width:600px){.dashboard-top .dashboard-profile{padding:12px}.dashboard-top .dashboard-avatar{width:60px;height:60px}.dashboard-top .dashboard-hero.has-character{grid-template-columns:minmax(0,1fr);min-height:0}.dashboard-character-area{min-height:260px;margin:0 -16px -16px}.dashboard-main .dashboard-summary div{gap:3px;font-size:11px}.dashboard-main .dashboard-summary svg{width:16px;height:16px}.dashboard-main .dashboard-summary b{padding:3px 5px;font-size:12px}.dashboard-banner-row{gap:6px;font-size:12px}}
      /* AI작성: 회차 현황 왼쪽과 캐릭터 영역 오른쪽에 배너 여백을 둔다. */
      .dashboard-top .dashboard-hero.has-character{padding-left:24px;padding-right:24px}.dashboard-character-area{margin-right:0}
      @media(max-width:600px){.dashboard-top .dashboard-hero.has-character{padding-left:20px;padding-right:20px}.dashboard-character-area{margin-right:0;margin-left:0}}
      /* AI작성: 캐릭터 배너 아래에 프로필과 작업 요약을 하나의 카드로 배치한다. */
      .dashboard-top .dashboard-hero{order:-1}.dashboard-top .dashboard-profile{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:14px}.dashboard-top .dashboard-profile-info{min-width:0}.dashboard-top .dashboard-summary{grid-column:1 / -1;width:100%;margin:0;padding:14px 0 0;border:0;border-top:1px solid var(--studio-border);border-radius:0;box-shadow:none;background:transparent}
      /* AI작성: 넓은 화면에서도 프로필 아래에 작업 요약을 두 번째 줄로 표시한다. */
      /* AI작성: 프로필 사진과 작업실 텍스트 사이에 여유를 둔다. */
      .dashboard-top .dashboard-profile-info{gap:20px}
      @media(max-width:600px){.dashboard-top .dashboard-profile-info{gap:14px}}
    `}</style>
    <div className="dashboard-top">
      {/* AI작성: 실제 프로필과 설정 화면 링크를 가로형 프로필 바에 표시한다. */}
      <header className="card dashboard-profile"><div className="dashboard-profile-info">{avatar?.url ? <img className="dashboard-avatar" style={{ objectFit: "cover" }} src={avatar.url} alt="" /> : <span className="dashboard-avatar dashboard-default-avatar" role="img" aria-label="기본 프로필"><UserRound size={36} strokeWidth={1.8} aria-hidden="true" /></span>}<div className="dashboard-profile-text"><h1>{studioTitle}</h1>{profile?.statusMessage && <p className="dashboard-profile-message">{profile.statusMessage}</p>}</div></div><Link className="dashboard-outline" to="/settings">프로필 편집</Link>{!loading && !error && view && <section className="dashboard-summary" aria-label="회차 요약"><div><Pencil aria-hidden="true" size={21} strokeWidth={2} color="#087744" /> 작업 중 <b>{view.inProgress}</b></div><div><AlarmClock aria-hidden="true" size={21} strokeWidth={2} color="#b98125" /> 마감 임박 <b>{soon}</b></div><div><CalendarClock aria-hidden="true" size={21} strokeWidth={2} color="#c15470" /> 지연 <b>{view.late}</b></div><div><CircleCheck aria-hidden="true" size={21} strokeWidth={2} color="#7955a3" /> 완료 <b>{completed}</b></div></section>}</header>
      {/* AI작성: 캐릭터 화면에는 이름과 한마디만 표시한다. */}
      {/* AI작성: 캐릭터 사진이 없어도 같은 배너와 회차 현황을 표시한다. */}
      {!loading && !error && view && <section className="dashboard-hero has-character" style={{ backgroundImage: `url(${defaultBackground})` }} aria-label="캐릭터와 회차 작업 현황"><div className="dashboard-banner-list"><div className="dashboard-banner-heading"><h2>{view.workspaceName} 작업 현황</h2><Link to="/episodes">전체 보기 ›</Link></div>{active.length ? <div>{active.slice(0, 7).map(item => <div className="dashboard-banner-row" key={item.episodeId}><strong>{item.episodeLabel}</strong><span className={item.dDay === null ? "deadline-unset" : item.dDay > 0 ? "deadline-upcoming" : item.dDay === 0 ? "deadline-today" : "deadline-overdue"}>{item.isCompleted ? "완료 · 100%" : `${item.stage} · ${item.progress}%`} · {item.dDay === null ? "마감일 미정" : formatDDay(item.dDay)}</span></div>)}</div> : <div className="dashboard-banner-empty"><strong>{view.items.length ? "진행 중인 회차가 없어요" : "아직 등록된 회차가 없어요"}</strong><p>{view.items.length ? "회차 관리에서 작업 현황을 확인해 보세요." : "첫 회차를 등록하고 작업을 시작해 보세요."}</p><Link to={view.items.length ? "/episodes" : "/episodes/create"}>{view.items.length ? "회차 관리로 이동" : "첫 회차 등록"} ›</Link></div>}</div><div className="dashboard-character-area">{characterUrl && <img className={!profile.hasCharacterImage ? "dashboard-default-character" : undefined} src={characterUrl} alt="" />}{profile && <div className="hero-dialogue"><span className="hero-name">✦ {characterName}</span><div className="hero-dialogue-content"><p>{characterDialogue}</p></div></div>}</div></section>}
    </div>
    {(profileError || avatar?.error || character?.error) && <p role="status">작업실 프로필 일부를 불러오지 못했습니다.</p>}
    {loading ? <p role="status">작업실을 불러오는 중입니다.</p> : error ? <p role="alert">{error} <button onClick={load}>다시 시도</button></p> : null}
  </main></div>;
}
