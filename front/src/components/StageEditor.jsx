import { X } from "lucide-react";
import { useRef } from "react";

// AI작성: 방과 회차에서 재사용할 단계 입력 검증과 편집 UI를 제공한다.
export function validateStages(stages) {
  if (!stages.length) return "작업 단계는 최소 1개가 필요해요.";
  if (stages.some(stage => !stage.name.trim() || stage.name.length > 8)) return "단계 이름은 앞뒤 공백을 포함해 8자 이하로 입력하고, 공백만 입력하지 마세요.";
  return "";
}

// AI작성: 기존 ID를 유지하면서 단계 이름과 순서를 변경한다.
export default function StageEditor({ stages, onChange, disabled, workspaceCreate = false, listLayout = false, maxStages, description }) {
  const addedStageKey = useRef(null);
  // AI작성: 방 생성과 회차 단계 편집에서 같은 목록 디자인을 사용한다.
  const useListLayout = workspaceCreate || listLayout;

  // AI작성: 새 단계가 화면에 추가되면 입력칸에 초점을 두고 가장 가까운 스크롤 영역에서 보이게 한다.
  function focusAddedStage(element, key) {
    if (!element || addedStageKey.current !== key) return;
    addedStageKey.current = null;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  // AI작성: 새 단계의 식별자를 보관해 추가한 항목만 이동 대상으로 지정한다.
  function addStage() {
    if (maxStages != null && stages.length >= maxStages) return;
    const key = crypto.randomUUID();
    addedStageKey.current = key;
    onChange([...stages, { key, name: "" }]);
  }
  // AI작성: 선택한 단계를 인접한 단계와 맞바꾼다.
  function move(index, offset) {
    const next = [...stages];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  }
  // AI작성: 각 화면에서 입력과 이동·삭제 동작을 공유한다.
  const rows = stages.map((stage, index) => <div key={stage.key} className={useListLayout ? "stage-editor-row" : undefined} style={useListLayout ? undefined : { display: "flex", gap: 4, marginTop: 6 }}>
    {useListLayout && <span className="stage-editor-number" aria-hidden="true">{index + 1}</span>}
    <input ref={element => focusAddedStage(element, stage.key)} style={useListLayout ? undefined : { minWidth: 0, flex: 1 }} aria-label={`${index + 1}번째 단계 이름`} value={stage.name} maxLength={8} onChange={event => onChange(stages.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} />
    <button type="button" aria-label={`${index + 1}번째 단계 위로 이동`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
    <button type="button" aria-label={`${index + 1}번째 단계 아래로 이동`} disabled={index === stages.length - 1} onClick={() => move(index, 1)}>↓</button>
    <button type="button" aria-label={`${index + 1}번째 단계 삭제`} disabled={stages.length === 1} onClick={() => onChange(stages.filter((_, i) => i !== index))}>{useListLayout ? <X size={17} aria-hidden="true" /> : "삭제"}</button>
  </div>);
  const add = <button type="button" className={useListLayout ? "stage-editor-add" : undefined} style={useListLayout ? undefined : { marginTop: 8 }} onClick={addStage} disabled={maxStages != null && stages.length >= maxStages}>{useListLayout ? "+ 단계 추가" : "단계 추가"}</button>;
  // AI작성: 회차 단계가 제한 개수 이하면 목록 내부 스크롤 없이 모달 높이를 늘린다.
  return <fieldset disabled={disabled} className={useListLayout ? "stage-editor-create" : undefined} style={useListLayout ? undefined : { border: 0, padding: 0, margin: "16px 0", maxHeight: "45vh", overflowY: "auto" }}><legend>{workspaceCreate ? "기본 작업 단계" : "작업 단계"}</legend>
    {(workspaceCreate || description) && <p className="stage-editor-description">{workspaceCreate ? "새 회차를 만들 때 이 순서가 적용돼요." : description}</p>}
    {useListLayout ? <div className={`stage-editor-list${workspaceCreate || (maxStages != null && stages.length > maxStages) ? " is-scrollable" : ""}`}>{rows}{add}</div> : <>{rows}{add}</>}
  </fieldset>;
}
