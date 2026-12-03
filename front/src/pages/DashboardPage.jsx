import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlarmClock, CalendarClock, Pencil } from "lucide-react";
import client from "../api/client.js";
import { getEpisodes } from "../api/episodeApi.js";
import { buildDashboard, formatDDay } from "./dashboardModel.js";
import { getStudioProfile } from "../api/studioProfileApi.js";
import { useStudioImage } from "./studioProfileImages.js";
import { useAuthStore } from "../stores/useAuthStore.js";

// AI작성: 회원의 회차와 마감 상태를 작업실에 표시한다.
export default function Dashboard() {
  const member = useAuthStore(state => state.member);
  const [profile, setProfile] = useState(null);
  const [profileError, setProfileError] = useState(false);
  const avatar = useStudioImage("AVATAR", profile?.hasAvatar);
  const character = useStudioImage("CHARACTER", profile?.hasCharacterImage);
  const nickname = profile?.nickname ?? member?.nickname;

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

  // AI작성: 기존 요약과 회차 목록을 함께 조회해 동일한 기준으로 집계한다.
  async function load() {
    setLoading(true); setError("");
    try {
      const [summary, episodes] = await Promise.all([client.get("/dashboard"), getEpisodes()]);
      setView(buildDashboard(episodes.data.data.items, summary.data.data));
    } catch { setError("작업실을 불러오지 못했습니다. 다시 시도해 주세요."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  const active = view?.items.filter(item => !item.isCompleted) || [];
  const featured = active.find(item => item.dDay !== null && item.dDay < 0) || active.find(item => item.dDay !== null && item.dDay >= 0) || active[0];
  const soon = active.filter(item => item.dDay !== null && item.dDay >= 0 && item.dDay <= 2).length;

  return <div className="workspace dashboard-workspace"><main className="main dashboard-main">
    {/* AI작성: 저장된 닉네임과 실제 설정 화면을 연결한다. */}
    <header className="card dashboard-profile"><div className="dashboard-profile-info">{avatar?.url ? <img className="dashboard-avatar" style={{ objectFit: "cover" }} src={avatar.url} alt="" /> : <span className="dashboard-avatar" aria-label="기본 프로필">✦</span>}<div><p className="dashboard-eyebrow">MY STUDIO</p><h1>{nickname ? `${nickname}의 작업실` : "내 작업실"}</h1><p>{profile?.statusMessage || "오늘도 나만의 작업을 이어가요."}</p></div></div><Link className="dashboard-outline" to="/settings">프로필 편집</Link></header>
    {(profileError || avatar?.error || character?.error) && <p role="status">작업실 프로필 일부를 불러오지 못했습니다.</p>}
    {loading ? <p role="status">작업실을 불러오는 중입니다.</p> : error ? <p role="alert">{error} <button onClick={load}>다시 시도</button></p> : view && <>
      {/* AI작성: 일러스트가 준비될 때까지 임시 배경 위에 실제 회차 정보를 표시한다. */}
      <section className="dashboard-hero" aria-label="이어 할 작업"><div className="hero-labels">{featured ? <><span className="hero-date">{formatDDay(featured.dDay)}</span><span className="hero-episode">{featured.episodeLabel} · {featured.stage}</span></> : <span className="hero-episode">새로운 이야기의 시작</span>}</div><div className="hero-art" aria-hidden="true">{character?.url ? <img src={character.url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} /> : <><span>✦</span><span>✧</span></>}</div><div className="hero-dialogue"><span className="hero-name">✦ {profile?.characterName || "루카"}</span><div className="hero-dialogue-content"><p>{profile?.characterDialogue || "작가님, 오늘도 함께 작업해요!"}</p><Link className="hero-action" to={featured ? "/episodes" : "/episodes/create"}>{featured ? "이어서 작업" : "첫 회차 등록"} <span aria-hidden="true">›</span></Link></div></div></section>
      {/* AI작성: 마감 임박은 오늘부터 이틀 이내의 미완료 회차를 포함한다. */}
      <section className="card dashboard-summary" aria-label="회차 요약" style={{ fontSize: 16 }}><div><Pencil aria-hidden="true" size={21} strokeWidth={2} color="#087744" /> 작업 중 <b>{view.inProgress}</b></div><div><AlarmClock aria-hidden="true" size={21} strokeWidth={2} color="#b98125" /> 마감 임박 <b>{soon}</b></div><div><CalendarClock aria-hidden="true" size={21} strokeWidth={2} color="#c15470" /> 지연 <b>{view.late}</b></div></section>
      <section className="card dashboard-list"><div className="dashboard-list-heading"><h2>▤ <span>회차 작업 현황</span></h2><Link to="/episodes">전체 보기 ›</Link></div><div className="dashboard-table-wrap"><table><thead><tr><th>회차명</th><th>작업 단계</th><th>마감일</th><th>상태</th></tr></thead><tbody>{active.slice(0, 5).map(item => <tr key={item.episodeId}><td>{item.episodeLabel}</td><td>{item.stage}</td><td>{item.dueDate || "미정"}</td><td><span className={`badge ${item.status === "지연" ? "late" : item.status === "마감 임박" || item.status === "오늘 마감" ? "soon" : ""}`}>{item.status}</span></td></tr>)}</tbody></table></div>{!active.length && <div className="dashboard-empty"><strong>{view.items.length ? "진행 중인 회차가 없어요" : "아직 등록된 회차가 없어요"}</strong><p>{view.items.length ? "회차 관리에서 작업 현황을 확인해 보세요." : "첫 회차를 등록하고 작업을 시작해 보세요."}</p><Link to={view.items.length ? "/episodes" : "/episodes/create"}>{view.items.length ? "회차 관리로 이동" : "첫 회차 등록"} ›</Link></div>}</section>
    </>}
  </main></div>;
}
