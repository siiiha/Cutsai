import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import client from "../api/client.js";
import { buildDashboard, formatDDay } from "./dashboardModel.js";

// AI작성: 회원의 최신 회차 목록과 대시보드 요약을 함께 표시한다.
export default function Dashboard() {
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

  return <div className="workspace"><main className="main"><div className="row spread"><header className="head"><h1>대시보드</h1><p>회차의 작업 단계와 마감 일정을 확인하세요.</p></header></div>
    {loading ? <p role="status">불러오는 중입니다.</p> : error ? <p role="alert">{error} <button onClick={load}>다시 시도</button></p> : view && <>
      <div className="stats"><div className="card stat">진행 중<b>{view.inProgress}</b></div><div className="card stat">마감 임박<b>{view.soon}</b></div><div className="card stat">지연<b>{view.late}</b></div></div>
      <h2>회차 작업 현황</h2><div className="card table"><table><thead><tr><th>회차명</th><th>작업 단계</th><th>마감일</th><th>남은 기간</th><th>진행률</th><th>완료 상태</th><th>마감 상태</th></tr></thead><tbody>
        {view.items.map(item => <tr key={item.episodeId}><td>{item.episodeLabel}</td><td>{item.stage}</td><td>{item.dueDate || "마감일 미설정"}</td><td>{formatDDay(item.dDay)}</td><td>{item.progress}%</td><td>{item.isCompleted ? "완료" : "진행 중"}</td><td><span className={`badge ${item.status === "지연" ? "late" : item.status === "마감 임박" || item.status === "오늘 마감" ? "soon" : ""}`}>{item.status}</span></td></tr>)}
      </tbody></table>{!view.items.length && <p>등록된 회차가 없습니다. <Link to="/episodes">회차 추가하기</Link></p>}</div>
    </>}
  </main></div>;
}
