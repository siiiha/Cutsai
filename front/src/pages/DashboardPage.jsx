import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import client from "../api/client.js";

// AI작성: 회차 집계와 마감순 목록을 대시보드에 표시한다.
export default function Dashboard() {
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  // AI작성: 진입 및 재시도 때 최신 회차 요약을 불러온다.
  async function load() {
    setLoading(true); setError("");
    try { setDashboard((await client.get("/dashboard")).data.data); }
    catch { setError("대시보드를 불러오지 못했습니다."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);
  const items = dashboard?.upcomingEpisodes || [];
  const soon = items.filter(item => !item.isCompleted && item.dDay !== null && item.dDay >= 0 && item.dDay <= 2).length;
  const late = items.filter(item => !item.isCompleted && item.dDay !== null && item.dDay < 0).length;
  return <div className="workspace"><main className="main"><div className="row spread"><header className="head"><h1>대시보드</h1><p>회차의 작업 단계와 마감 일정을 확인하세요.</p></header></div>
    {loading ? <p>불러오는 중입니다.</p> : error ? <p role="alert">{error} <button onClick={load}>다시 시도</button></p> : <>
      <div className="stats"><div className="card stat">진행 중<b>{dashboard.inProgressCount}</b></div><div className="card stat">마감 임박<b>{soon}</b></div><div className="card stat">지연<b>{late}</b></div></div>
      <h2>회차 작업 현황</h2><div className="card table"><table><thead><tr><th>회차명</th><th>작업 단계</th><th>마감일</th><th>남은 기간</th><th>진행률</th><th>상태</th></tr></thead><tbody>
        {items.map(item => { const d = item.dDay; const remaining = d === null ? "마감일 미설정" : d === 0 ? "D-day" : d > 0 ? `D-${d}` : `D+${-d}`; const status = item.isCompleted ? "완료" : d === null ? "진행 중" : d < 0 ? "지연" : d <= 2 ? "마감 임박" : "진행 중"; return <tr key={item.episodeId}><td>{item.episodeLabel}</td><td>{item.stage}</td><td>{item.dueDate || "마감일 미설정"}</td><td>{remaining}</td><td>{item.progress}%</td><td><span className={`badge ${status === "지연" ? "late" : status === "마감 임박" ? "soon" : ""}`}>{status}</span></td></tr>; })}
      </tbody></table>{!items.length && <p>등록된 회차가 없습니다. <Link to="/episodes">회차 추가하기</Link></p>}</div>
    </>}
  </main></div>;
}
