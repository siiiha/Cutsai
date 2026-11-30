import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import client from "../api/client.js";
import { buildDashboard, formatDDay } from "./dashboardModel.js";
import { useAuthStore } from "../stores/useAuthStore.js";

// AI작성: 마감 상태와 작업 단계에 맞는 기본 안내 대사를 선택한다.
function workMessage(item) {
  if (!item) return "첫 회차를 등록하고 함께 시작해 볼까요?";
  if (item.status === "지연") return "마감이 지났어요. 지금 작업을 확인해 볼까요?";
  if (item.dDay !== null && item.dDay <= 2 && item.stage === "선화") return "작가님, 저 아직 흑백인데요?";
  if (item.dDay !== null && item.dDay <= 2) return "마감이 가까워요. 조금만 더 힘내요!";
  if (item.dDay === null) return "마감일을 정하면 일정을 더 쉽게 관리할 수 있어요.";
  return "오늘도 한 장씩, 함께 작업해요!";
}

// AI작성: 회원의 최신 회차 목록과 대시보드 요약을 함께 표시한다.
export default function Dashboard() {
  const nickname = useAuthStore(state => state.member?.nickname);
  const [view, setView] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // AI작성: 두 조회가 모두 성공한 경우에만 같은 목록에서 집계를 생성한다.
  async function load() {
    setLoading(true); setError("");
    try {
      const [summaryResponse, episodeResponse] = await Promise.all([client.get("/dashboard"), client.get("/episodes")]);
      setView(buildDashboard(episodeResponse.data.data.items, summaryResponse.data.data));
    } catch {
      setError("대시보드를 불러오지 못했습니다. 다시 시도해 주세요.");
    } finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  // AI작성: 완료되지 않은 회차 중 마감이 지난 회차와 예정된 회차를 구분한다.
  const active = view?.items.filter(item => !item.isCompleted) || [];
  const upcoming = active.find(item => item.dDay !== null && item.dDay >= 0);
  const overdue = active.find(item => item.dDay !== null && item.dDay < 0);
  const featured = overdue || upcoming || active[0];
  const soonCount = active.filter(item => item.dDay !== null && item.dDay >= 0 && item.dDay <= 2).length;

  return <div className="workspace"><main className="main">
    {/* AI작성: 작업실 안내와 계정 설정으로 이동하는 영역을 표시한다. */}
    <header className="card" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap", padding: "18px 24px", marginBottom: 14 }}><div style={{ display: "flex", alignItems: "center", gap: 18, minWidth: 0 }}><span aria-label="기본 프로필" role="img" style={{ width: 72, height: 72, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: 14, background: "#E8F9EF", color: "#006B3A", fontSize: 30 }}>♙</span><div><h1>{nickname ? `${nickname}의 작업실` : "내 작업실"}</h1><p style={{ marginTop: 5 }}>오늘도 나만의 작업을 이어가요.</p></div></div><Link to="/settings" style={{ color: "#006B3A", textDecoration: "none", border: "1px solid #006B3A", borderRadius: 8, padding: "9px 14px", fontWeight: 700 }}>프로필 편집</Link></header>
    {loading ? <p role="status">불러오는 중입니다.</p> : error ? <p role="alert">{error} <button onClick={load}>다시 시도</button></p> : view && <>
      {/* AI작성: 참고 시안처럼 주요 작업을 먼저 보여주고 회차 관리로 연결한다. */}
      <section style={{ minHeight: 300, borderRadius: 14, background: "linear-gradient(125deg, #E8F9EF, #d4f2df)", border: "1px solid #E0E7E2", padding: "28px", marginBottom: 14, display: "flex", flexWrap: "wrap", gap: 20 }}>
        <div style={{ flex: "3 1 360px", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 35 }}><div>{featured ? <><span className={`badge ${featured.status === "지연" ? "late" : featured.status === "마감 임박" || featured.status === "오늘 마감" ? "soon" : ""}`} style={{ fontSize: 14 }}>{formatDDay(featured.dDay)}</span><span style={{ display: "inline-block", marginLeft: 10, color: "#006B3A", fontWeight: 700 }}>{featured.episodeLabel} · {featured.stage}</span></> : <span className="badge">내 작업실</span>}</div>
        <div style={{ background: "#14241C", border: "1px solid #00DC64", borderRadius: 12, padding: "20px 24px" }}><span style={{ color: "#00DC64", fontSize: 13, fontWeight: 700 }}>✦ 작업 메이트</span><p style={{ color: "#FFFFFF", fontSize: 19, fontWeight: 700, margin: "10px 0 18px" }}>{workMessage(featured)}</p><div style={{ textAlign: "right" }}><Link to="/episodes/create" state={featured ? { episode: featured } : undefined} className="primary" style={{ display: "inline-block", borderRadius: 8, padding: "10px 16px", textDecoration: "none", fontWeight: 700 }}>{featured ? "이어서 작업 →" : "회차 등록 →"}</Link></div></div></div>
        {/* AI작성: 캐릭터 이미지가 연결되기 전에는 장식 영역만 표시한다. */}
        <div aria-hidden="true" style={{ flex: "2 1 180px", minHeight: 110, display: "grid", placeItems: "center", color: "#B3DCC1", fontSize: 64 }}>✦</div>
      </section>
      {/* AI작성: 세 가지 작업 현황을 한 줄의 요약 영역에 표시한다. */}
      <section className="card" aria-label="회차 요약" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, padding: "16px 20px", marginBottom: 24 }}>{[{ title: "작업 중", value: view.inProgress, color: "#006B3A", background: "#E8F9EF" }, { title: "마감 임박", value: soonCount, color: "#805100", background: "#FFF3D6" }, { title: "지연", value: view.late, color: "#A6253B", background: "#FFE8EB" }].map(stat => <div key={stat.title} style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 10 }}><span style={{ fontWeight: 700 }}>{stat.title}</span><span style={{ background: stat.background, color: stat.color, borderRadius: 8, padding: "3px 10px", fontSize: 16, fontWeight: 700 }}>{stat.value}</span></div>)}</section>
      {/* AI작성: 작업 중인 회차만 간단히 보여주고 전체 목록으로 연결한다. */}
      <div className="card" style={{ padding: "20px 22px" }}><div className="row spread" style={{ marginBottom: 14 }}><h2 style={{ margin: 0 }}>회차 작업 현황</h2><Link to="/episodes" style={{ color: "#006B3A", fontSize: 13, fontWeight: 700, textDecoration: "none" }}>전체 보기 →</Link></div>
      <div className="table" style={{ overflowX: "auto" }}><table style={{ minWidth: 620 }}><thead><tr><th>회차명</th><th>작업 단계</th><th>마감일</th><th>진행률</th><th>상태</th></tr></thead><tbody>
        {active.slice(0, 5).map(item => { const progress = Number.isFinite(item.progress) ? Math.max(0, Math.min(100, item.progress)) : null; return <tr key={item.episodeId}><td>{item.episodeLabel}</td><td>{item.stage}</td><td>{item.dueDate || "미정"}</td><td style={{ whiteSpace: "nowrap" }}>{progress === null ? "—" : <><span className="meter"><i style={{ width: `${progress}%` }} /></span>{progress}%</>}</td><td><span className={`badge ${item.status === "지연" ? "late" : item.status === "마감 임박" || item.status === "오늘 마감" ? "soon" : ""}`}>{item.status}</span></td></tr>; })}
      </tbody></table>{!active.length && <div style={{ textAlign: "center", padding: "46px 20px" }}><p style={{ margin: 0, fontWeight: 700, color: "#151A17" }}>{view.items.length ? "진행 중인 회차가 없어요" : "아직 등록된 회차가 없어요"}</p><p style={{ fontSize: 13, margin: "8px 0 16px" }}>{view.items.length ? "회차 관리에서 작업 현황을 확인해 보세요." : "첫 회차를 등록하고 작업을 시작해 보세요."}</p><Link to="/episodes" style={{ color: "#006B3A", fontWeight: 700, fontSize: 13 }}>{view.items.length ? "회차 관리로 이동 →" : "회차 등록하러 가기 →"}</Link></div>}</div></div>
    </>}
  </main></div>;
}
