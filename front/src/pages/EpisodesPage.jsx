import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import client from "../api/client.js";
import EpisodeCreate from "./EpisodeCreatePage.jsx";
import EpisodeDelete from "./EpisodeDeletePage.jsx";

const stages = ["콘티", "선화", "채색", "후보정", "편집"];

// AI작성: 작업 단계 선택 목록을 화면 위에 표시해 표 경계에 잘리지 않게 한다.
function StageDropdown({ item, onChange }) {
  const [position, setPosition] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  useEffect(() => {
    if (!position) return;
    function closeOutside(event) { if (!triggerRef.current?.contains(event.target) && !menuRef.current?.contains(event.target)) setPosition(null); }
    function closeOnEscape(event) { if (event.key === "Escape") { setPosition(null); triggerRef.current?.focus(); } }
    function closeOnScroll() { setPosition(null); }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("scroll", closeOnScroll, true);
    window.addEventListener("resize", closeOnScroll);
    return () => { document.removeEventListener("pointerdown", closeOutside); document.removeEventListener("keydown", closeOnEscape); window.removeEventListener("scroll", closeOnScroll, true); window.removeEventListener("resize", closeOnScroll); };
  }, [position]);
  // AI작성: 버튼 위치를 기준으로 화면에 들어오는 방향으로 목록을 연다.
  function toggleMenu() {
    if (position) { setPosition(null); return; }
    const rect = triggerRef.current.getBoundingClientRect();
    setPosition({ left: rect.left, top: rect.bottom + 4, bottom: window.innerHeight - rect.top + 4, above: window.innerHeight - rect.bottom < 190 });
  }
  return <><button ref={triggerRef} type="button" aria-label={`${item.episodeLabel} 작업 단계`} aria-haspopup="true" aria-expanded={!!position} onClick={toggleMenu} style={{ position: "relative", width: 88, height: 32, padding: "0 22px", border: "1px solid #d9e9dc", borderRadius: 20, background: "#f1f8f2", color: "#35654c", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>{item.stage}<span aria-hidden="true" style={{ position: "absolute", right: 11, top: "40%", width: 7, height: 7, borderRight: "1.5px solid #6c9279", borderBottom: "1.5px solid #6c9279", transform: "rotate(45deg)" }} /></button>{position && createPortal(<div ref={menuRef} role="group" aria-label="작업 단계 선택" style={{ position: "fixed", zIndex: 1000, left: position.left, top: position.above ? "auto" : position.top, bottom: position.above ? position.bottom : "auto", width: 88, padding: 4, border: "1px solid #d9e9dc", borderRadius: 10, background: "white", boxShadow: "0 6px 18px #183b2720" }}>{stages.map(stage => <button key={stage} type="button" onClick={() => { setPosition(null); onChange(item, stage); triggerRef.current?.focus(); }} style={{ display: "block", width: "100%", height: 32, padding: 0, border: 0, borderRadius: 6, textAlign: "center", background: stage === item.stage ? "#eaf3ec" : "transparent", color: "#35654c", fontSize: 13, cursor: "pointer" }}>{stage}</button>)}</div>, document.body)}</>;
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
  const [search, setSearch] = useState("");
  // AI작성: 입력 중인 검색어와 실제 적용된 검색어를 구분한다.
  const [searchInput, setSearchInput] = useState("");
  const [filter, setFilter] = useState("전체");
  // AI작성: 회차 목록을 한 페이지에 10개씩 표시한다.
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [search, filter]);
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
  // AI작성: 목록에서 선택한 작업 단계를 저장하고 최신 목록을 불러온다.
  async function changeStage(item, stage) {
    if (stage === item.stage) return;
    try { await client.patch(`/episodes/${item.episodeId}`, { episodeLabel: item.episodeLabel, stage, dueDate: item.dueDate || null }); await load(); }
    catch { setError("작업 단계를 변경하지 못했습니다. 다시 시도해 주세요."); }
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
  const shown = items.filter(item => item.episodeLabel.includes(search) && (filter === "전체" || item.stage === filter))
    .sort((a, b) => Number(!!a.isCompleted) - Number(!!b.isCompleted) || Number(a.episodeId) - Number(b.episodeId));
  const totalPages = Math.max(1, Math.ceil(shown.length / 10));
  const currentPage = Math.min(page, totalPages);
  const pageItems = shown.slice((currentPage - 1) * 10, currentPage * 10);
  const completedCount = items.filter(item => item.isCompleted).length;
  // AI작성: 페이지 번호를 다섯 개씩 묶어 이전·다음 묶음으로 이동한다.
  const firstPage = Math.floor((currentPage - 1) / 5) * 5 + 1;
  useEffect(() => { setPage(currentPage); }, [currentPage]);
  // AI작성: 10개 행을 기준으로 화면 높이를 확보해 회차 수가 달라져도 제목 위치를 유지한다.
  return <div className="workspace" style={{ paddingTop: 64 }} onClick={event => event.stopPropagation()}><main className="main" style={{ minHeight: 760, position: "relative", top: 20 }}>
    <div className="row spread"><header className="head"><h1>회차 관리</h1><p>작업 단계와 마감일을 관리하세요.</p></header><button className="primary" onClick={() => { setSelected(null); setModal("create"); }}>＋ 회차 등록</button></div>
    {/* AI작성: 검색, 단계 필터와 전체 회차 관리 버튼을 한 줄에 배치한다. */}
    <div className="row" style={{ flexWrap: "wrap", marginBottom: 20 }}><input style={{ maxWidth: 250 }} value={searchInput} onChange={e => setSearchInput(e.target.value)} onKeyDown={e => { if (e.key === "Enter") setSearch(searchInput.trim()); }} placeholder="회차명 검색" /><button className="primary" onClick={() => setSearch(searchInput.trim())}>검색</button><span aria-hidden="true" style={{ alignSelf: "center", width: 1, height: 24, backgroundColor: "#d5dfd8", margin: "0 6px" }} />{["전체", ...stages].map(stage => <button key={stage} className={stage === filter ? "soft" : ""} onClick={() => setFilter(stage)}>{stage}</button>)}<span aria-hidden="true" style={{ alignSelf: "center", width: 1, height: 24, backgroundColor: "#d5dfd8", margin: "0 6px 0 auto" }} /><button type="button" onClick={toggleAll} disabled={bulkSaving || loading || !items.length}>{items.length > 0 && items.every(item => item.isCompleted) ? "전체 완료 해제" : "전체 완료"}</button><button type="button" onClick={removeCompleted} disabled={bulkSaving || loading || !items.some(item => item.isCompleted)} style={{ color: "#ad5a56", borderColor: "#efd9d7", background: "#fff8f7" }}>완료 회차 삭제 ({completedCount})</button></div>
    {error && <p role="alert">{error} <button onClick={load}>다시 시도</button></p>}
    {/* AI작성: 회차 목록 행의 상하 여백을 줄여 간결하게 표시한다. */}
    <style>{`.episode-list-table tbody td { padding-top: 8px; padding-bottom: 8px; } .episode-list-table th:nth-child(4), .episode-list-table td:nth-child(4), .episode-list-table th:nth-child(5), .episode-list-table td:nth-child(5), .episode-list-table th:nth-child(7), .episode-list-table td:nth-child(7), .episode-list-table th:nth-child(8), .episode-list-table td:nth-child(8) { text-align: center; vertical-align: middle; } .episode-editable { cursor: pointer; position: relative; } .episode-editable::after { content: "✎"; position: absolute; left: calc(100% + 5px); top: 50%; transform: translateY(-50%); color: #6c9279; opacity: 0; transition: opacity 0.15s; } .episode-editable:hover::after { opacity: 1; } .episode-scroll-hint { display: none; } @media (max-width: 1100px) { .episode-scroll-hint { display: block; } }`}</style>
    {/* AI작성: 회차 목록의 제목과 내용을 열 가운데에 정렬한다. */}
    <p className="episode-scroll-hint" style={{ fontSize: 12, textAlign: "right", margin: "0 0 8px" }}>표를 좌우로 스크롤해 더 보기 ↔</p>
    {loading ? <p>불러오는 중입니다.</p> : <div className="card table" style={{ overflowX: "auto" }}><table className="episode-list-table" style={{ textAlign: "center", tableLayout: "fixed", minWidth: 850 }}><colgroup><col style={{ width: "6%" }} /><col style={{ width: "24%" }} /><col style={{ width: "11%" }} /><col style={{ width: "12%" }} /><col style={{ width: "10%" }} /><col style={{ width: "15%" }} /><col style={{ width: "12%" }} /><col style={{ width: "10%" }} /></colgroup><thead><tr><th>완료</th><th>회차명</th><th>작업 단계</th><th>마감일</th><th>남은 기간</th><th>진행률</th><th>상태</th><th>관리</th></tr></thead><tbody>
      {/* AI작성: 진행률과 상태를 시각적으로 구분하고 관리 동작을 메뉴에 모은다. */}
      {pageItems.map(item => { const status = deadline(item).status; const progress = Math.max(0, Math.min(100, Number(item.progress) || 0)); return <tr key={item.episodeId} style={item.isCompleted ? { background: "#f1f3f1", color: "#849088" } : undefined}><td><button type="button" role="checkbox" aria-label={`${item.episodeLabel} 완료`} aria-checked={!!item.isCompleted} onClick={() => toggle(item)} style={{ flexShrink: 0, width: 22, height: 22, padding: 0, verticalAlign: "middle", borderRadius: 7, border: `1.5px solid ${item.isCompleted ? "#448263" : "#b8d2c0"}`, background: item.isCompleted ? "#448263" : "#f4faf5", color: "white", lineHeight: "19px", cursor: "pointer" }}>{item.isCompleted ? "✓" : ""}</button></td><td><div style={{ display: "flex", alignItems: "center", justifyContent: "center", minWidth: 0, whiteSpace: "nowrap" }}>{editingId === item.episodeId ? <input autoFocus style={{ width: "100%", height: 30, padding: "0 4px", textAlign: "center" }} aria-label="회차명 수정" value={editingLabel} maxLength={30} disabled={labelSaving} onChange={e => setEditingLabel(e.target.value)} onKeyDown={e => { if (e.nativeEvent.isComposing) return; if (e.key === "Enter") saveLabel(item); if (e.key === "Escape") { setEditingId(null); setError(""); } }} onBlur={() => { if (!labelSaving) saveLabel(item); }} /> : <span className="episode-editable" style={{ display: "inline-block", maxWidth: "calc(100% - 20px)", whiteSpace: "nowrap", textDecoration: item.isCompleted ? "line-through" : "none", textDecorationColor: "#a8b2ab" }} title={`${item.episodeLabel} - 더블클릭하여 수정`} onDoubleClick={() => { setEditingId(item.episodeId); setEditingLabel(item.episodeLabel); setError(""); }}><span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis" }}>{item.episodeLabel}</span></span>}</div></td><td><StageDropdown item={item} onChange={changeStage} /></td><td>{editingDateId === item.episodeId ? <input autoFocus type="date" aria-label="마감일 수정" value={editingDate} disabled={dateSaving} onChange={e => { setEditingDate(e.target.value); saveDate(item, e.target.value); }} onBlur={() => { if (!dateSaving) setEditingDateId(null); }} onKeyDown={e => { if (e.key === "Escape") setEditingDateId(null); }} style={{ width: "100%", minWidth: 0, padding: 2, height: 30, fontSize: 12 }} /> : <span className="episode-editable" title="더블클릭하여 마감일 수정" onDoubleClick={() => { setEditingDate(item.dueDate || ""); setEditingDateId(item.episodeId); }} style={{ cursor: "pointer" }}>{item.dueDate ? item.dueDate.slice(5).replace("-", ".") : "미정"}</span>}</td><td>{deadline(item).remaining}</td><td><div style={{ position: "relative", display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "nowrap" }}><span className="meter" style={{ width: 80, marginRight: 0 }} role="progressbar" aria-label={`${item.episodeLabel} 진행률`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><i style={{ width: `${progress}%` }} /></span><span style={{ position: "absolute", left: "calc(50% + 45px)", textAlign: "left" }}>{progress}%</span></div></td><td><span className={`badge${status === "지연" ? " late" : status === "마감 임박" ? " soon" : ""}`}>{status}</span></td><td><button type="button" style={{ height: 30, padding: "0 12px", border: "1px solid #efd9d7", borderRadius: 16, background: "#fff8f7", color: "#ad5a56", fontSize: 12, fontWeight: 600, cursor: "pointer" }} onClick={() => { setSelected(item); setModal("delete"); }}>삭제</button></td></tr>; })}
    </tbody></table>{/* AI작성: 빈 목록을 안내 문구와 충분한 여백으로 표시한다. */}
    {shown.length === 0 && <div style={{ textAlign: "center", padding: "56px 20px", color: "#6b7280" }}><p style={{ margin: 0, fontWeight: 600, color: "#374151" }}>{items.length ? "조건에 맞는 회차가 없어요" : "아직 등록된 회차가 없어요"}</p><p style={{ margin: "8px 0 0", fontSize: 14 }}>{items.length ? "검색어나 작업 단계를 바꿔 다시 확인해 보세요." : "첫 회차를 등록하고 작업을 시작해 보세요."}</p></div>}</div>}
    {/* AI작성: 검색 결과가 10개를 넘으면 페이지를 이동한다. */}
    {!loading && totalPages > 1 && <nav aria-label="회차 목록 페이지" className="row" style={{ justifyContent: "center", marginTop: 20, gap: 4, flexWrap: "wrap" }}><button type="button" aria-label="이전 페이지 묶음" disabled={firstPage === 1} onClick={() => setPage(firstPage - 5)} style={{ border: 0, background: "transparent", color: firstPage === 1 ? "#bbc5bd" : "#53675d", cursor: firstPage === 1 ? "not-allowed" : "pointer", marginRight: 8 }}>‹ 이전</button>{Array.from({ length: Math.min(5, totalPages - firstPage + 1) }, (_, index) => firstPage + index).map(number => <button key={number} type="button" className={number === currentPage ? "primary" : ""} aria-current={number === currentPage ? "page" : undefined} onClick={() => setPage(number)} style={{ minWidth: 38, padding: "0 10px" }}>{number}</button>)}<button type="button" aria-label="다음 페이지 묶음" disabled={firstPage + 5 > totalPages} onClick={() => setPage(firstPage + 5)} style={{ border: 0, background: "transparent", color: firstPage + 5 > totalPages ? "#bbc5bd" : "#53675d", cursor: firstPage + 5 > totalPages ? "not-allowed" : "pointer", marginLeft: 8 }}>다음 ›</button></nav>}
    {modal === "create" && <EpisodeCreate episode={selected} onSave={save} onClose={close} saving={saving} />}
    {modal === "delete" && selected && <EpisodeDelete episode={selected} onDelete={remove} onClose={close} saving={saving} />}
  </main></div>;
}
