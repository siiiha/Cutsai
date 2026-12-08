import { useState } from "react";
import Episodes from "./EpisodesPage.jsx";
import { MAX_EPISODE_LABEL_LENGTH } from "./episodeConstants.js";
import StageEditor, { validateStages } from "../components/StageEditor.jsx";

// AI작성: 회차별 단계 추가는 최대 8개로 제한한다.
const MAX_EPISODE_STAGES = 8;

// AI작성: 회차 등록과 수정에 동일한 회차명 검증을 적용한다.
function validateEpisodeLabel(label) {
  return !label.trim() || label.length > MAX_EPISODE_LABEL_LENGTH
    ? `회차명은 1~${MAX_EPISODE_LABEL_LENGTH}자로 입력해 주세요.`
    : "";
}

// AI작성: 서버에서 받은 단계에 편집 화면용 고유 키를 추가한다.
function prepareStages(stages) {
  return stages.map(stage => ({ ...stage, key: crypto.randomUUID() }));
}

// AI작성: 등록과 편집 모달의 여백, 항목 제목 크기와 작은 화면 스크롤을 동일하게 적용한다.
function EpisodeFormStyles() {
  return <style>{`.episode-form{width:min(380px,calc(100vw - 32px));max-width:calc(100vw - 32px);min-width:0;max-height:calc(100dvh - 32px);overflow-y:auto}.episode-form .stack,.episode-form .episode-stage-fields{min-width:0}.episode-form .stack > .stage-editor-create{margin-top:6px}.episode-form .stack > .field,.episode-form .stage-editor-create legend{font-size:15px;font-weight:700} /* AI작성: 작업방 관리와 같은 단계 펼침 및 아이콘 크기를 적용한다. */ .episode-form .episode-stage-toggle{display:flex;align-items:center;justify-content:flex-start;gap:8px;width:100%;height:auto;padding:0;border:0;background:transparent;text-align:left;font-size:15px;font-weight:700}.episode-form .episode-stage-fields .stage-editor-create{margin-top:6px}.episode-form .episode-stage-fields .stage-editor-create legend{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.episode-form .episode-stage-fields .stage-editor-create .stage-editor-row button{width:32px;font-size:15px;font-weight:400}.episode-form .episode-stage-fields .stage-editor-create .stage-editor-row button svg{width:14px;height:14px;stroke-width:2}`}</style>;
}

// AI작성: 회차 등록과 편집에서 동일한 회차명 입력과 글자 수 표시를 사용한다.
function EpisodeLabelField({ value, onChange, disabled }) {
  return <label className="field">회차명<span className="episode-form-label-field"><input value={value} maxLength={MAX_EPISODE_LABEL_LENGTH} onChange={event => onChange(event.target.value)} placeholder="예: 14화 - 돌아온 편지" aria-describedby="episode-label-count" disabled={disabled} required /><small id="episode-label-count" className="episode-form-label-count">{value.length} / {MAX_EPISODE_LABEL_LENGTH}</small></span></label>;
}

// AI작성: 회차 등록과 편집에서 동일한 마감일 입력을 사용한다.
function EpisodeDateField({ value, onChange, disabled }) {
  return <label className="field">마감일(선택)<input type="date" value={value} onChange={event => onChange(event.target.value)} disabled={disabled} /></label>;
}

// AI작성: 등록과 수정에 동일한 입력 모달을 사용한다.
export default function EpisodeCreate({ episode, onSave, onClose, saving, loadDefaults }) {
  if (!onSave) return <Episodes initialMode="create" />;
  return <EpisodeForm episode={episode} onSave={onSave} onClose={onClose} saving={saving} loadDefaults={loadDefaults} />;
}

// AI작성: 회차명·단계·선택 마감일을 검증하고 저장한다.
function EpisodeForm({ episode, onSave, onClose, saving, loadDefaults }) {
  const [label, setLabel] = useState(episode?.episodeLabel || "");
  const [stages, setStages] = useState(null);
  // AI작성: 접어도 편집 중인 단계는 유지한다.
  const [stagesExpanded, setStagesExpanded] = useState(false);
  const [loadingStages, setLoadingStages] = useState(false);
  const [date, setDate] = useState(episode?.dueDate || "");
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault(); setError("");
    const labelError = validateEpisodeLabel(label);
    if (labelError) { setError(labelError); return; }
    if (stages) { const validation = validateStages(stages); if (validation) { setError(validation); return; } }
    try { await onSave({ episodeLabel: label.trim(), dueDate: date || null, ...(stages ? { stages: stages.map(stage => stage.name.trim()) } : {}) }); }
    catch (e) { setError(e.response?.data?.error?.code === "RESOURCE-002" ? "이미 존재하는 회차명입니다." : "저장하지 못했습니다. 다시 시도해 주세요."); }
  }
  // AI작성: 사용자가 편집을 선택한 경우에만 서버 기본 단계 목록을 불러온다.
  async function openStages() {
    setLoadingStages(true); setError("");
    try { setStages((await loadDefaults()).map(name => ({ key: crypto.randomUUID(), name }))); setStagesExpanded(true); }
    catch { setError("기본 단계를 불러오지 못했어요. 다시 시도해 주세요."); }
    finally { setLoadingStages(false); }
  }
  return <div className="modalshade"><form className="card modal episode-form" onSubmit={submit}><h2>{episode ? "회차 수정" : "회차 등록"}</h2><div className="stack">
    {/* AI작성: 공통 스택 간격을 포함해 방 만들기 모달의 단계 영역 위 간격 20px에 맞춘다. */}
    <EpisodeFormStyles />
    {/* AI작성: 입력란 안에 현재 글자 수와 최대 글자 수를 표시한다. */}
    <EpisodeLabelField value={label} onChange={setLabel} disabled={saving} />
    {/* AI작성: 회원가입 오류 안내와 같은 글자 크기와 색상을 사용한다. */}
    {error && <small role="alert" className="episode-form-error">{error}</small>}
    {/* AI작성: 편집하지 않으면 서버가 기본 단계로 회차를 등록한다. */}
    <div className="episode-stage-fields"><button type="button" className="episode-stage-toggle" aria-expanded={stagesExpanded} disabled={loadingStages || saving} onClick={() => { if (stages) setStagesExpanded(open => !open); else openStages(); }}>작업 단계 <span aria-hidden="true">{stagesExpanded ? "▴" : "▾"}</span></button>{stagesExpanded && stages && <StageEditor listLayout stages={stages} onChange={setStages} disabled={saving} maxStages={MAX_EPISODE_STAGES} description={`회차 단계는 최대 ${MAX_EPISODE_STAGES}개까지 추가할 수 있어요.`} />}</div>
    <EpisodeDateField value={date} onChange={setDate} disabled={saving} />
  </div><div className="actions"><button type="button" onClick={onClose} disabled={saving}>취소</button><button className="primary" disabled={saving}>{episode ? "저장" : "등록"}</button></div></form></div>;
}

// AI작성: 기존 회차의 단계와 버전을 편집하고 충돌 시 최신 회차를 다시 확인한다.
export function EpisodeStageEditor({ episode, onSave, onReload, onClose, onDelete }) {
  const [current, setCurrent] = useState(episode);
  const [label, setLabel] = useState(episode.episodeLabel);
  const [date, setDate] = useState(episode.dueDate || "");
  const [stages, setStages] = useState(() => prepareStages(episode.stages));
  // AI작성: 회차 추가와 같이 사용자가 선택할 때 단계 편집 영역을 펼친다.
  const [stagesExpanded, setStagesExpanded] = useState(false);
  const [targetKey, setTargetKey] = useState("");
  // AI작성: 단계 목록을 접어도 편집한 내용을 저장 대상으로 유지한다.
  const [stagesEdited, setStagesEdited] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [busy, setBusy] = useState(false);
  const currentRemoved = !stages.some(stage => stage.stageId === current.currentStageId);

  // AI작성: 기존 단계가 삭제됐을 때 사용자가 선택한 남은 단계로 현재 위치를 이동한다.
  async function submit(event) {
    event.preventDefault();
    const labelError = validateEpisodeLabel(label);
    if (labelError) { setError(labelError); return; }
    const validation = stagesEdited ? validateStages(stages) : "";
    if (validation) { setError(validation); return; }
    const target = stages.find(stage => stage.key === targetKey);
    if (currentRemoved && !target) { setError("현재 단계를 삭제하려면 이동할 단계를 선택해 주세요."); return; }
    const values = { version: current.version, episodeLabel: label.trim(), dueDate: date || null, ...(stagesEdited ? { stages: stages.map(({ stageId, name }) => ({ ...(stageId != null ? { stageId } : {}), name: name.trim() })) } : {}) };
    if (currentRemoved) {
      if (target.stageId != null) values.currentStageId = target.stageId;
      else values.currentStagePosition = stages.indexOf(target);
    }
    setBusy(true); setError("");
    try { await onSave(current.episodeId, values); }
    catch (exception) {
      if (exception.response?.data?.error?.code === "STAGE-409") { setConflict(true); setError("다른 곳에서 먼저 수정했어요. 최신 회차를 불러와 확인해 주세요."); }
      else setError(exception.response?.data?.error?.code === "RESOURCE-002" ? "이미 존재하는 회차명입니다." : exception.response?.data?.error?.message || "회차를 저장하지 못했어요.");
    } finally { setBusy(false); }
  }

  // AI작성: 사용자가 요청한 경우에만 최신 목록과 버전으로 편집 내용을 교체한다.
  async function reload() {
    setBusy(true); setError("");
    try { const latest = await onReload(current.episodeId); setCurrent(latest); setLabel(latest.episodeLabel); setDate(latest.dueDate || ""); setStages(prepareStages(latest.stages)); setTargetKey(""); setConflict(false); }
    catch { setError("최신 회차를 불러오지 못했어요. 다시 시도해 주세요."); }
    finally { setBusy(false); }
  }
  return <div className="modalshade"><form className="card modal episode-form" role="dialog" aria-modal="true" aria-label="회차 단계 편집" onSubmit={submit}><h2>{current.episodeLabel} 단계 편집</h2><div className="stack"><EpisodeFormStyles /><EpisodeLabelField value={label} onChange={setLabel} disabled={busy || conflict} />{/* AI작성: 회차 추가와 같은 펼침 방식으로 작업 단계를 표시한다. */}<div className="episode-stage-fields"><button type="button" className="episode-stage-toggle" aria-expanded={stagesExpanded} disabled={busy || conflict} onClick={() => { setStagesExpanded(open => !open); }}>작업 단계 <span aria-hidden="true">{stagesExpanded ? "▴" : "▾"}</span></button>{stagesExpanded && <StageEditor listLayout stages={stages} onChange={next => { setStages(next); setStagesEdited(true); }} disabled={busy || conflict} maxStages={MAX_EPISODE_STAGES} description={`회차 단계는 최대 ${MAX_EPISODE_STAGES}개까지 추가할 수 있어요.`} />}</div><EpisodeDateField value={date} onChange={setDate} disabled={busy || conflict} />{currentRemoved && <label className="field">현재 단계를 삭제했어요. 이동할 단계<select value={targetKey} onChange={event => setTargetKey(event.target.value)} disabled={busy || conflict}><option value="">단계 선택</option>{stages.map((stage, index) => <option key={stage.key} value={stage.key}>{index + 1}. {stage.name || "이름 없는 단계"}</option>)}</select></label>}{error && <small role="alert" className="episode-form-error">{error}</small>}{conflict && <><p>최신 회차를 불러오면 작성 중인 변경 내용은 사라져요.</p><button type="button" onClick={reload} disabled={busy}>최신 회차 불러오기</button></>}</div><div className="actions">{/* AI작성: 삭제는 기존 확인 모달을 거쳐 실행한다. */}<button type="button" className="danger" onClick={onDelete} disabled={busy}>삭제</button><button type="button" onClick={onClose} disabled={busy}>취소</button><button className="primary" disabled={busy || conflict}>저장</button></div></form></div>;
}
