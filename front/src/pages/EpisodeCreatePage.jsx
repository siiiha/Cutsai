import { useState } from "react";
import Episodes from "./EpisodesPage.jsx";
import { EPISODE_STAGES, MAX_EPISODE_LABEL_LENGTH } from "./episodeConstants.js";

// AI작성: 등록과 수정에 동일한 입력 모달을 사용한다.
export default function EpisodeCreate({ episode, onSave, onClose, saving }) {
  if (!onSave) return <Episodes initialMode="create" />;
  return <EpisodeForm episode={episode} onSave={onSave} onClose={onClose} saving={saving} />;
}

// AI작성: 회차명·단계·선택 마감일을 검증하고 저장한다.
function EpisodeForm({ episode, onSave, onClose, saving }) {
  const [label, setLabel] = useState(episode?.episodeLabel || "");
  const [stage, setStage] = useState(episode?.stage || EPISODE_STAGES[0]);
  const [date, setDate] = useState(episode?.dueDate || "");
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault(); setError("");
    if (!label.trim() || label.length > MAX_EPISODE_LABEL_LENGTH) { setError(`회차명은 1~${MAX_EPISODE_LABEL_LENGTH}자로 입력해 주세요.`); return; }
    try { await onSave({ episodeLabel: label.trim(), stage, dueDate: date || null }); }
    catch (e) { setError(e.response?.status === 409 ? "이미 존재하는 회차명입니다." : "저장하지 못했습니다. 다시 시도해 주세요."); }
  }
  return <div className="modalshade"><form className="card modal episode-form" onSubmit={submit}><h2>{episode ? "회차 수정" : "회차 등록"}</h2><div className="stack">
    {/* AI작성: 등록 창의 입력란과 단계 버튼 스타일을 한곳에서 관리한다. */}
    <style>{`.episode-form-label-field{position:relative;display:block}.episode-form-label-field input{padding-right:64px}.episode-form-label-count{position:absolute;right:12px;top:50%;transform:translateY(-50%);color:#58635d;font-weight:normal;pointer-events:none}.episode-form-error{color:#a6253b}.episode-form-stage-field{display:grid;gap:5px;font-weight:bold;font-size:13px}.episode-form-stages{display:flex;gap:6px;flex-wrap:wrap}.episode-form-stages button{flex:1 1 55px;height:32px;padding:0 6px}`}</style>
    {/* AI작성: 입력란 안에 현재 글자 수와 최대 글자 수를 표시한다. */}
    <label className="field">회차명<span className="episode-form-label-field"><input value={label} maxLength={MAX_EPISODE_LABEL_LENGTH} onChange={e => setLabel(e.target.value)} placeholder="예: 14화 - 돌아온 편지" aria-describedby="episode-label-count" required /><small id="episode-label-count" className="episode-form-label-count">{label.length} / {MAX_EPISODE_LABEL_LENGTH}</small></span></label>
    {/* AI작성: 회원가입 오류 안내와 같은 글자 크기와 색상을 사용한다. */}
    {error && <small role="alert" className="episode-form-error">{error}</small>}
    {/* AI작성: 작업 단계를 한눈에 선택할 수 있도록 버튼으로 표시한다. */}
    <div className="field episode-form-stage-field">작업 단계<div role="group" aria-label="작업 단계" className="episode-form-stages">{EPISODE_STAGES.map(s => <button key={s} type="button" className={stage === s ? "soft" : ""} aria-pressed={stage === s} onClick={() => setStage(s)}>{s}</button>)}</div></div>
    <label className="field">마감일(선택)<input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
  </div><div className="actions"><button type="button" onClick={onClose} disabled={saving}>취소</button><button className="primary" disabled={saving}>{episode ? "저장" : "등록"}</button></div></form></div>;
}
