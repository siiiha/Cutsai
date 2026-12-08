import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Clapperboard, UserRound, X } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import Pagination from "../components/Pagination.jsx";
import ConfirmModal from "../components/ConfirmModal.jsx";
import StageEditor, { validateStages } from "../components/StageEditor.jsx";
import { getDefaultWorkspaceStages, getWorkspaceStages, updateWorkspaceStages } from "../api/episodeApi.js";
import { getEpisodeStageOptions } from "../api/episodeApi.js";
import { createEpisode, deleteEpisode, getEpisodes, updateEpisode, updateEpisodeCompletion, getTeamWorkspaces, getDefaultWorkspace, updateDefaultWorkspace, createTeamWorkspace, teamEpisodeApi, rotateTeamInvitation, getTeamMembers, removeTeamMember, deleteTeamWorkspace } from "../api/episodeApi.js";
import EpisodeCreate, { EpisodeStageEditor } from "./EpisodeCreatePage.jsx";
import EpisodeDelete from "./EpisodeDeletePage.jsx";
import { daysUntil, formatDDay } from "./dashboardModel.js";

// AI작성: 회차 목록의 페이지당 표시 개수를 관리한다.
const EPISODES_PER_PAGE = 9;

// AI작성: 선택한 단계까지 완료 표시하며 단계 버튼을 연결선 위에 표시한다.
function StageProgress({ item, onChange }) {
  const stages = item.stages || [];
  const current = stages.findIndex(stage => stage.stageId === item.currentStageId);
  if (current < 0) return <span>{item.stage}</span>;
  return <div className={`episode-stages-scroll${stages.length > 8 ? " has-many-stages" : ""}`}><div role="group" aria-label={`${item.episodeLabel} 작업 단계`} className="episode-stages">{stages.map((stage, index) => {
    const done = item.isCompleted || index < current;
    const selected = !item.isCompleted && index === current;
    return <div key={stage.stageId} className={`episode-stage${done ? " is-done" : ""}${selected ? " is-current" : ""}`}>{index > 0 && <span aria-hidden="true" className="episode-stage-line" />}<button type="button" className="episode-stage-button" aria-label={`${stage.name}까지 완료`} aria-pressed={done} onClick={() => onChange(item, index)}>{done ? "✓" : ""}</button><span className="episode-stage-label">{stage.name}</span></div>;
  })}</div></div>;
}

// AI작성: 완료 상태와 서울 날짜 기준 남은 기간 및 색상을 구한다.
function deadline(item) {
  if (item.isCompleted) return { remaining: "완료", color: "#64776b" };
  const dDay = daysUntil(item.dueDate);
  return { remaining: dDay === null ? "—" : formatDDay(dDay), color: dDay === null ? "#64776b" : dDay > 0 ? "#087744" : dDay === 0 ? "#805500" : "#a52342" };
}

// AI작성: 회차 검색과 필터, 전체 회차에 대한 일괄 작업 도구를 표시한다.
function EpisodeToolbar({ selector, statusFilter, onStatusChange, searchInput, onSearchInputChange, onSearch, filter, onFilterChange, stageOptions, completedCount, bulkSaving, loading, loadError, onRemoveCompleted, onAdd }) {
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
      {/* AI작성: 회차 추가와 완료 회차 삭제 버튼의 크기와 글자 크기를 맞춘다. */}
      <style>{`.episode-bulk .episode-bulk-delete,.episode-bulk .episode-add{width:120px;height:38px;padding:0 8px;font-size:13px}.episode-bulk .episode-add{background:#00dc64;border-color:#00dc64;color:#151a17;font-weight:700}`}</style>
      <button type="button" className="episode-bulk-delete" onClick={onRemoveCompleted} disabled={bulkSaving || loading || loadError || !completedCount}>
        완료 회차 삭제
      </button>
      <button type="button" className="primary episode-add" onClick={onAdd}>＋ 회차 추가</button>
    </div>
  </div>;
}

// AI작성: 참여 작업방을 불러오고 선택한 범위마다 회차 화면 상태를 분리한다.
export default function Episodes({ initialMode }) {
  const location = useLocation();
  const [workspaces, setWorkspaces] = useState([]);
  const [workspace, setWorkspace] = useState(null);
  // AI작성: 기본방 설정은 현재 조회 중인 작업방과 별도로 관리한다.
  const [defaultWorkspaceId, setDefaultWorkspaceId] = useState(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [defaultSaving, setDefaultSaving] = useState(false);
  const workspaceInitialized = useRef(false);
  const workspaceRequest = useRef(0);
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
  // AI작성: 내보낼 팀원을 확인 모달에서 보관한다.
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [confirmDeleteWorkspace, setConfirmDeleteWorkspace] = useState(false);
  const [stageDraft, setStageDraft] = useState([]);
  // AI작성: 닫을 때 실제로 변경된 단계만 저장한다.
  const savedStageDraft = useRef("");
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
    try { const data = (await withWorkspaceRecovery(() => getWorkspaceStages(workspace.workspaceId))).data.data; const draft = draftStages(data.stages); setStageDraft(draft); savedStageDraft.current = JSON.stringify(draft); setStageVersion(data.version); setStageConflict(false); }
    catch { setStageError("기본 단계를 불러오지 못했어요. 다시 시도해 주세요."); }
    finally { setStageBusy(false); }
  }

  // AI작성: 생성자만 최신 조회 버전으로 단계 목록을 저장한다.
  async function saveWorkspaceStages() {
    const validation = validateStages(stageDraft);
    if (validation) { setStageOpen(true); setStageError(validation); return false; }
    setStageBusy(true); setStageError("");
    try {
      await withWorkspaceRecovery(() => updateWorkspaceStages(workspace.workspaceId, { version: stageVersion, stages: stageDraft.map(({ stageId, name: stageName }) => ({ ...(stageId != null ? { stageId } : {}), name: stageName.trim() })) }));
      setStageOpen(false); setTeamMessage("기본 단계를 저장했어요."); return true;
    } catch (error) {
      if (error.response?.status === 409) { setStageConflict(true); setStageError("다른 곳에서 먼저 수정했어요. 최신 내용을 불러와 확인해 주세요."); }
      else setStageError(error.response?.data?.error?.message || "기본 단계를 저장하지 못했어요.");
      setStageOpen(true); return false;
    } finally { setStageBusy(false); }
  }

  // AI작성: 변경한 단계는 닫기 전에 저장하고 실패하면 편집 화면을 유지한다.
  async function closeWorkspaceManage() {
    if (stageBusy || teamBusy) return;
    if (stageVersion !== null && JSON.stringify(stageDraft) !== savedStageDraft.current) {
      if (stageConflict) { setStageOpen(true); return; }
      if (!await saveWorkspaceStages()) return;
    }
    setStageOpen(false); setStageVersion(null); setStageError(""); setShowMembers(false);
  }

  // AI작성: 기본방과 참여 목록을 함께 조회하고 접근할 수 없는 선택을 해제한다.
  async function refreshWorkspaces() {
    const version = ++workspaceRequest.current;
    try {
      const [roomsResponse, defaultResponse] = await Promise.all([getTeamWorkspaces(), getDefaultWorkspace()]);
      if (version !== workspaceRequest.current) return;
      const rooms = roomsResponse.data.data.items;
      const defaultId = defaultResponse.data.data.workspaceId;
      const firstLoad = !workspaceInitialized.current;
      setWorkspaces(rooms); setDefaultWorkspaceId(defaultId);
      setWorkspace(current => {
        const requested = firstLoad ? (requestedWorkspace.current ?? defaultId) : current?.workspaceId;
        return requested != null ? rooms.find(room => String(room.workspaceId) === String(requested)) || null : null;
      });
      requestedWorkspace.current = null; workspaceInitialized.current = true;
      setWorkspaceError("");
    } catch { if (version === workspaceRequest.current) setWorkspaceError("작업방 설정을 불러오지 못했어요. 다시 시도해 주세요."); }
    finally { if (version === workspaceRequest.current) setWorkspaceLoading(false); }
  }

  // AI작성: 작업방 API에서 404가 발생하면 참여 목록과 기본방을 다시 확인한다.
  async function withWorkspaceRecovery(operation) {
    try { return await operation(); }
    catch (error) {
      if (error.response?.status === 404) await refreshWorkspaces();
      throw error;
    }
  }

  // AI작성: 진입과 창 복귀 시 계정의 최신 기본방 및 참여 상태를 확인한다.
  useEffect(() => {
    refreshWorkspaces();
    window.addEventListener("focus", refreshWorkspaces);
    return () => { workspaceRequest.current += 1; window.removeEventListener("focus", refreshWorkspaces); };
  }, []);

  // AI작성: 서버 저장에 성공한 경우에만 기본방 표시를 변경한다.
  async function saveDefaultWorkspace(next) {
    if (defaultSaving || (next === null ? defaultWorkspaceId === null : String(defaultWorkspaceId) === String(next))) return;
    // AI작성: 저장 전 시작된 조회가 성공 응답을 덮어쓰지 않도록 무효화한다.
    workspaceRequest.current += 1;
    setDefaultSaving(true); setWorkspaceError("");
    try {
      const response = await updateDefaultWorkspace(next);
      // AI작성: 저장 중 시작된 조회도 이전 설정을 덮어쓰지 못하게 한다.
      workspaceRequest.current += 1;
      setDefaultWorkspaceId(response.data.data.workspaceId);
    } catch (error) {
      if (error.response?.status === 404) await refreshWorkspaces();
      setWorkspaceError("기본 작업방을 저장하지 못했어요. 다시 확인해 주세요.");
    } finally { setDefaultSaving(false); }
  }

  // AI작성: 방이 바뀌면 팀원 목록과 이전 안내를 초기화한다.
  useEffect(() => { setMembers([]); setShowMembers(false); setMemberToRemove(null); setStageOpen(false); setConfirmDeleteWorkspace(false); setTeamMessage(""); }, [workspace?.workspaceId]);

  // AI작성: 방 생성자가 복사할 때마다 새 링크를 발급하고 클립보드에 복사한다.
  async function copyInvitation() {
    setTeamBusy(true); setTeamMessage("");
    let issued = false;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("clipboard unavailable");
      const token = (await withWorkspaceRecovery(() => rotateTeamInvitation(workspace.workspaceId))).data.data.token;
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
    try { setMembers((await withWorkspaceRecovery(() => getTeamMembers(workspace.workspaceId))).data.data.items); setShowMembers(true); }
    catch { setTeamMessage("팀원 목록을 불러오지 못했어요."); }
    finally { setTeamBusy(false); }
  }

  // AI작성: 내보내기와 초대 링크 재발급을 서버에서 한 번에 처리한다.
  async function removeMember() {
    const member = memberToRemove;
    if (!member || teamBusy) return;
    setTeamBusy(true); setTeamMessage("");
    try { await withWorkspaceRecovery(() => removeTeamMember(workspace.workspaceId, member.memberId)); setMembers(previous => previous.filter(item => item.memberId !== member.memberId)); setTeamMessage("팀원을 내보내고 초대 링크를 재발급했어요."); }
    catch { setTeamMessage("팀원을 내보내지 못했어요."); }
    finally { setMemberToRemove(null); setTeamBusy(false); }
  }

  // AI작성: 생성자가 삭제를 확인한 작업방을 서버에서 제거하고 개인 회차로 되돌아간다.
  async function removeWorkspace() {
    if (!workspace || teamBusy) return;
    setTeamBusy(true);
    try {
      await withWorkspaceRecovery(() => deleteTeamWorkspace(workspace.workspaceId));
      setWorkspaces(previous => previous.filter(room => room.workspaceId !== workspace.workspaceId));
      setConfirmDeleteWorkspace(false); setShowMembers(false); setWorkspace(null);
      await refreshWorkspaces();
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
    {/* AI작성: 각 작업방의 이동과 기본방 지정 버튼을 독립적으로 배치한다. */}
    {/* AI작성: 목록 너비를 선택 버튼에 맞추고 방 이동 호버를 글자로 표시한다. */}
    <style>{`.workspace-selector-menu{width:100%;min-width:100%;max-width:none}.workspace-selector-menu .workspace-choice .workspace-choice-open:hover,.workspace-selector-menu .workspace-choice .workspace-choice-open:focus-visible{color:var(--studio-green);font-weight:700}`}</style>
    <style>{`.workspace-selector-menu .workspace-choice{display:flex;align-items:stretch}.workspace-selector-menu .workspace-choice .workspace-choice-open{flex:1;min-width:0;width:auto}.workspace-selector-menu .workspace-choice .workspace-choice-default{flex:none;width:44px;min-width:44px;justify-content:center;padding:8px;color:#aab4ad;font-size:14px}.workspace-selector-menu .workspace-choice .workspace-choice-default span{opacity:0}.workspace-selector-menu .workspace-choice .workspace-choice-default:hover span,.workspace-selector-menu .workspace-choice .workspace-choice-default:focus-visible span,.workspace-selector-menu .workspace-choice .workspace-choice-default[aria-pressed="true"] span{opacity:1}.workspace-selector-menu .workspace-choice .workspace-choice-default[aria-pressed="true"]{color:#087744}.workspace-selector-menu .workspace-choice button:hover,.workspace-selector-menu .workspace-choice button:focus-visible{background:transparent}.workspace-selector-menu .workspace-choice button:focus-visible{outline:2px solid var(--studio-green);outline-offset:-2px}.workspace-selector-menu .workspace-choice .workspace-choice-default:disabled{cursor:default}`}</style>
    <div className="workspace-selector" ref={menuRef}>
      <button type="button" className="workspace-selector-trigger" aria-haspopup="true" aria-expanded={menuOpen} onClick={() => setMenuOpen(open => !open)}><span>{workspace?.name || "내 작업방"}</span><span aria-hidden="true">▾</span></button>
      {menuOpen && <div className="workspace-selector-menu">
        <div className="workspace-choice"><button type="button" className="workspace-choice-open" onClick={() => { setWorkspace(null); setMenuOpen(false); }}>내 작업방</button><button type="button" className="workspace-choice-default" disabled={defaultSaving} aria-pressed={defaultWorkspaceId === null} aria-label="내 작업방을 기본방으로 설정" onClick={() => saveDefaultWorkspace(null)}><span aria-hidden="true">✓</span></button></div>
        {workspaces.map(room => <div className="workspace-choice" key={room.workspaceId}><button type="button" className="workspace-choice-open" onClick={() => { setWorkspace(room); setMenuOpen(false); }}>{room.name}</button><button type="button" className="workspace-choice-default" disabled={defaultSaving} aria-pressed={String(room.workspaceId) === String(defaultWorkspaceId)} aria-label={`${room.name}을 기본방으로 설정`} onClick={() => saveDefaultWorkspace(room.workspaceId)}><span aria-hidden="true">✓</span></button></div>)}
        <button type="button" className="workspace-create" onClick={openWorkspaceCreate}>+ 작업방 만들기</button>
      </div>}
    </div>
    {/* AI작성: 방 생성자 여부에 따라 관리 또는 멤버 조회 버튼을 표시한다. */}
    {workspace && <button type="button" disabled={teamBusy} onClick={openMembers}>{workspace.isOwner ? "작업방 관리" : "작업방 멤버"}</button>}
    {/* AI작성: 조회할 방 전환과 기본방 지정·해제를 구분한다. */}
    {/* AI작성: 초대와 팀원 처리 결과를 공통 안내 모달로 보여준다. */}
    {teamMessage && <ConfirmModal title="안내" showCancel={false} onConfirm={() => setTeamMessage("")} onClose={() => setTeamMessage("")}><p>{teamMessage}</p></ConfirmModal>}
    {/* AI작성: 작업방 관리 안에 팀원과 생성자 전용 기능을 모아 표시한다. */}
    {/* AI작성: 회차 추가와 같은 모달 안에서 작업방 정보와 기본 단계를 관리한다. */}
    <style>{`
      /* AI작성: 회차 추가 모달의 크기와 버튼 스타일에 맞춰 관리 화면을 정렬한다. */
      .workspace-manage.workspace-manage-redesign{width:min(380px,calc(100vw - 32px));max-height:calc(100dvh - 32px);overflow-y:auto;padding:22px}
      .workspace-manage-redesign .workspace-manage-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}
      /* AI작성: 작업방 관리와 회차 등록 제목의 크기와 굵기를 동일하게 표시한다. */
      .workspace-manage-redesign .workspace-manage-heading h2,.episode-workspace .episode-form:not([aria-label])>h2{font-size:20px;font-weight:700;line-height:1.3}
      .workspace-manage-redesign .workspace-manage-heading h2{margin:0;text-align:left}
      .workspace-manage-redesign .workspace-manage-heading button{flex:none;font-size:13px}
      /* AI작성: 초대 버튼에 옅은 테마 색상을 적용해 강조를 줄인다. */
      .workspace-manage-redesign .workspace-manage-heading .primary{background:#e8f9ef;border-color:#ccebd8;color:var(--studio-green)}
      .workspace-manage-redesign .workspace-manage-name{margin:6px 0 16px;color:#718379;font-size:13px;overflow-wrap:anywhere}
      .workspace-manage-redesign .workspace-member-list{border-top:1px solid var(--studio-border);border-bottom:1px solid var(--studio-border)}
      .workspace-manage-redesign .workspace-member-row{min-height:52px;border:0}
      .workspace-manage-redesign .workspace-member-row+.workspace-member-row{border-top:1px solid #edf3ef}
      .workspace-manage-redesign .workspace-member-name{font-size:14px;font-weight:700}
      .workspace-manage-redesign .workspace-member-owner{margin-left:4px;font-size:12px;font-weight:400}
      .workspace-manage-redesign .workspace-member-remove{padding:0;margin-right:10px;border:0;background:transparent;color:#718379;font-size:12px;font-weight:500}
      .workspace-manage-redesign .workspace-manage-stages{margin-top:18px}
      /* AI작성: 회차 추가 모달의 단계 목록과 같은 제목 크기와 여백을 사용한다. */
      .workspace-manage-redesign .workspace-manage-stages .stage-editor-create{margin-top:6px}.workspace-manage-redesign .workspace-manage-stages .stage-editor-create legend{font-size:15px;font-weight:700}
      .workspace-manage-redesign .workspace-stage-toggle{display:flex;align-items:center;justify-content:space-between;width:100%;text-align:left}
      /* AI작성: 작업 단계 제목 옆 화살표로 편집 영역을 접고 펼친다. */
      .workspace-manage-redesign .workspace-stage-toggle{justify-content:flex-start;gap:8px;height:auto;padding:0;border:0;background:transparent;font-size:15px;font-weight:700}
      .workspace-manage-redesign .workspace-manage-stages .stage-editor-create legend{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
      /* AI작성: 목록 마지막 줄에 단계 추가와 저장을 양쪽으로 배치한다. */
      .workspace-manage-redesign .stage-editor-create .stage-editor-add{width:100%}
      .workspace-manage-redesign .stage-editor-create .stage-editor-row button{width:32px;font-size:15px;font-weight:400}
      .workspace-manage-redesign .stage-editor-create .stage-editor-row button svg{width:14px;height:14px;stroke-width:2}
      .workspace-manage-redesign .workspace-manage-footer{display:flex;align-items:center;justify-content:flex-end;gap:10px;margin-top:20px}
      .workspace-manage-redesign .workspace-delete-link{margin-right:auto;padding:0;border:0;background:transparent;color:#a6253b}
      @media(max-width:360px){.workspace-manage.workspace-manage-redesign{padding:18px}.workspace-manage-redesign .workspace-manage-heading{flex-wrap:wrap}}
    `}</style>
    {showMembers && workspace && <div className="modalshade workspace-create-modal"><div className="card modal workspace-manage workspace-manage-redesign" role="dialog" aria-modal="true" aria-labelledby="team-members-title">
      <div className="workspace-manage-heading"><h2 id="team-members-title">작업방 관리</h2>{workspace.isOwner && <button type="button" className="primary" disabled={teamBusy} onClick={copyInvitation}>초대 링크 복사</button>}</div>
      <p className="workspace-manage-name">{workspace.name}</p>
      <ul className="workspace-member-list" aria-label="팀원 목록">{[...members].sort((a, b) => Number(b.isOwner) - Number(a.isOwner)).map(member => <li className="workspace-member-row" key={member.memberId}><span className="workspace-member-icon"><UserRound size={20} aria-hidden="true" /></span><span className="workspace-member-name">{member.nickname || "팀원"} {member.isOwner && <span className="workspace-member-owner">방 생성자</span>}</span>{workspace.isOwner && !member.isOwner && <button type="button" className="workspace-member-remove" disabled={teamBusy} onClick={() => setMemberToRemove(member)}>내보내기</button>}</li>)}</ul>
      {workspace.isOwner && <div className="workspace-manage-stages"><button type="button" className="workspace-stage-toggle" aria-expanded={stageOpen} disabled={stageBusy} onClick={() => { if (stageOpen) { setStageOpen(false); return; } setStageOpen(true); if (stageVersion === null) { setStageDraft([]); setStageConflict(false); loadWorkspaceStages(); } }}>작업 단계 <span aria-hidden="true">{stageOpen ? "▴" : "▾"}</span></button>
        {stageOpen && <form onSubmit={event => event.preventDefault()}>{stageBusy && <p role="status">작업 단계를 불러오는 중이에요.</p>}{stageVersion !== null && <StageEditor listLayout stages={stageDraft} onChange={setStageDraft} disabled={stageBusy || stageConflict} description="변경한 기본 단계는 새로 만드는 회차부터 적용돼요." />}{stageError && <p role="alert">{stageError}</p>}{(stageConflict || stageVersion === null) && !stageBusy && <button type="button" onClick={loadWorkspaceStages}>최신 내용 불러오기</button>}</form>}
      </div>}
      {/* AI작성: 회차 추가 모달처럼 닫기와 저장을 오른쪽에 나란히 배치한다. */}
      <div className="workspace-manage-footer">{workspace.isOwner && <button type="button" className="workspace-delete-link" disabled={teamBusy || stageBusy} onClick={() => setConfirmDeleteWorkspace(true)}>작업방 삭제</button>}<button type="button" disabled={teamBusy || stageBusy} onClick={closeWorkspaceManage}>닫기</button>{workspace.isOwner && <button type="button" className="primary" disabled={teamBusy || stageBusy || stageConflict || stageVersion === null || JSON.stringify(stageDraft) === savedStageDraft.current} onClick={closeWorkspaceManage}>{stageBusy ? "저장 중" : "저장"}</button>}</div>
    </div></div>}
    {/* AI작성: 내보내기 전에 대상과 초대 링크 재발급을 확인한다. */}
    {memberToRemove && <ConfirmModal title="팀원 내보내기" confirmLabel="내보내기" onConfirm={removeMember} onClose={() => setMemberToRemove(null)} busy={teamBusy} danger><p><b>{memberToRemove.nickname || "팀원"}</b>님을 내보낼까요? 기존 초대 링크는 사용할 수 없게 됩니다.</p></ConfirmModal>}
    {confirmDeleteWorkspace && workspace && <ConfirmModal title="작업방 삭제 확인" confirmLabel="삭제" onConfirm={removeWorkspace} onClose={() => setConfirmDeleteWorkspace(false)} busy={teamBusy} danger><p><b>{workspace.name}</b> 작업방과 방에 속한 회차가 모두 삭제됩니다. 계속할까요?</p></ConfirmModal>}
    {workspaceError && !creating && <p role="alert">{workspaceError}</p>}
    {/* AI작성: 방 생성과 회차 편집의 단계 목록에 같은 스타일과 포커스 표시를 적용한다. */}
    <style>{`
      /* AI작성: 회차 추가와 작업방 관리 모달의 너비와 제목 크기를 사용한다. */
      .workspace-create-form{width:min(380px,calc(100vw - 32px));max-width:calc(100vw - 32px);min-width:0;max-height:calc(100dvh - 32px);overflow-y:auto}
      .workspace-create-form h2{font-size:20px;font-weight:700;line-height:1.3}.workspace-create-form>label.field{font-size:15px;font-weight:700}
      .stage-editor-create{min-width:0;border:0;padding:0;margin:20px 0}.stage-editor-create legend{font-size:15px;font-weight:700}
      .stage-editor-description{margin:5px 0 10px;font-size:13px;color:#718379}.stage-editor-list{border:1px solid var(--studio-border);border-radius:10px;overflow:hidden}.stage-editor-list.is-scrollable{overflow-y:auto;max-height:40vh}
      .stage-editor-row{display:flex;align-items:center;gap:2px;min-width:0;padding:4px 8px;border-bottom:1px solid var(--studio-border)}
      .stage-editor-number{flex:none;display:grid;place-items:center;width:28px;color:#718379;font-size:13px;font-weight:700}
      .stage-editor-create .stage-editor-row input{min-width:0;flex:1;width:auto;height:40px;padding:0 8px;border:1px solid transparent;background:transparent;font-weight:600}
      .stage-editor-create .stage-editor-row input:focus-visible{outline:2px solid var(--studio-green);outline-offset:-2px;background:#fff}
      .stage-editor-create .stage-editor-row button{flex:none;display:grid;place-items:center;width:40px;height:40px;padding:0;border:1px solid transparent;background:transparent;color:#58635d;font-size:18px;cursor:pointer}
      .stage-editor-create .stage-editor-row button:not(:disabled):hover{background:#e8f9ef;color:#087744}.stage-editor-create .stage-editor-row button:focus-visible,.stage-editor-create .stage-editor-add:focus-visible{outline:2px solid var(--studio-green);outline-offset:-2px}
      .stage-editor-create .stage-editor-row button:disabled{opacity:.3;cursor:not-allowed}
      .stage-editor-create .stage-editor-add{width:100%;height:44px;padding:0 16px;border:0;border-radius:0;background:transparent;color:#087744;text-align:left;cursor:pointer}.stage-editor-create .stage-editor-add:not(:disabled):hover{background:#e8f9ef}.stage-editor-create .stage-editor-add:disabled{opacity:.4;cursor:not-allowed}
      .workspace-create-form .actions{justify-content:flex-end}@media(max-width:360px){.stage-editor-row{padding:4px}.stage-editor-number{width:22px}.stage-editor-create .stage-editor-row button{width:36px}}
      /* AI작성: 기본 단계 이동과 삭제 아이콘을 다른 단계 편집 화면과 통일한다. */
      .workspace-create-form .stage-editor-create .stage-editor-row button{width:32px;font-size:15px;font-weight:400}.workspace-create-form .stage-editor-create .stage-editor-row button svg{width:14px;height:14px;stroke-width:2}
    `}</style>
    {creating && <div className="modalshade workspace-create-modal"><form className="card modal workspace-create-form" onSubmit={submitWorkspace} role="dialog" aria-modal="true" aria-labelledby="workspace-create-title"><h2 id="workspace-create-title">작업방 만들기</h2><label className="field">작업방 이름<input autoFocus value={name} maxLength={10} onChange={event => setName(event.target.value)} required /></label>{stageDraft.length > 0 && <StageEditor workspaceCreate stages={stageDraft} onChange={setStageDraft} disabled={stageBusy || savingWorkspace} />}{workspaceError && <p role="alert">{workspaceError}</p>}<div className="actions"><button type="button" disabled={savingWorkspace} onClick={() => { setCreating(false); setName(""); setWorkspaceError(""); }}>취소</button><button className="primary" disabled={savingWorkspace || stageBusy || !stageDraft.length}>{savingWorkspace ? "만드는 중" : "만들기"}</button></div></form></div>}
  </>;
  if (workspaceLoading) return <p role="status">작업방을 불러오는 중입니다.</p>;
  if (!workspaceInitialized.current) return <p role="alert">{workspaceError} <button type="button" onClick={() => { setWorkspaceLoading(true); refreshWorkspaces(); }}>다시 시도</button></p>;
  return <WorkspaceEpisodes key={workspace?.workspaceId ?? "personal"} workspace={workspace} selector={selector} initialMode={initialMode} onWorkspaceRefresh={refreshWorkspaces} withWorkspaceRecovery={withWorkspaceRecovery} />;
}

// AI작성: 선택 범위의 회차 목록과 등록·수정·완료·삭제 흐름을 연결한다.
function WorkspaceEpisodes({ initialMode, workspace, selector, onWorkspaceRefresh, withWorkspaceRecovery }) {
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
  const completedCount = allItems.filter(item => item.isCompleted).length;
  useEffect(() => { setPage(currentPage); }, [currentPage]);
  // AI작성: 작업 화면 공통 여백을 사용해 다른 메뉴와 제목 위치를 맞춘다.
  return <div className="workspace page-workspace episode-workspace" onClick={event => event.stopPropagation()}><main className="main">
    {/* AI작성: 여덟 단계까지 균등하게 배치하고 기존 초과 데이터만 가로로 확인한다. */}
    <style>{`.episode-stages-scroll{max-width:100%}.episode-stages-scroll .episode-stages{width:100%;min-width:0;max-width:none}.episode-stages-scroll .episode-stage{flex:1 1 0;min-width:0}.episode-stages-scroll .episode-stage-label{white-space:normal;overflow-wrap:anywhere}.episode-stages-scroll.has-many-stages{overflow-x:auto}.episode-stages-scroll.has-many-stages .episode-stages{width:max-content;min-width:100%}.episode-stages-scroll.has-many-stages .episode-stage{flex:1 0 48px}`}</style>
    {/* AI작성: 회차 관리 제목에 클랩보드 아이콘과 민트색 포인트를 더한다. */}
    <div className="episode-heading"><PageTitle icon={Clapperboard} title="회차 관리" description="작업 단계와 마감일을 관리하세요." /></div>
    {/* AI작성: 완료 상태 탭과 검색을 제목 아래에 두고 기존 단계 필터와 일괄 관리도 제공한다. */}
    <EpisodeToolbar selector={selector} statusFilter={statusFilter} onStatusChange={setStatusFilter} searchInput={searchInput} onSearchInputChange={setSearchInput} onSearch={setSearch} filter={filter} onFilterChange={setFilter} stageOptions={stageOptions} completedCount={completedCount} bulkSaving={bulkSaving} loading={loading} loadError={loadError} onRemoveCompleted={() => setBulkDeleteTargets(allItems.filter(item => item.isCompleted))} onAdd={() => { setSelected(null); setModal("create"); }} />
    {error && <p role="alert">{error} <button onClick={load}>다시 시도</button></p>}
    {/* AI작성: 저장되지 않은 단계 변경을 사용자가 확인하도록 안내한다. */}
    {stageConflictNotice && <ConfirmModal title="회차 정보가 변경되었어요" showCancel={false} onConfirm={() => setStageConflictNotice(false)} onClose={() => setStageConflictNotice(false)}><p>요청한 작업 단계를 저장하지 못했어요. 최신 목록을 확인하고 다시 시도해 주세요.</p></ConfirmModal>}
    {/* AI작성: 회차 목록의 제목과 내용을 열 가운데에 정렬한다. */}
    <p className="episode-scroll-hint">표를 좌우로 스크롤해 더 보기 ↔</p>
    {loading ? <p role="status">회차 목록을 불러오는 중입니다.</p> : !loadError && <div className="card table episode-table-card"><table className="episode-list-table"><colgroup><col style={{ width: "25%" }} /><col style={{ width: "37%" }} /><col style={{ width: "14%" }} /><col style={{ width: "12%" }} /><col style={{ width: "12%" }} /></colgroup><thead><tr><th>회차명</th><th>작업 단계</th><th>마감일</th><th>남은 기간</th><th>관리</th></tr></thead><tbody>
      {/* AI작성: 회차 정보는 읽기 전용으로 표시하고 편집은 관리 모달에서 처리한다. */}
      {pageItems.map(item => (
        <tr key={item.episodeId} className={item.isCompleted ? "episode-completed" : undefined}>
          <td><div className="episode-label-cell"><span className="episode-label"><span className="episode-label-text">{item.episodeLabel}</span></span></div></td>
          <td><StageProgress item={item} onChange={changeStage} /></td>
          <td>{item.dueDate ? item.dueDate.replaceAll("-", ".") : "미정"}</td>
          <td><span style={{ color: deadline(item).color, fontWeight: 700 }}>{deadline(item).remaining}</span></td>
          <td>{/* AI작성: 기존 삭제 버튼의 크기와 모양을 편집 버튼에 적용한다. */}<button type="button" className="episode-delete-button" style={{ background: "white", color: "var(--studio-ink)" }} disabled={saving} onClick={() => openEpisodeStages(item)}>수정</button></td>
        </tr>
      ))}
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
