import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Clapperboard } from "lucide-react";
import client from "../api/client.js";
import EpisodeCreate from "./EpisodeCreatePage.jsx";
import EpisodeDelete from "./EpisodeDeletePage.jsx";

const stages = ["콘티", "선화", "채색", "후보정", "편집"];

// AI작성: 선택한 단계까지 완료 표시하고 다음 작업 단계로 진행한다.
function StageProgress({ item, onChange }) {
  const current = stages.indexOf(item.stage);
  return <div role="group" aria-label={`${item.episodeLabel} 작업 단계`} style={{ display: "flex", minWidth: 240, maxWidth: 360, margin: "0 auto" }}>{stages.map((stage, index) => {
    const done = item.isCompleted || index < current;
    const selected = !item.isCompleted && index === current;
    return <div key={stage} style={{ position: "relative", flex: 1, textAlign: "center" }}>{index > 0 && <span aria-hidden="true" style={{ position: "absolute", top: 7, right: "50%", width: "100%", height: 2, background: done || selected ? "#00DC64" : "#E0E7E2" }} />}<button type="button" aria-label={`${stage}까지 완료`} aria-pressed={done} onClick={() => onChange(item, index)} style={{ position: "relative", display: "inline-grid", placeItems: "center", width: 16, height: 16, padding: 0, border: `1.5px solid ${done || selected ? "#00B858" : "#B8C4BC"}`, borderRadius: "50%", background: done ? "#00B858" : "#fff", color: "white", fontSize: 10, lineHeight: 1, cursor: "pointer" }}>{done ? "✓" : ""}</button><span style={{ display: "block", marginTop: 3, color: selected ? "#006B3A" : "#58635D", fontSize: 11, fontWeight: selected ? 700 : 400, whiteSpace: "nowrap" }}>{stage}</span></div>;
  })}</div>;
}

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
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  // AI작성: 입력 중인 검색어와 실제 적용된 검색어를 구분한다.
  const [searchInput, setSearchInput] = useState("");
  const [filter, setFilter] = useState("전체");
  // AI작성: 완료 여부별 회차 목록을 선택한다.
  const [statusFilter, setStatusFilter] = useState("전체");
  // AI작성: 회차 목록을 한 페이지에 10개씩 표시한다.
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [search, filter, statusFilter]);
  const [modal, setModal] = useState(initialMode || "");
  const [selected, setSelected] = useState(location.state?.episode || null);
  const [saving, setSaving] = useState(false);
  // AI작성: 전체 완료 및 일괄 삭제 요청 중 중복 실행을 막는다.
  const [bulkSaving, setBulkSaving] = useState(false);
  // AI작성: 목록에서 수정 중인 회차명과 저장 상태를 관리한다. 입력란 높이는 표 행이 늘어나지 않도록 제한한다.
  const [editingId, setEditingId] = useState(null);
  const [editingLabel, setEditingLabel] = useState("");
  const [labelSaving, setLabelSaving] = useState(false);
  // AI??: ???? ?? ?? ???? ????.
  const [editingDateId, setEditingDateId] = useState(null);
  const [editingDate, setEditingDate] = useState("");
  const [dateSaving, setDateSaving] = useState(false);

  // AI작성: 서버 목록을 다시 불러와 성공한 변경을 반영한다.
  async function load() {
    setLoading(true); setError(""); setLoadError(false);
    try { setItems((await client.get("/episodes")).data.data.items); }
    catch { setLoadError(true); setError("회차 목록을 불러오지 못했습니다. 다시 시도해 주세요."); }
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
  // AI작성: 필터와 관계없이 전체 회차의 완료 상태를 일괄 변경한다.
  async function toggleAll() {
    const target = !items.every(item => item.isCompleted);
    const targets = items.filter(item => !!item.isCompleted !== target);
    setBulkSaving(true); setError("");
    let failed = 0;
    for (const item of targets) {
      try { await client.patch(`/episodes/${item.episodeId}/completion`, { isCompleted: target }); }
      catch { failed += 1; }
    }
    await load();
    if (failed) setError(`${failed}개 회차의 완료 상태를 변경하지 못했습니다. 다시 시도해 주세요.`);
    setBulkSaving(false);
  }
  // AI작성: 사용자가 확인한 완료 회차만 일괄 삭제한다.
  async function removeCompleted() {
    const targets = items.filter(item => item.isCompleted);
    if (!targets.length || !window.confirm(`완료된 회차 ${targets.length}개를 모두 삭제하시겠습니까?`)) return;
    setBulkSaving(true); setError("");
    let failed = 0;
    for (const item of targets) {
      try { await client.delete(`/episodes/${item.episodeId}`); }
      catch { failed += 1; }
    }
    await load();
    if (failed) setError(`${failed}개 회차를 삭제하지 못했습니다. 다시 시도해 주세요.`);
    setBulkSaving(false);
  }
  // AI작성: 선택한 단계 다음을 현재 작업으로 저장하고 편집 완료 시 회차를 완료한다.
  async function changeStage(item, index) {
    const finished = index === stages.length - 1;
    const stage = finished ? stages[index] : stages[index + 1];
    if (stage === item.stage && !!item.isCompleted === finished) return;
    try {
      if (stage !== item.stage) await client.patch(`/episodes/${item.episodeId}`, { episodeLabel: item.episodeLabel, stage, dueDate: item.dueDate || null });
      if (!!item.isCompleted !== finished) await client.patch(`/episodes/${item.episodeId}/completion`, { isCompleted: finished });
      await load();
    } catch { await load(); setError("작업 단계를 변경하지 못했습니다. 다시 시도해 주세요."); }
  }
  // AI작성: 회차명을 검증한 뒤 기존 수정 API로 저장한다.
  async function saveLabel(item) {
    const label = editingLabel.trim();
    if (!label || label.length > 30) { setError("회차명은 1~30자로 입력해 주세요."); return; }
    if (label === item.episodeLabel) { setEditingId(null); return; }
    setLabelSaving(true); setError("");
    try { await client.patch(`/episodes/${item.episodeId}`, { episodeLabel: label, stage: item.stage, dueDate: item.dueDate || null }); setEditingId(null); await load(); }
    catch (e) { setError(e.response?.status === 409 ? "이미 존재하는 회차명입니다." : "회차명을 변경하지 못했습니다. 다시 시도해 주세요."); }
    finally { setLabelSaving(false); }
  }
  // AI작성: 선택한 마감일을 저장하고 목록을 갱신한다.
  async function saveDate(item, date) {
    setDateSaving(true); setError("");
    try { await client.patch(`/episodes/${item.episodeId}`, { episodeLabel: item.episodeLabel, stage: item.stage, dueDate: date || null }); setEditingDateId(null); await load(); }
    catch { setError("마감일을 변경하지 못했습니다. 다시 시도해 주세요."); }
    finally { setDateSaving(false); }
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
  // AI작성: 미완료 회차를 먼저 표시하고 각 그룹을 등록 순서대로 정렬한다.
  const shown = items.filter(item => item.episodeLabel.includes(search) && (filter === "전체" || item.stage === filter) && (statusFilter === "전체" || (statusFilter === "완료" ? item.isCompleted : !item.isCompleted)))
    .sort((a, b) => Number(!!a.isCompleted) - Number(!!b.isCompleted) || Number(a.episodeId) - Number(b.episodeId));
  const totalPages = Math.max(1, Math.ceil(shown.length / 10));
  const currentPage = Math.min(page, totalPages);
  const pageItems = shown.slice((currentPage - 1) * 10, currentPage * 10);
  const completedCount = items.filter(item => item.isCompleted).length;
  // AI작성: 페이지 번호를 다섯 개씩 묶어 이전·다음 묶음으로 이동한다.
  const firstPage = Math.floor((currentPage - 1) / 5) * 5 + 1;
  useEffect(() => { setPage(currentPage); }, [currentPage]);
  // AI작성: 작업 화면 공통 여백을 사용해 다른 메뉴와 제목 위치를 맞춘다.
  return <div className="workspace episode-workspace" onClick={event => event.stopPropagation()}><main className="main" style={{ maxWidth: 1120 }}>
    {/* AI작성: 회차 관리 제목에 클랩보드 아이콘과 민트색 포인트를 더한다. */}
    <div className="episode-heading"><header className="head"><h1 className="episode-title"><Clapperboard aria-hidden="true" className="episode-title-icon" strokeWidth={1.8} /><span>회차 관리</span></h1><p>작업 단계와 마감일을 관리하세요.</p></header><button type="button" className="primary episode-add" onClick={() => { setSelected(null); setModal("create"); }}>＋ 회차 추가</button></div>
    {/* AI작성: 완료 상태 탭과 검색을 제목 아래에 두고 기존 단계 필터와 일괄 관리도 제공한다. */}
    <div className="episode-toolbar"><div className="episode-filters"><div role="group" aria-label="완료 상태 필터" className="episode-tabs">{["전체", "작업 중", "완료"].map(status => <button key={status} type="button" aria-pressed={statusFilter === status} onClick={() => setStatusFilter(status)}>{status}</button>)}</div><form onSubmit={e => { e.preventDefault(); setSearch(searchInput.trim()); }} className="episode-search"><input aria-label="회차명 검색" value={searchInput} onChange={e => setSearchInput(e.target.value)} placeholder="회차 검색" /><button type="submit">검색</button></form><select aria-label="작업 단계 필터" value={filter} onChange={e => setFilter(e.target.value)}><option value="전체">모든 단계</option>{stages.map(stage => <option key={stage} value={stage}>{stage}</option>)}</select></div><div className="episode-bulk"><button type="button" onClick={toggleAll} disabled={bulkSaving || loading || loadError || !items.length}>{items.length > 0 && items.every(item => item.isCompleted) ? "전체 완료 해제" : "전체 완료"}</button><button type="button" className="episode-bulk-delete" onClick={removeCompleted} disabled={bulkSaving || loading || loadError || !items.some(item => item.isCompleted)}>완료 회차 삭제 ({completedCount})</button></div></div>
    {error && <p role="alert">{error} <button onClick={load}>다시 시도</button></p>}
    {/* AI작성: 회차 목록 행의 상하 여백을 줄여 간결하게 표시한다. */}
    <style>{`.episode-list-table tbody td { padding-top: 8px; padding-bottom: 8px; } .episode-list-table th:nth-child(4), .episode-list-table td:nth-child(4), .episode-list-table th:nth-child(5), .episode-list-table td:nth-child(5), .episode-list-table th:nth-child(7), .episode-list-table td:nth-child(7), .episode-list-table th:nth-child(8), .episode-list-table td:nth-child(8) { text-align: center; vertical-align: middle; } .episode-editable { cursor: pointer; position: relative; } .episode-editable::after { content: "✎"; position: absolute; left: calc(100% + 5px); top: 50%; transform: translateY(-50%); color: #006B3A; opacity: 0; transition: opacity 0.15s; } .episode-editable:hover::after { opacity: 1; } .episode-scroll-hint { display: none; } @media (max-width: 1100px) { .episode-scroll-hint { display: block; } }`}</style>
    {/* AI작성: 기존 조작을 유지하면서 작업실과 같은 민트색 카드와 간격을 적용한다. */}
    <style>{`
      .episode-workspace{padding-top:36px;background:var(--studio-bg)}
      .episode-heading{display:flex;align-items:center;justify-content:space-between;gap:20px;margin-bottom:26px}.episode-heading .head{margin:0}.episode-add{height:40px;padding:0 18px;cursor:pointer}
      .episode-workspace .head h1{font-size:38px;font-weight:800;letter-spacing:-1.2px;line-height:1.15}
      .episode-title{display:flex;align-items:center;gap:12px}.episode-title-icon{width:42px;height:42px;flex:none;color:#18372a}.episode-title span{position:relative}.episode-title span::after{content:"";position:absolute;left:1px;bottom:-6px;width:65%;height:3px;border-radius:3px;background:var(--studio-mint);transform:rotate(-2deg)}
      .episode-workspace .head p{font-size:13px;color:#718379}
      .episode-workspace .primary{border-radius:10px}
      .episode-toolbar,.episode-filters,.episode-bulk{display:flex;align-items:center;flex-wrap:wrap;gap:8px}.episode-toolbar{justify-content:space-between;gap:12px;margin-bottom:18px}.episode-filters{flex:1 1 auto}.episode-tabs{display:flex;padding:3px;border:1px solid var(--studio-border);border-radius:10px;background:#fff}.episode-tabs button{min-width:66px;height:32px;padding:0 10px;border:0;border-radius:7px;background:transparent;color:#607167;font-size:13px}.episode-tabs button[aria-pressed="true"]{background:#c8f5d8;color:#075a32}
      .episode-search{display:flex;gap:6px}.episode-search input{width:165px;max-width:100%;border-color:var(--studio-border);border-radius:8px}.episode-search button,.episode-bulk button,.episode-filters select{height:38px;border:1px solid var(--studio-border);border-radius:8px;background:#fff;color:#405448;font:inherit;font-size:13px}.episode-filters select{padding:0 10px}.episode-bulk .episode-bulk-delete{background:#fff5f7;color:#a93852}
      .episode-toolbar button{cursor:pointer}.episode-toolbar button:disabled{opacity:.5;cursor:not-allowed}
      .episode-table-card{border-color:var(--studio-border);border-radius:14px;box-shadow:0 4px 18px #315c4010}
      .episode-list-table th{background:#e9f8ee;color:#52705d;font-size:13px}
      .episode-list-table tbody td{padding-top:12px;padding-bottom:12px;border-color:#edf3ef;font-size:13px}
      .episode-list-table td:first-child{font-weight:700}
      .episode-list-table tbody tr:hover{box-shadow:inset 0 0 0 9999px #3abf6509}
      @media(max-width:700px){.episode-workspace{padding:26px 16px 36px}.episode-workspace .head h1{font-size:30px}.episode-title-icon{width:34px;height:34px}.episode-filters{flex:1 1 100%}.episode-search{flex:1 1 180px}.episode-search input{width:100%}.episode-bulk{margin-left:0}}
    `}</style>
    {/* AI작성: 회차 목록의 제목과 내용을 열 가운데에 정렬한다. */}
    <p className="episode-scroll-hint" style={{ fontSize: 12, textAlign: "right", margin: "0 0 8px" }}>표를 좌우로 스크롤해 더 보기 ↔</p>
    {loading ? <p role="status">회차 목록을 불러오는 중입니다.</p> : !loadError && <div className="card table episode-table-card" style={{ overflowX: "auto" }}><table className="episode-list-table" style={{ textAlign: "center", tableLayout: "fixed", minWidth: 850 }}><colgroup><col style={{ width: "25%" }} /><col style={{ width: "37%" }} /><col style={{ width: "14%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /></colgroup><thead><tr><th>회차명</th><th>작업 단계</th><th>마감일</th><th>남은 기간</th><th>관리</th></tr></thead><tbody>
      {/* AI작성: 진행률과 상태를 시각적으로 구분하고 관리 동작을 메뉴에 모은다. */}
      {pageItems.map(item => { return <tr key={item.episodeId} style={item.isCompleted ? { background: "#f1f3f1", color: "#849088" } : undefined}><td><div style={{ display: "flex", alignItems: "center", justifyContent: "center", minWidth: 0, whiteSpace: "nowrap" }}>{editingId === item.episodeId ? <input autoFocus style={{ width: "100%", height: 30, padding: "0 4px", textAlign: "center" }} aria-label="회차명 수정" value={editingLabel} maxLength={30} disabled={labelSaving} onChange={e => setEditingLabel(e.target.value)} onKeyDown={e => { if (e.nativeEvent.isComposing) return; if (e.key === "Enter") saveLabel(item); if (e.key === "Escape") { setEditingId(null); setError(""); } }} onBlur={() => { if (!labelSaving) saveLabel(item); }} /> : <span className="episode-editable" style={{ display: "inline-block", maxWidth: "calc(100% - 20px)", whiteSpace: "nowrap", textDecoration: item.isCompleted ? "line-through" : "none", textDecorationColor: "#a8b2ab" }} title={`${item.episodeLabel} - 더블클릭하여 수정`} onDoubleClick={() => { setEditingId(item.episodeId); setEditingLabel(item.episodeLabel); setError(""); }}><span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>{item.episodeLabel}</span></span>}</div></td><td><StageProgress item={item} onChange={changeStage} /></td><td>{editingDateId === item.episodeId ? <input autoFocus type="date" aria-label="마감일 수정" value={editingDate} disabled={dateSaving} onChange={e => { setEditingDate(e.target.value); saveDate(item, e.target.value); }} onBlur={() => { if (!dateSaving) setEditingDateId(null); }} onKeyDown={e => { if (e.key === "Escape") setEditingDateId(null); }} style={{ width: "100%", minWidth: 0, padding: 2, height: 30, fontSize: 12 }} /> : <span className="episode-editable" title="더블클릭하여 마감일 수정" onDoubleClick={() => { setEditingDate(item.dueDate || ""); setEditingDateId(item.episodeId); }} style={{ cursor: "pointer" }}>{item.dueDate ? item.dueDate.replaceAll("-", ".") : "미정"}</span>}</td><td>{deadline(item).remaining}</td><td><button type="button" style={{ height: 30, padding: "0 12px", border: "1px solid #E0E7E2", borderRadius: 16, background: "#FFE8EB", color: "#A6253B", fontSize: 12, fontWeight: 600, cursor: "pointer" }} onClick={() => { setSelected(item); setModal("delete"); }}>삭제</button></td></tr>; })}
    </tbody></table>{/* AI작성: 빈 목록을 안내 문구와 충분한 여백으로 표시한다. */}
    {shown.length === 0 && <div style={{ textAlign: "center", padding: "56px 20px", color: "#58635D" }}><p style={{ margin: 0, fontWeight: 600, color: "#151A17" }}>{items.length ? "조건에 맞는 회차가 없어요" : "아직 등록된 회차가 없어요"}</p><p style={{ margin: "8px 0 0", fontSize: 14 }}>{items.length ? "검색어나 작업 단계를 바꿔 다시 확인해 보세요." : "첫 회차를 등록하고 작업을 시작해 보세요."}</p></div>}</div>}
    {/* AI작성: 검색 결과가 10개를 넘으면 페이지를 이동한다. */}
    {!loading && !loadError && totalPages > 1 && <nav aria-label="회차 목록 페이지" className="row" style={{ justifyContent: "center", marginTop: 20, gap: 4, flexWrap: "wrap" }}><button type="button" aria-label="이전 페이지 묶음" disabled={firstPage === 1} onClick={() => setPage(firstPage - 5)} style={{ border: 0, background: "transparent", color: firstPage === 1 ? "#bbc5bd" : "#58635D", cursor: firstPage === 1 ? "not-allowed" : "pointer", marginRight: 8 }}>‹ 이전</button>{Array.from({ length: Math.min(5, totalPages - firstPage + 1) }, (_, index) => firstPage + index).map(number => <button key={number} type="button" className={number === currentPage ? "primary" : ""} aria-current={number === currentPage ? "page" : undefined} onClick={() => setPage(number)} style={{ minWidth: 38, padding: "0 10px" }}>{number}</button>)}<button type="button" aria-label="다음 페이지 묶음" disabled={firstPage + 5 > totalPages} onClick={() => setPage(firstPage + 5)} style={{ border: 0, background: "transparent", color: firstPage + 5 > totalPages ? "#bbc5bd" : "#58635D", cursor: firstPage + 5 > totalPages ? "not-allowed" : "pointer", marginLeft: 8 }}>다음 ›</button></nav>}
    {modal === "create" && <EpisodeCreate episode={selected} onSave={save} onClose={close} saving={saving} />}
    {modal === "delete" && selected && <EpisodeDelete episode={selected} onDelete={remove} onClose={close} saving={saving} />}
  </main></div>;
}
