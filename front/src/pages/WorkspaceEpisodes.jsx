import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Clapperboard } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import Pagination from "../components/Pagination.jsx";
import ConfirmModal from "../components/ConfirmModal.jsx";
import { getDefaultWorkspaceStages, getWorkspaceStages, getEpisodeStageOptions, createEpisode, deleteEpisode, getEpisodes, updateEpisode, updateEpisodeCompletion, teamEpisodeApi } from "../api/episodeApi.js";
import EpisodeCreate, { EpisodeStageEditor } from "./EpisodeCreatePage.jsx";
import EpisodeDelete from "./EpisodeDeletePage.jsx";
import StageProgress, { deadline } from "./EpisodeProgress.jsx";
import EpisodeToolbar from "./EpisodeToolbar.jsx";

// AI작성: 회차 목록의 페이지당 표시 개수를 관리한다.
const EPISODES_PER_PAGE = 9;

// AI작성: 선택 범위의 회차 목록과 등록·수정·완료·삭제 흐름을 연결한다.
export default function WorkspaceEpisodes({ initialMode, workspace, selector, onWorkspaceRefresh, withWorkspaceRecovery }) {
  // AI작성: 팀 회차 API의 모든 404에서 작업방 접근 상태를 다시 확인한다.
  const api = workspace ? Object.fromEntries(Object.entries(teamEpisodeApi(workspace.workspaceId)).map(([key, call]) => [key, (...args) => withWorkspaceRecovery(() => call(...args))])) : { getEpisodes, getStageOptions: getEpisodeStageOptions, createEpisode, updateEpisode, updateEpisodeCompletion, deleteEpisode };
  const navigate = useNavigate();
  const location = useLocation();
  const [items, setItems] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [stageOptions, setStageOptions] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const loadVersion = useRef(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  // AI작성: 회차 변경 충돌을 확인 모달로 안내한다.
  const [stageConflictNotice, setStageConflictNotice] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState("");
  // AI작성: 입력 중인 검색어와 실제 적용된 검색어를 구분한다.
  const [searchInput, setSearchInput] = useState("");
  const [filter, setFilter] = useState("");
  // AI작성: 완료 여부별 회차 목록을 선택한다.
  const [statusFilter, setStatusFilter] = useState("전체");
  // AI작성: 회차 목록을 한 페이지에 9개씩 표시한다.
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [search, filter, statusFilter]);
  const [modal, setModal] = useState(initialMode || "");
  const [selected, setSelected] = useState(location.state?.episode || null);
  const [saving, setSaving] = useState(false);
  const [confirmEpisodeDelete, setConfirmEpisodeDelete] = useState(false);
  // AI작성: 전체 완료 및 일괄 삭제 요청 중 중복 실행을 막는다.
  const [bulkSaving, setBulkSaving] = useState(false);
  // AI작성: 사용자가 확인한 완료 회차만 삭제하도록 대상을 보관한다.
  const [bulkDeleteTargets, setBulkDeleteTargets] = useState(null);

  // AI작성: 서버 목록을 다시 불러와 성공한 변경과 작업방별 집계를 반영한다.
  async function load() {
    const requestVersion = ++loadVersion.current;
    setLoading(true); setError(""); setLoadError(false);
    try {
      const params = { page, size: EPISODES_PER_PAGE, ...(search ? { search } : {}), ...(filter ? { stage: filter } : {}), status: statusFilter === "완료" ? "completed" : statusFilter === "작업 중" ? "inProgress" : "all" };
      const [response, options] = await Promise.all([api.getEpisodes(params), api.getStageOptions()]);
      const all = [];
      let number = 1;
      let pages = 1;
      do { const result = (await api.getEpisodes({ page: number, size: 100 })).data.data; all.push(...result.items); pages = result.totalPages; number += 1; } while (number <= pages);
      if (requestVersion !== loadVersion.current) return;
      const data = response.data.data;
      setItems(data.items); setAllItems(all); setStageOptions(options.data.data); setTotalPages(Math.max(1, data.totalPages));
      if (filter && !options.data.data.includes(filter)) setFilter("");
      if (page > Math.max(1, data.totalPages)) setPage(Math.max(1, data.totalPages));
      if (workspace) await onWorkspaceRefresh();
    } catch (error) { if (requestVersion === loadVersion.current) { setLoadError(true); setError("회차 목록을 불러오지 못했습니다. 다시 시도해 주세요."); } }
    finally { if (requestVersion === loadVersion.current) setLoading(false); }
  }
  useEffect(() => { load(); return () => { loadVersion.current += 1; }; }, [page, search, filter, statusFilter]);

  // AI작성: 단건 조회 API가 없어 전체 페이지를 순회해 해당 회차의 최신 버전을 찾는다.
  async function getLatestEpisode(episodeId) {
    let pageNumber = 1;
    let totalPages = 1;
    do {
      const data = (await api.getEpisodes({ page: pageNumber, size: 100 })).data.data;
      const found = data.items.find(item => item.episodeId === episodeId);
      if (found) return found;
      totalPages = data.totalPages;
      pageNumber += 1;
    } while (pageNumber <= totalPages);
    throw new Error("episode not found");
  }

  // AI작성: 개인 기본값과 선택한 방 기본값을 서버에서 조회한다.
  async function loadEpisodeDefaults() {
    if (workspace) return (await withWorkspaceRecovery(() => getWorkspaceStages(workspace.workspaceId))).data.data.stages.map(stage => stage.name);
    return (await getDefaultWorkspaceStages()).data.data;
  }

  // AI작성: 편집을 열 때 최신 회차와 버전을 조회한다.
  async function openEpisodeStages(item) {
    setSaving(true); setError("");
    try { setSelected(await getLatestEpisode(item.episodeId)); setModal("stages"); }
    catch { setError("회차 단계를 불러오지 못했어요. 다시 시도해 주세요."); }
    finally { setSaving(false); }
  }

  // AI작성: 단계 저장 성공 후 회차 목록을 새로 고친다.
  async function saveEpisodeStages(episodeId, values) {
    await api.updateEpisode(episodeId, values);
    setModal(""); setSelected(null); await load();
  }

  // AI작성: 저장 성공 후 목록을 새로 조회한다.
  async function save(values) {
    setSaving(true); setError("");
    try {
      if (selected) await api.updateEpisode(selected.episodeId, values);
      else await api.createEpisode(values);
      setModal(""); setSelected(null); await load();
      if (initialMode) navigate("/episodes", { replace: true });
    } catch (e) { throw e; }
    finally { setSaving(false); }
  }
  // AI작성: 사용자가 확인한 완료 회차만 일괄 삭제한다.
  async function removeCompleted() {
    const targets = bulkDeleteTargets;
    if (!targets?.length || bulkSaving) return;
    setBulkSaving(true); setError("");
    let failed = 0;
    for (const item of targets) {
      try { await api.deleteEpisode(item.episodeId); }
      catch { failed += 1; }
    }
    await load();
    setBulkDeleteTargets(null);
    if (failed) setError(`${failed}개 회차를 삭제하지 못했습니다. 다시 시도해 주세요.`);
    setBulkSaving(false);
  }
  // AI작성: 선택한 단계 다음을 현재 작업으로 저장하고 편집 완료 시 회차를 완료한다.
  async function changeStage(item, index, direct = false) {
    if (index < 0) return;
    const finished = !direct && index === item.stages.length - 1;
    const target = item.stages[direct || finished ? index : index + 1];
    if (target.stageId === item.currentStageId && !!item.isCompleted === finished) return;
    try {
      if (target.stageId !== item.currentStageId) await api.updateEpisode(item.episodeId, { version: item.version, currentStageId: target.stageId });
      if (!!item.isCompleted !== finished) await api.updateEpisodeCompletion(item.episodeId, finished);
      await load();
    } catch (e) {
      await load();
      if (e.response?.data?.error?.code === "STAGE-409") setStageConflictNotice(true);
      else setError("작업 단계를 변경하지 못했습니다. 다시 시도해 주세요.");
    }
  }
  // AI작성: 사용자가 확인한 회차만 삭제한다.
  async function remove() {
    if (!selected) return;
    setSaving(true);
    try { await api.deleteEpisode(selected.episodeId); setConfirmEpisodeDelete(false); setModal(""); setSelected(null); await load(); if (initialMode) navigate("/episodes", { replace: true }); }
    catch { setError("회차를 삭제하지 못했습니다. 다시 시도해 주세요."); }
    finally { setSaving(false); }
  }
  // AI작성: 등록 또는 삭제 모달을 닫는다.
  function close() { setModal(""); setSelected(null); if (initialMode) navigate("/episodes"); }
  // AI작성: 미완료 회차를 먼저 표시하고 각 그룹을 등록 순서대로 정렬한다.
  const shown = items;
  const currentPage = Math.min(page, totalPages);
  const pageItems = shown;
  // AI작성: 완료 회차 수와 삭제 확인에 같은 목록을 사용한다.
  const completedItems = allItems.filter(item => item.isCompleted);
  const completedCount = completedItems.length;
  useEffect(() => { setPage(currentPage); }, [currentPage]);
  // AI작성: 작업 화면 공통 여백을 사용해 다른 메뉴와 제목 위치를 맞춘다.
  return <div className="workspace page-workspace episode-workspace" onClick={event => event.stopPropagation()}><main className="main">
    {/* AI작성: 여덟 단계까지 균등하게 배치하고 기존 초과 데이터만 가로로 확인한다. */}
    <style>{`.episode-stages-scroll{max-width:100%}.episode-stages-scroll .episode-stages{width:100%;min-width:0;max-width:none}.episode-stages-scroll .episode-stage{flex:1 1 0;min-width:0}.episode-stages-scroll .episode-stage-label{white-space:normal;overflow-wrap:anywhere}.episode-stages-scroll.has-many-stages{overflow-x:auto}.episode-stages-scroll.has-many-stages .episode-stages{width:max-content;min-width:100%}.episode-stages-scroll.has-many-stages .episode-stage{flex:1 0 48px}`}</style>
    {/* AI작성: 회차 관리 제목에 클랩보드 아이콘과 민트색 포인트를 더한다. */}
    <div className="episode-heading"><PageTitle icon={Clapperboard} title="회차 관리" description="작업 단계와 마감일을 관리하세요." /></div>
    {/* AI작성: 완료 상태 탭과 검색을 제목 아래에 두고 기존 단계 필터와 일괄 관리도 제공한다. */}
    <EpisodeToolbar selector={selector} statusFilter={statusFilter} onStatusChange={setStatusFilter} searchInput={searchInput} onSearchInputChange={setSearchInput} onSearch={setSearch} filter={filter} onFilterChange={setFilter} stageOptions={stageOptions} completedCount={completedCount} bulkSaving={bulkSaving} loading={loading} loadError={loadError} onRemoveCompleted={() => setBulkDeleteTargets(completedItems)} onAdd={() => { setSelected(null); setModal("create"); }} />
    {error && <p role="alert">{error} <button onClick={load}>다시 시도</button></p>}
    {/* AI작성: 저장되지 않은 단계 변경을 사용자가 확인하도록 안내한다. */}
    {stageConflictNotice && <ConfirmModal title="회차 정보가 변경되었어요" showCancel={false} onConfirm={() => setStageConflictNotice(false)} onClose={() => setStageConflictNotice(false)}><p>요청한 작업 단계를 저장하지 못했어요. 최신 목록을 확인하고 다시 시도해 주세요.</p></ConfirmModal>}
    {/* AI작성: 회차 목록의 제목과 내용을 열 가운데에 정렬한다. */}
    <p className="episode-scroll-hint">표를 좌우로 스크롤해 더 보기 ↔</p>
    {loading ? <p role="status">회차 목록을 불러오는 중입니다.</p> : !loadError && <div className="card table episode-table-card"><table className="episode-list-table"><colgroup><col style={{ width: "25%" }} /><col style={{ width: "37%" }} /><col style={{ width: "14%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /></colgroup><thead><tr><th>회차명</th><th>작업 단계</th><th>마감일</th><th>남은 기간</th><th>관리</th></tr></thead><tbody>
      {/* AI작성: 회차 정보는 읽기 전용으로 표시하고 편집은 관리 모달에서 처리한다. */}
      {pageItems.map(item => {
        // AI작성: 같은 회차의 마감 표시값을 한 번 계산해 색상과 문구에 함께 사용한다.
        const deadlineDisplay = deadline(item);
        return (
        <tr key={item.episodeId} className={item.isCompleted ? "episode-completed" : undefined}>
          <td><div className="episode-label-cell"><span className="episode-label"><span className="episode-label-text">{item.episodeLabel}</span></span></div></td>
          <td><StageProgress item={item} onChange={changeStage} /></td>
          <td>{item.dueDate ? item.dueDate.replaceAll("-", ".") : "미정"}</td>
          <td><span style={{ color: deadlineDisplay.color, fontWeight: 700 }}>{deadlineDisplay.remaining}</span></td>
          <td>{/* AI작성: 기존 삭제 버튼의 크기와 모양을 편집 버튼에 적용한다. */}<button type="button" className="episode-delete-button" style={{ background: "white", color: "var(--studio-ink)" }} disabled={saving} onClick={() => openEpisodeStages(item)}>수정</button></td>
        </tr>
      ); })}
    </tbody></table>{/* AI작성: 빈 목록을 안내 문구와 충분한 여백으로 표시한다. */}
    {shown.length === 0 && <div className="episode-empty"><p className="episode-empty-title">{allItems.length ? "조건에 맞는 회차가 없어요" : "아직 등록된 회차가 없어요"}</p><p className="episode-empty-description">{allItems.length ? "검색어나 작업 단계를 바꿔 다시 확인해 보세요." : "첫 회차를 등록하고 작업을 시작해 보세요."}</p></div>}</div>}
    {/* AI작성: 검색 결과가 9개를 넘으면 페이지를 이동한다. */}
    {!loading && !loadError && totalPages > 1 && <Pagination label="회차 목록 페이지" currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />}
    {/* AI작성: 일괄 삭제도 개별 삭제와 같은 확인 모달을 사용한다. */}
    {bulkDeleteTargets && <ConfirmModal title="완료 회차 삭제 확인" confirmLabel="삭제" onConfirm={removeCompleted} onClose={() => setBulkDeleteTargets(null)} busy={bulkSaving} danger><p>완료된 회차 <b>{bulkDeleteTargets.length}개</b>를 모두 삭제합니다.</p></ConfirmModal>}
    {modal === "create" && <EpisodeCreate episode={selected} onSave={save} onClose={close} saving={saving} loadDefaults={loadEpisodeDefaults} />}
    {modal === "stages" && selected && <EpisodeStageEditor episode={selected} onSave={saveEpisodeStages} onReload={getLatestEpisode} onClose={close} onDelete={() => setConfirmEpisodeDelete(true)} />}
    {confirmEpisodeDelete && selected && <EpisodeDelete episode={selected} onDelete={remove} onClose={() => setConfirmEpisodeDelete(false)} saving={saving} />}
    {modal === "delete" && selected && <EpisodeDelete episode={selected} onDelete={remove} onClose={close} saving={saving} />}
  </main></div>;
}
