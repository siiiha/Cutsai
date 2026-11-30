import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import client from "../api/client.js";
import EpisodeCreate from "./EpisodeCreatePage.jsx";
import EpisodeDelete from "./EpisodeDeletePage.jsx";

const stages = ["콘티", "선화", "채색", "후보정", "편집"];

// AI작성: 마감일을 사용자의 현재 날짜와 비교해 남은 기간을 표시한다.
function deadline(item) {
  if (!item.dueDate) return { remaining: "—", status: item.isCompleted ? "완료" : "진행 중" };
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((Date.parse(`${item.dueDate}T00:00:00Z`) - today) / 86400000);
  const remaining = diff === 0 ? "D-day" : diff > 0 ? `D-${diff}` : `D+${-diff}`;
  return { remaining, status: item.isCompleted ? "완료" : diff < 0 ? "지연" : diff <= 2 ? "마감 임박" : "진행 중" };
}

// AI작성: 회원의 회차 목록과 등록·수정·완료·삭제 흐름을 연결한다.
export default function Episodes({ initialMode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  // AI작성: 입력 중인 검색어와 실제 적용된 검색어를 구분한다.
  const [searchInput, setSearchInput] = useState("");
  const [filter, setFilter] = useState("전체");
  const [modal, setModal] = useState(initialMode || "");
  const [selected, setSelected] = useState(location.state?.episode || null);
  const [saving, setSaving] = useState(false);

  // AI작성: 서버 목록을 다시 불러와 성공한 변경을 반영한다.
  async function load() {
    setLoading(true); setError("");
    try { setItems((await client.get("/episodes")).data.data.items); }
    catch { setError("회차 목록을 불러오지 못했습니다. 다시 시도해 주세요."); }
    finally { setLoading(false); }
  }
  useEffect(() => { load(); }, []);

  // AI작성: 저장 성공 후 목록을 새로 조회한다.
  async function save(values) {
    setSaving(true); setError("");
    try {
      if (selected) await client.patch(`/episodes/${selected.episodeId}`, values);
      else await client.post("/episodes", values);
      setModal(""); setSelected(null); await load();
      if (initialMode) navigate("/episodes", { replace: true });
    } catch (e) { throw e; }
    finally { setSaving(false); }
  }
  // AI작성: 선택된 회차의 완료 상태를 전환한다.
  async function toggle(item) {
    try { await client.patch(`/episodes/${item.episodeId}/completion`, { isCompleted: !item.isCompleted }); await load(); }
    catch { setError("완료 상태를 변경하지 못했습니다. 다시 시도해 주세요."); }
  }
  // AI작성: 사용자가 확인한 회차만 삭제한다.
  async function remove() {
    if (!selected) return;
    setSaving(true);
    try { await client.delete(`/episodes/${selected.episodeId}`); setModal(""); setSelected(null); await load(); if (initialMode) navigate("/episodes", { replace: true }); }
    catch { setError("회차를 삭제하지 못했습니다. 다시 시도해 주세요."); }
    finally { setSaving(false); }
  }
  // AI작성: 등록 또는 삭제 모달을 닫는다.
  function close() { setModal(""); setSelected(null); if (initialMode) navigate("/episodes"); }
  const shown = items.filter(item => item.episodeLabel.includes(search) && (filter === "전체" || item.stage === filter));
  return <div className="workspace" onClick={event => event.stopPropagation()}><main className="main">
    <div className="row spread"><header className="head"><h1>회차 관리</h1><p>작업 단계와 마감일을 관리하세요.</p></header><button className="primary" onClick={() => { setSelected(null); setModal("create"); }}>＋ 회차 등록</button></div>
    <div className="row"><input style={{ maxWidth: 250 }} value={searchInput} onChange={e => setSearchInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") setSearch(searchInput.trim()); }} placeholder="회차명 검색" /><button className="primary" onClick={() => setSearch(searchInput.trim())}>검색</button>{/* AI작성: 검색과 작업 단계 필터를 시각적으로 구분한다. */}<span aria-hidden="true" style={{ alignSelf: "center", width: 1, height: 24, backgroundColor: "#d5dfd8", margin: "0 6px" }} />{["전체", ...stages].map(stage => <button key={stage} className={stage === filter ? "soft" : ""} onClick={() => setFilter(stage)}>{stage}</button>)}</div><br />
    {error && <p role="alert">{error} <button onClick={load}>다시 시도</button></p>}
    {loading ? <p>불러오는 중입니다.</p> : <div className="card table"><table><thead><tr><th>회차명</th><th>작업 단계</th><th>마감일</th><th>남은 기간</th><th>진행률</th><th>상태</th><th>관리</th></tr></thead><tbody>
      {shown.map(item => <tr key={item.episodeId}><td>{item.episodeLabel}</td><td>{item.stage}</td><td>{item.dueDate || "마감일 미설정"}</td><td>{deadline(item).remaining}</td><td>{item.progress}%</td><td>{deadline(item).status} <button onClick={() => toggle(item)}>{item.isCompleted ? "완료 취소" : "완료하기"}</button></td><td><button onClick={() => { setSelected(item); setModal("create"); }}>수정</button><button onClick={() => { setSelected(item); setModal("delete"); }}>삭제</button></td></tr>)}
    </tbody></table>{/* AI작성: 빈 목록을 안내 문구와 충분한 여백으로 표시한다. */}
    {shown.length === 0 && <div style={{ textAlign: "center", padding: "56px 20px", color: "#6b7280" }}><p style={{ margin: 0, fontWeight: 600, color: "#374151" }}>{items.length ? "조건에 맞는 회차가 없어요" : "아직 등록된 회차가 없어요"}</p><p style={{ margin: "8px 0 0", fontSize: 14 }}>{items.length ? "검색어나 작업 단계를 바꿔 다시 확인해 보세요." : "첫 회차를 등록하고 작업을 시작해 보세요."}</p></div>}</div>}
    {modal === "create" && <EpisodeCreate episode={selected} onSave={save} onClose={close} saving={saving} />}
    {modal === "delete" && selected && <EpisodeDelete episode={selected} onDelete={remove} onClose={close} saving={saving} />}
  </main></div>;
}
