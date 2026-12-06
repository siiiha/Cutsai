import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Clapperboard, UserRound, X } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import ConfirmModal from "../components/ConfirmModal.jsx";
import StageEditor, { validateStages } from "../components/StageEditor.jsx";
import { getDefaultWorkspaceStages, getWorkspaceStages, updateWorkspaceStages } from "../api/episodeApi.js";
import { getEpisodeStageOptions } from "../api/episodeApi.js";
import { createEpisode, deleteEpisode, getEpisodes, updateEpisode, updateEpisodeCompletion, getTeamWorkspaces, createTeamWorkspace, teamEpisodeApi, rotateTeamInvitation, getTeamMembers, removeTeamMember, deleteTeamWorkspace } from "../api/episodeApi.js";
import EpisodeCreate, { EpisodeStageEditor } from "./EpisodeCreatePage.jsx";
import EpisodeDelete from "./EpisodeDeletePage.jsx";
import { MAX_EPISODE_LABEL_LENGTH } from "./episodeConstants.js";
import { daysUntil, formatDDay } from "./dashboardModel.js";

// AI작성: 회차 목록과 페이지 번호 묶음의 표시 개수를 한곳에서 관리한다.
const EPISODES_PER_PAGE = 9;
const PAGE_GROUP_SIZE = 5;

// AI작성: 선택한 단계까지 완료 표시하며 단계 버튼을 연결선 위에 표시한다.
function StageProgress({ item, onChange }) {
  const stages = item.stages || [];
  const current = stages.findIndex(stage => stage.stageId === item.currentStageId);
  if (current < 0) return <span>{item.stage}</span>;
  const summary = <label className="episode-stage-summary">{item.isCompleted ? "완료 · 100%" : `${item.stage} · ${current + 1}/${stages.length}단계 · ${item.progress}%`}<select aria-label={`${item.episodeLabel} 현재 단계 변경`} value={String(item.currentStageId)} onChange={event => onChange(item, stages.findIndex(stage => String(stage.stageId) === event.target.value), true)}>{stages.map((stage, index) => <option key={stage.stageId} value={stage.stageId}>{index + 1}. {stage.name}</option>)}</select></label>;
  if (stages.length > 5) return summary;
  return <><div className="episode-stage-compact">{summary}</div><div role="group" aria-label={`${item.episodeLabel} 작업 단계`} className="episode-stages episode-stage-full">{stages.map((stage, index) => {
    const done = item.isCompleted || index < current;
    const selected = !item.isCompleted && index === current;
    return <div key={stage.stageId} className={`episode-stage${done ? " is-done" : ""}${selected ? " is-current" : ""}`}>{index > 0 && <span aria-hidden="true" className="episode-stage-line" />}<button type="button" className="episode-stage-button" aria-label={`${stage.name}까지 완료`} aria-pressed={done} onClick={() => onChange(item, index)}>{done ? "✓" : ""}</button><span className="episode-stage-label">{stage.name}</span></div>;
  })}</div><small>{item.isCompleted ? 100 : item.progress}%</small></>;
}

// AI작성: 작업실과 같은 서울 날짜 기준으로 남은 기간을 표시한다.
function deadline(item) {
  const dDay = daysUntil(item.dueDate);
  return { remaining: dDay === null ? "—" : formatDDay(dDay) };
}

// AI작성: 회차 목록의 페이지 번호와 이전·다음 묶음을 표시한다.
function EpisodePagination({ currentPage, firstPage, totalPages, onPageChange }) {
  return <nav aria-label="회차 목록 페이지" className="episode-pagination"><button type="button" className="episode-page-group" aria-label="이전 페이지 묶음" disabled={firstPage === 1} onClick={() => onPageChange(firstPage - PAGE_GROUP_SIZE)}>‹ 이전</button>{Array.from({ length: Math.min(PAGE_GROUP_SIZE, totalPages - firstPage + 1) }, (_, index) => firstPage + index).map(number => <button key={number} type="button" className={`episode-page-number${number === currentPage ? " primary" : ""}`} aria-current={number === currentPage ? "page" : undefined} onClick={() => onPageChange(number)}>{number}</button>)}<button type="button" className="episode-page-group" aria-label="다음 페이지 묶음" disabled={firstPage + PAGE_GROUP_SIZE > totalPages} onClick={() => onPageChange(firstPage + PAGE_GROUP_SIZE)}>다음 ›</button></nav>;
}

// AI작성: 회차 검색과 필터, 전체 회차에 대한 일괄 작업 도구를 표시한다.
function EpisodeToolbar({ selector, statusFilter, onStatusChange, searchInput, onSearchInputChange, onSearch, filter, onFilterChange, stageOptions, episodeCount, completedCount, bulkSaving, loading, loadError, onToggleAll, onRemoveCompleted }) {
  return <div className="episode-toolbar">
    <div className="episode-filters">
      {/* AI작성: 작업방 선택을 상태 필터와 검색 앞에 배치한다. */}
      {selector}
      <div role="group" aria-label="완료 상태 필터" className="episode-tabs">
        {["전체", "작업 중", "완료"].map(status => (
          <button key={status} type="button" aria-pressed={statusFilter === status} onClick={() => onStatusChange(status)}>{status}</button>
        ))}
      </div>
      <form onSubmit={event => { event.preventDefault(); onSearch(searchInput.trim()); }} className="episode-search">
        <input aria-label="회차명 검색" value={searchInput} onChange={event => onSearchInputChange(event.target.value)} placeholder="회차 검색" />
        <button type="submit">검색</button>
      </form>
      <select aria-label="작업 단계 필터" value={filter} onChange={event => onFilterChange(event.target.value)}>
        <option value="">모든 단계</option>
        {stageOptions.map(stage => <option key={stage} value={stage}>{stage}</option>)}
      </select>
    </div>
    <div className="episode-bulk">
      <button type="button" onClick={onToggleAll} disabled={bulkSaving || loading || loadError || !episodeCount}>
        {episodeCount > 0 && completedCount === episodeCount ? "전체 완료 해제" : "전체 완료"}
      </button>
      <button type="button" className="episode-bulk-delete" onClick={onRemoveCompleted} disabled={bulkSaving || loading || loadError || !completedCount}>
        완료 회차 삭제 ({completedCount})
      </button>
    </div>
  </div>;
}

// AI작성: 참여 작업방을 불러오고 선택한 범위마다 회차 화면 상태를 분리한다.
export default function Episodes({ initialMode }) {
  const location = useLocation();
  const [workspaces, setWorkspaces] = useState([]);
  const [workspace, setWorkspace] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [workspaceError, setWorkspaceError] = useState("");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [savingWorkspace, setSavingWorkspace] = useState(false);
  const menuRef = useRef(null);
  const requestedWorkspace = useRef(location.state?.workspaceId ?? null);
  const [members, setMembers] = useState([]);
  const [teamMessage, setTeamMessage] = useState("");
  const [teamBusy, setTeamBusy] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [confirmDeleteWorkspace, setConfirmDeleteWorkspace] = useState(false);
  const [stageDraft, setStageDraft] = useState([]);
  const [stageVersion, setStageVersion] = useState(null);
  const [stageOpen, setStageOpen] = useState(false);
  const [stageError, setStageError] = useState("");
  const [stageConflict, setStageConflict] = useState(false);
  const [stageBusy, setStageBusy] = useState(false);

  // AI작성: 서버 단계에 화면 전용 키를 부여해 순서 변경 시 입력 상태를 유지한다.
  function draftStages(items) { return items.map(item => typeof item === "string" ? { key: crypto.randomUUID(), name: item } : { ...item, key: crypto.randomUUID() }); }

  // AI작성: 생성 전에 서버 기본값을 조회해 사용자에게 보여준다.
  async function openWorkspaceCreate() {
    setMenuOpen(false); setWorkspaceError(""); setCreating(true); setStageBusy(true); setStageDraft([]);
    try { setStageDraft(draftStages((await getDefaultWorkspaceStages()).data.data)); }
    catch { setWorkspaceError("기본 단계를 불러오지 못했어요. 창을 닫고 다시 시도해 주세요."); }
    finally { setStageBusy(false); }
  }

  // AI작성: 편집 시작과 충돌 후 재조회에 서버 버전을 그대로 사용한다.
  async function loadWorkspaceStages() {
    setStageBusy(true); setStageError("");
    try { const data = (await getWorkspaceStages(workspace.workspaceId)).data.data; setStageDraft(draftStages(data.stages)); setStageVersion(data.version); setStageConflict(false); }
    catch { setStageError("기본 단계를 불러오지 못했어요. 다시 시도해 주세요."); }
    finally { setStageBusy(false); }
  }

  // AI작성: 생성자만 최신 조회 버전으로 단계 목록을 저장한다.
  async function saveWorkspaceStages(event) {
    event.preventDefault();
    const validation = validateStages(stageDraft);
    if (validation) { setStageError(validation); return; }
    setStageBusy(true); setStageError("");
    try {
      await updateWorkspaceStages(workspace.workspaceId, { version: stageVersion, stages: stageDraft.map(({ stageId, name: stageName }) => ({ ...(stageId != null ? { stageId } : {}), name: stageName.trim() })) });
      setStageOpen(false); setTeamMessage("기본 단계를 저장했어요.");
    } catch (error) {
      if (error.response?.status === 409) { setStageConflict(true); setStageError("다른 곳에서 먼저 수정했어요. 최신 내용을 불러와 확인해 주세요."); }
      else setStageError(error.response?.data?.error?.message || "기본 단계를 저장하지 못했어요.");
    } finally { setStageBusy(false); }
  }

  // AI작성: 참여 목록을 갱신하고 접근할 수 없게 된 방은 선택에서 제외한다.
  useEffect(() => {
    let active = true;
    async function refresh() {
      try {
        const rooms = (await getTeamWorkspaces()).data.data.items;
        if (!active) return;
        setWorkspaces(rooms);
        setWorkspace(current => {
          const requested = current?.workspaceId ?? requestedWorkspace.current;
          requestedWorkspace.current = null;
          return requested ? rooms.find(room => String(room.workspaceId) === String(requested)) || null : null;
        });
        setWorkspaceError("");
      } catch { if (active) setWorkspaceError("작업방 목록을 불러오지 못했습니다."); }
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => { active = false; window.removeEventListener("focus", refresh); };
  }, []);

  // AI작성: 방이 바뀌면 팀원 목록과 이전 안내를 초기화한다.
  useEffect(() => { setMembers([]); setShowMembers(false); setStageOpen(false); setConfirmDeleteWorkspace(false); setTeamMessage(""); }, [workspace?.workspaceId]);

  // AI작성: 방 생성자가 복사할 때마다 새 링크를 발급하고 클립보드에 복사한다.
  async function copyInvitation() {
    setTeamBusy(true); setTeamMessage("");
    let issued = false;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      const token = (await rotateTeamInvitation(workspace.workspaceId)).data.data.token;
      issued = true;
      await navigator.clipboard.writeText(`${window.location.origin}/team-invitations/${token}`);
      setTeamMessage("새 초대 링크를 복사했어요. 이전 링크는 사용할 수 없어요.");
    } catch {
      setTeamMessage(issued ? "새 링크는 만들었지만 복사하지 못했어요. 이전 링크는 만료됐으니 다시 복사해 주세요." : "초대 링크를 만들거나 복사하지 못했어요. 권한과 브라우저 설정을 확인해 주세요.");
    } finally { setTeamBusy(false); }
  }

  // AI작성: 참여 권한이 있는 회원에게만 팀원 목록을 보여준다.
  async function openMembers() {
    setTeamBusy(true); setTeamMessage("");
    try { setMembers((await getTeamMembers(workspace.workspaceId)).data.data.items); setShowMembers(true); }
    catch { setTeamMessage("팀원 목록을 불러오지 못했어요."); }
    finally { setTeamBusy(false); }
  }

  // AI작성: 내보내기와 초대 링크 재발급을 서버에서 한 번에 처리한다.
  async function removeMember(member) {
    if (!window.confirm(`이 팀원을 내보내고 초대 링크를 재발급할까요?`)) return;
    setTeamBusy(true); setTeamMessage("");
    try { await removeTeamMember(workspace.workspaceId, member.memberId); setMembers(previous => previous.filter(item => item.memberId !== member.memberId)); setTeamMessage("팀원을 내보내고 초대 링크를 재발급했어요."); }
    catch { setTeamMessage("팀원을 내보내지 못했어요."); }
    finally { setTeamBusy(false); }
  }

  // AI작성: 생성자가 삭제를 확인한 작업방을 서버에서 제거하고 개인 회차로 되돌아간다.
  async function removeWorkspace() {
    if (!workspace || teamBusy) return;
    setTeamBusy(true);
    try {
      await deleteTeamWorkspace(workspace.workspaceId);
      setWorkspaces(previous => previous.filter(room => room.workspaceId !== workspace.workspaceId));
      setConfirmDeleteWorkspace(false); setShowMembers(false); setWorkspace(null);
    } catch { setConfirmDeleteWorkspace(false); setTeamMessage("작업방을 삭제하지 못했어요. 다시 시도해 주세요."); }
    finally { setTeamBusy(false); }
  }

  // AI작성: 바깥 클릭과 Escape로 선택 메뉴를 닫는다.
  useEffect(() => {
    if (!menuOpen) return;
    const outside = event => { if (!menuRef.current?.contains(event.target)) setMenuOpen(false); };
    const escape = event => { if (event.key === "Escape") setMenuOpen(false); };
    document.addEventListener("pointerdown", outside); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", escape); };
  }, [menuOpen]);

  // AI작성: 작업방 이름을 검증하고 생성된 방으로 전환한다.
  async function submitWorkspace(event) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 10) { setWorkspaceError("작업방 이름은 1~10자로 입력해 주세요."); return; }
    setSavingWorkspace(true); setWorkspaceError("");
    const validation = validateStages(stageDraft);
    if (validation) { setWorkspaceError(validation); setSavingWorkspace(false); return; }
    try {
      const created = (await createTeamWorkspace(trimmed, stageDraft.map(stage => stage.name.trim()))).data.data;
      setWorkspaces(previous => [...previous, created]); setWorkspace(created); setCreating(false); setName("");
    } catch (error) { setWorkspaceError(error.response?.data?.error?.message || "작업방을 만들지 못했습니다. 다시 시도해 주세요."); }
    finally { setSavingWorkspace(false); }
  }

  const selector = <>
    {/* AI작성: 메뉴를 표 위에 겹쳐 표시하여 목록 폭을 유지한다. */}
    <style>{`/* AI작성: 회차 목록의 단계 표시보다 모달을 앞에 표시한다. */ .episode-workspace .modalshade{z-index:20}.workspace-selector{position:relative;display:inline-block;margin:0;z-index:5}.workspace-selector-trigger{display:flex;align-items:center;justify-content:space-between;gap:12px;min-width:150px;text-align:left;cursor:pointer}.workspace-selector-menu{position:absolute;top:calc(100% + 5px);left:0;min-width:220px;max-width:min(320px,85vw);max-height:300px;overflow-y:auto;padding:5px;border:1px solid var(--studio-border);border-radius:10px;background:#fff;box-shadow:0 8px 24px #15261d26}.workspace-selector-menu button{display:flex;align-items:center;justify-content:space-between;gap:14px;width:100%;height:auto;min-height:38px;padding:8px 10px;border:0;background:transparent;text-align:left;white-space:normal;overflow-wrap:anywhere;cursor:pointer}.workspace-selector-menu button:hover,.workspace-selector-menu button:focus-visible{background:#e8f9ef}.workspace-selector-menu .workspace-create{border-top:1px solid #e0e7e2;border-radius:0;color:#087744}.workspace-create-modal{z-index:20}.workspace-create-modal .field input{width:100%} /* AI작성: 작업방 팀원의 이름과 아이콘을 강조하고 목록과 하단 버튼을 정렬한다. */ .workspace-manage{position:relative;width:min(300px,calc(100vw - 32px));padding:26px 24px}.workspace-manage-close{position:absolute;top:12px;right:12px;display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;background:transparent;cursor:pointer}.workspace-manage h2{margin:0 0 20px;text-align:center;font-size:24px}.workspace-member-list{list-style:none;padding:0;margin:0;border-bottom:1px solid var(--studio-border)}.workspace-member-row{display:flex;align-items:center;gap:10px;min-height:52px;border-top:1px solid #edf3ef}.workspace-member-icon{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:50%;background:#e8f9ef;color:#087744}.workspace-member-name{flex:1;min-width:0;font-size:16px;font-weight:700;overflow-wrap:anywhere}.workspace-member-owner{color:#718379;font-size:13px;font-weight:400}.workspace-member-remove{height:auto;min-height:32px;padding:6px 8px;font-size:12px;white-space:normal}.workspace-manage-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}.workspace-manage-actions button{flex:1;min-width:120px;cursor:pointer}`}</style>
    <div className="workspace-selector" ref={menuRef}>
      <button type="button" className="workspace-selector-trigger" aria-haspopup="true" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}><span>{workspace?.name || "내 회차"}</span><span aria-hidden="true">▾</span></button>
      {menuOpen && <div className="workspace-selector-menu">
        <button type="button" onClick={() => { setWorkspace(null); setMenuOpen(false); }}>{"내 회차"}{!workspace && <span aria-label="선택됨">✓</span>}</button>
        {workspaces.map(room => <button type="button" key={room.workspaceId} onClick={() => { setWorkspace(room); setMenuOpen(false); }}>{room.name}{workspace?.workspaceId === room.workspaceId && <span aria-label="선택됨">✓</span>}</button>)}
        <button type="button" className="workspace-create" onClick={openWorkspaceCreate}>+ 작업방 만들기</button>
      </div>}
    </div>
    {workspace && <button type="button" disabled={teamBusy} onClick={openMembers}>작업방 관리</button>}
    {/* AI작성: 초대와 팀원 처리 결과를 공통 안내 모달로 보여준다. */}
    {teamMessage && <ConfirmModal title="안내" showCancel={false} onConfirm={() => setTeamMessage("")} onClose={() => setTeamMessage("")}><p>{teamMessage}</p></ConfirmModal>}
    {/* AI작성: 작업방 관리 안에 팀원과 생성자 전용 기능을 모아 표시한다. */}
    {showMembers && workspace && <div className="modalshade workspace-create-modal"><div className="card modal workspace-manage" role="dialog" aria-modal="true" aria-labelledby="team-members-title"><button type="button" className="workspace-manage-close" aria-label="닫기" disabled={teamBusy} onClick={() => setShowMembers(false)}><X size={20} aria-hidden="true" /></button><h2 id="team-members-title">작업방 관리</h2><ul className="workspace-member-list" aria-label="팀원 목록">{members.map(member => <li className="workspace-member-row" key={member.memberId}><span className="workspace-member-icon"><UserRound size={20} aria-hidden="true" /></span><span className="workspace-member-name">{member.nickname || "팀원"} {member.isOwner && <span className="workspace-member-owner">(방 생성자)</span>}</span>{workspace.isOwner && !member.isOwner && <button type="button" className="workspace-member-remove" disabled={teamBusy} onClick={() => removeMember(member)}>팀원 내보내기</button>}</li>)}</ul>{workspace.isOwner && <div className="workspace-manage-actions"><button type="button" disabled={teamBusy} onClick={() => { setShowMembers(false); setStageOpen(true); setStageDraft([]); setStageVersion(null); setStageConflict(false); loadWorkspaceStages(); }}>기본 단계 설정</button><button type="button" className="primary" disabled={teamBusy} onClick={copyInvitation}>초대 링크 복사</button><button type="button" className="danger" disabled={teamBusy} onClick={() => setConfirmDeleteWorkspace(true)}>방 삭제</button></div>}</div></div>}
    {confirmDeleteWorkspace && workspace && <ConfirmModal title="작업방 삭제 확인" confirmLabel="삭제" onConfirm={removeWorkspace} onClose={() => setConfirmDeleteWorkspace(false)} busy={teamBusy} danger><p><b>{workspace.name}</b> 작업방과 방에 속한 회차가 모두 삭제됩니다. 계속할까요?</p></ConfirmModal>}
    {stageOpen && workspace?.isOwner && <div className="modalshade workspace-create-modal"><form className="card modal" onSubmit={saveWorkspaceStages} role="dialog" aria-modal="true" aria-label="기본 단계 설정"><h2>기본 단계 설정</h2><p>변경한 기본 단계는 새로 만드는 회차부터 적용돼요</p>{stageVersion !== null && <StageEditor stages={stageDraft} onChange={setStageDraft} disabled={stageBusy || stageConflict} />}{stageError && <p role="alert">{stageError}</p>}{(stageConflict || stageVersion === null) && <button type="button" disabled={stageBusy} onClick={loadWorkspaceStages}>최신 내용 불러오기</button>}<div className="actions"><button type="button" disabled={stageBusy} onClick={() => setStageOpen(false)}>닫기</button><button className="primary" disabled={stageBusy || stageConflict || stageVersion === null}>저장</button></div></form></div>}
    {workspaceError && !creating && <p role="alert">{workspaceError}</p>}
    {/* AI작성: 생성 모달의 단계 목록만 묶어서 표시하고 입력과 버튼의 포커스를 구분한다. */}
    <style>{`
      .workspace-create-form{width:min(430px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow-y:auto}
      .workspace-create-form h2{font-size:24px;font-weight:700}.workspace-create-form>label.field{font-size:17px;font-weight:700}
      .workspace-create-form .stage-editor-create{min-width:0;border:0;padding:0;margin:20px 0}.workspace-create-form .stage-editor-create legend{font-size:15px;font-weight:700}
      .stage-editor-description{margin:5px 0 10px;font-size:13px;color:#718379}.stage-editor-list{border:1px solid var(--studio-border);border-radius:10px;overflow-y:auto;max-height:40vh}
      .stage-editor-row{display:flex;align-items:center;gap:2px;min-width:0;padding:4px 8px;border-bottom:1px solid var(--studio-border)}
      .stage-editor-number{flex:none;display:grid;place-items:center;width:28px;color:#718379;font-size:13px;font-weight:700}
      .workspace-create-form .stage-editor-row input{min-width:0;flex:1;width:auto;height:40px;padding:0 8px;border:1px solid transparent;background:transparent;font-weight:600}
      .workspace-create-form .stage-editor-row input:focus-visible{outline:2px solid var(--studio-green);outline-offset:-2px;background:#fff}
      .workspace-create-form .stage-editor-row button{flex:none;display:grid;place-items:center;width:40px;height:40px;padding:0;border:1px solid transparent;background:transparent;color:#58635d;font-size:18px;cursor:pointer}
      .workspace-create-form .stage-editor-row button:not(:disabled):hover{background:#e8f9ef;color:#087744}.workspace-create-form .stage-editor-row button:focus-visible,.workspace-create-form .stage-editor-add:focus-visible{outline:2px solid var(--studio-green);outline-offset:-2px}
      .workspace-create-form .stage-editor-row button:disabled{opacity:.3;cursor:not-allowed}
      .workspace-create-form .stage-editor-add{width:100%;height:44px;padding:0 16px;border:0;border-radius:0;background:transparent;color:#087744;text-align:left;cursor:pointer}.workspace-create-form .stage-editor-add:hover{background:#e8f9ef}
      .workspace-create-form .actions{justify-content:flex-end}@media(max-width:360px){.stage-editor-row{padding:4px}.stage-editor-number{width:22px}.workspace-create-form .stage-editor-row button{width:36px}}
    `}</style>
    {creating && <div className="modalshade workspace-create-modal"><form className="card modal workspace-create-form" onSubmit={submitWorkspace} role="dialog" aria-modal="true" aria-labelledby="workspace-create-title"><h2 id="workspace-create-title">작업방 만들기</h2><label className="field">작업방 이름<input autoFocus value={name} maxLength={10} onChange={event => setName(event.target.value)} required /></label>{stageDraft.length > 0 && <StageEditor workspaceCreate stages={stageDraft} onChange={setStageDraft} disabled={stageBusy || savingWorkspace} />}{workspaceError && <p role="alert">{workspaceError}</p>}<div className="actions"><button type="button" disabled={savingWorkspace} onClick={() => { setCreating(false); setName(""); setWorkspaceError(""); }}>취소</button><button className="primary" disabled={savingWorkspace || stageBusy || !stageDraft.length}>{savingWorkspace ? "만드는 중..." : "만들기"}</button></div></form></div>}
  </>;
  return <WorkspaceEpisodes key={workspace?.workspaceId ?? "personal"} workspace={workspace} selector={selector} initialMode={initialMode} />;
}

// AI작성: 선택 범위의 회차 목록과 등록·수정·완료·삭제 흐름을 연결한다.
function WorkspaceEpisodes({ initialMode, workspace, selector }) {
  const api = workspace ? teamEpisodeApi(workspace.workspaceId) : { getEpisodes, getStageOptions: getEpisodeStageOptions, createEpisode, updateEpisode, updateEpisodeCompletion, deleteEpisode };
  const navigate = useNavigate();
  const location = useLocation();
  const [items, setItems] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [stageOptions, setStageOptions] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const loadVersion = useRef(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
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
  // AI작성: 전체 완료 및 일괄 삭제 요청 중 중복 실행을 막는다.
  const [bulkSaving, setBulkSaving] = useState(false);
  // AI작성: 사용자가 확인한 완료 회차만 삭제하도록 대상을 보관한다.
  const [bulkDeleteTargets, setBulkDeleteTargets] = useState(null);
  // AI작성: 목록에서 수정 중인 회차명과 저장 상태를 관리한다. 입력란 높이는 표 행이 늘어나지 않도록 제한한다.
  const [editingId, setEditingId] = useState(null);
  const [editingLabel, setEditingLabel] = useState("");
  const [labelSaving, setLabelSaving] = useState(false);
  // AI작성: 목록에서 수정 중인 마감일과 저장 상태를 관리한다.
  const [editingDateId, setEditingDateId] = useState(null);
  const [editingDate, setEditingDate] = useState("");
  const [dateSaving, setDateSaving] = useState(false);

  // AI작성: 서버 목록을 다시 불러와 성공한 변경을 반영한다.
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
    } catch { if (requestVersion === loadVersion.current) { setLoadError(true); setError("회차 목록을 불러오지 못했습니다. 다시 시도해 주세요."); } }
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
    if (workspace) return (await getWorkspaceStages(workspace.workspaceId)).data.data.stages.map(stage => stage.name);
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
  // AI작성: 필터와 관계없이 전체 회차의 완료 상태를 일괄 변경한다.
  async function toggleAll() {
    const target = !allItems.every(item => item.isCompleted);
    const targets = allItems.filter(item => !!item.isCompleted !== target);
    setBulkSaving(true); setError("");
    let failed = 0;
    for (const item of targets) {
      try { await api.updateEpisodeCompletion(item.episodeId, target); }
      catch { failed += 1; }
    }
    await load();
    if (failed) setError(`${failed}개 회차의 완료 상태를 변경하지 못했습니다. 다시 시도해 주세요.`);
    setBulkSaving(false);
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
    } catch (e) { await load(); setError(e.response?.data?.error?.code === "STAGE-409" ? "다른 곳에서 회차가 변경되어 최신 목록을 불러왔어요. 다시 확인해 주세요." : "작업 단계를 변경하지 못했습니다. 다시 시도해 주세요."); }
  }
  // AI작성: 회차명을 검증한 뒤 기존 수정 API로 저장한다.
  async function saveLabel(item) {
    const label = editingLabel.trim();
    if (!label || label.length > MAX_EPISODE_LABEL_LENGTH) { setError(`회차명은 1~${MAX_EPISODE_LABEL_LENGTH}자로 입력해 주세요.`); return; }
    if (label === item.episodeLabel) { setEditingId(null); return; }
    setLabelSaving(true); setError("");
    try { await api.updateEpisode(item.episodeId, { version: item.version, episodeLabel: label }); setEditingId(null); await load(); }
    catch (e) { if (e.response?.data?.error?.code === "STAGE-409") { setEditingId(null); await load(); setError("다른 곳에서 회차가 변경되어 최신 목록을 불러왔어요. 다시 확인해 주세요."); } else setError(e.response?.data?.error?.code === "RESOURCE-002" ? "이미 존재하는 회차명입니다." : "회차명을 변경하지 못했습니다. 다시 시도해 주세요."); }
    finally { setLabelSaving(false); }
  }
  // AI작성: 선택한 마감일을 저장하고 목록을 갱신한다.
  async function saveDate(item, date) {
    setDateSaving(true); setError("");
    try { await api.updateEpisode(item.episodeId, { version: item.version, dueDate: date || null }); setEditingDateId(null); await load(); }
    catch (e) { if (e.response?.data?.error?.code === "STAGE-409") { setEditingDateId(null); await load(); setError("다른 곳에서 회차가 변경되어 최신 목록을 불러왔어요. 다시 확인해 주세요."); } else setError("마감일을 변경하지 못했습니다. 다시 시도해 주세요."); }
    finally { setDateSaving(false); }
  }
  // AI작성: 사용자가 확인한 회차만 삭제한다.
  async function remove() {
    if (!selected) return;
    setSaving(true);
    try { await api.deleteEpisode(selected.episodeId); setModal(""); setSelected(null); await load(); if (initialMode) navigate("/episodes", { replace: true }); }
    catch { setError("회차를 삭제하지 못했습니다. 다시 시도해 주세요."); }
    finally { setSaving(false); }
  }
  // AI작성: 등록 또는 삭제 모달을 닫는다.
  function close() { setModal(""); setSelected(null); if (initialMode) navigate("/episodes"); }
  // AI작성: 미완료 회차를 먼저 표시하고 각 그룹을 등록 순서대로 정렬한다.
  const shown = items;
  const currentPage = Math.min(page, totalPages);
  const pageItems = shown;
  const completedCount = allItems.filter(item => item.isCompleted).length;
  // AI작성: 페이지 번호를 다섯 개씩 묶어 이전·다음 묶음으로 이동한다.
  const firstPage = Math.floor((currentPage - 1) / PAGE_GROUP_SIZE) * PAGE_GROUP_SIZE + 1;
  useEffect(() => { setPage(currentPage); }, [currentPage]);
  // AI작성: 작업 화면 공통 여백을 사용해 다른 메뉴와 제목 위치를 맞춘다.
  return <div className="workspace page-workspace episode-workspace" onClick={event => event.stopPropagation()}><main className="main">
    {/* AI작성: 좁은 화면에서는 단계 이동 선택을 유지한 요약을 표시한다. */}
    <style>{`.episode-stage-compact{display:none}.episode-stage-summary{display:inline-flex;flex-wrap:wrap;justify-content:center;gap:5px;align-items:center}.episode-stage-summary select{max-width:120px}@media(max-width:700px){.episode-stage-compact{display:block}.episode-stage-full{display:none}}`}</style>
    {/* AI작성: 회차 관리 제목에 클랩보드 아이콘과 민트색 포인트를 더한다. */}
    <div className="episode-heading"><PageTitle icon={Clapperboard} title="회차 관리" description="작업 단계와 마감일을 관리하세요." /><button type="button" className="primary episode-add" onClick={() => { setSelected(null); setModal("create"); }}>＋ 회차 추가</button></div>
    {/* AI작성: 완료 상태 탭과 검색을 제목 아래에 두고 기존 단계 필터와 일괄 관리도 제공한다. */}
    <EpisodeToolbar selector={selector} statusFilter={statusFilter} onStatusChange={setStatusFilter} searchInput={searchInput} onSearchInputChange={setSearchInput} onSearch={setSearch} filter={filter} onFilterChange={setFilter} stageOptions={stageOptions} episodeCount={allItems.length} completedCount={completedCount} bulkSaving={bulkSaving} loading={loading} loadError={loadError} onToggleAll={toggleAll} onRemoveCompleted={() => setBulkDeleteTargets(allItems.filter(item => item.isCompleted))} />
    {error && <p role="alert">{error} <button onClick={load}>다시 시도</button></p>}
    {/* AI작성: 회차 목록의 제목과 내용을 열 가운데에 정렬한다. */}
    <p className="episode-scroll-hint">표를 좌우로 스크롤해 더 보기 ↔</p>
    {loading ? <p role="status">회차 목록을 불러오는 중입니다.</p> : !loadError && <div className="card table episode-table-card"><table className="episode-list-table"><colgroup><col style={{ width: "25%" }} /><col style={{ width: "37%" }} /><col style={{ width: "14%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /></colgroup><thead><tr><th>회차명</th><th>작업 단계</th><th>마감일</th><th>남은 기간</th><th>관리</th></tr></thead><tbody>
      {/* AI작성: 회차명·작업 단계·마감일 편집과 삭제 동작을 각 행에 연결한다. */}
      {pageItems.map(item => (
        <tr key={item.episodeId} className={item.isCompleted ? "episode-completed" : undefined}>
          <td><div className="episode-label-cell">
            {editingId === item.episodeId ? (
              <input autoFocus className="episode-label-input" aria-label="회차명 수정"
                value={editingLabel} maxLength={MAX_EPISODE_LABEL_LENGTH} disabled={labelSaving}
                onChange={e => setEditingLabel(e.target.value)}
                onKeyDown={e => { if (e.nativeEvent.isComposing) return; if (e.key === "Enter") saveLabel(item); if (e.key === "Escape") { setEditingId(null); setError(""); } }}
                onBlur={() => { if (!labelSaving) saveLabel(item); }} />
            ) : (
              <span className="episode-editable episode-label" title={`${item.episodeLabel} - 더블클릭하여 수정`}
                onDoubleClick={() => { setEditingId(item.episodeId); setEditingLabel(item.episodeLabel); setError(""); }}>
                <span className="episode-label-text">{item.episodeLabel}</span>
              </span>
            )}
          </div></td>
          <td><StageProgress item={item} onChange={changeStage} /></td>
          <td>{editingDateId === item.episodeId ? (
            <input autoFocus type="date" className="episode-date-input" aria-label="마감일 수정"
              value={editingDate} disabled={dateSaving}
              onChange={e => { setEditingDate(e.target.value); saveDate(item, e.target.value); }}
              onBlur={() => { if (!dateSaving) setEditingDateId(null); }}
              onKeyDown={e => { if (e.key === "Escape") setEditingDateId(null); }} />
          ) : (
            <span className="episode-editable" title="더블클릭하여 마감일 수정"
              onDoubleClick={() => { setEditingDate(item.dueDate || ""); setEditingDateId(item.episodeId); }}>
              {item.dueDate ? item.dueDate.replaceAll("-", ".") : "미정"}
            </span>
          )}</td>
          <td>{deadline(item).remaining}</td>
          <td><button type="button" disabled={saving} onClick={() => openEpisodeStages(item)}>단계 편집</button><button type="button" className="episode-delete-button" onClick={() => { setSelected(item); setModal("delete"); }}>삭제</button></td>
        </tr>
      ))}
    </tbody></table>{/* AI작성: 빈 목록을 안내 문구와 충분한 여백으로 표시한다. */}
    {shown.length === 0 && <div className="episode-empty"><p className="episode-empty-title">{allItems.length ? "조건에 맞는 회차가 없어요" : "아직 등록된 회차가 없어요"}</p><p className="episode-empty-description">{allItems.length ? "검색어나 작업 단계를 바꿔 다시 확인해 보세요." : "첫 회차를 등록하고 작업을 시작해 보세요."}</p></div>}</div>}
    {/* AI작성: 검색 결과가 9개를 넘으면 페이지를 이동한다. */}
    {!loading && !loadError && totalPages > 1 && <EpisodePagination currentPage={currentPage} firstPage={firstPage} totalPages={totalPages} onPageChange={setPage} />}
    {/* AI작성: 일괄 삭제도 개별 삭제와 같은 확인 모달을 사용한다. */}
    {bulkDeleteTargets && <ConfirmModal title="완료 회차 삭제 확인" confirmLabel="삭제" onConfirm={removeCompleted} onClose={() => setBulkDeleteTargets(null)} busy={bulkSaving} danger><p>완료된 회차 <b>{bulkDeleteTargets.length}개</b>를 모두 삭제합니다.</p></ConfirmModal>}
    {modal === "create" && <EpisodeCreate episode={selected} onSave={save} onClose={close} saving={saving} loadDefaults={loadEpisodeDefaults} />}
    {modal === "stages" && selected && <EpisodeStageEditor episode={selected} onSave={saveEpisodeStages} onReload={getLatestEpisode} onClose={close} />}
    {modal === "delete" && selected && <EpisodeDelete episode={selected} onDelete={remove} onClose={close} saving={saving} />}
  </main></div>;
}
