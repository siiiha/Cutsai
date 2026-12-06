// AI작성: 방과 회차에서 재사용할 단계 입력 검증과 편집 UI를 제공한다.
export function validateStages(stages) {
  if (!stages.length) return "작업 단계는 최소 1개가 필요해요.";
  if (stages.some(stage => !stage.name.trim() || stage.name.length > 8)) return "단계 이름은 앞뒤 공백을 포함해 8자 이하로 입력하고, 공백만 입력하지 마세요.";
  return "";
}

// AI작성: 기존 ID를 유지하면서 단계 이름과 순서를 변경한다.
export default function StageEditor({ stages, onChange, disabled }) {
  // AI작성: 선택한 단계를 인접한 단계와 맞바꾼다.
  function move(index, offset) {
    const next = [...stages];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  }
  return <fieldset disabled={disabled} style={{ border: 0, padding: 0, margin: "16px 0", maxHeight: "45vh", overflowY: "auto" }}><legend>작업 단계</legend>
    {stages.map((stage, index) => <div key={stage.key} style={{ display: "flex", gap: 4, marginTop: 6 }}>
      <input style={{ minWidth: 0, flex: 1 }} aria-label={`${index + 1}번째 단계 이름`} value={stage.name} maxLength={8} onChange={event => onChange(stages.map((item, i) => i === index ? { ...item, name: event.target.value } : item))} />
      <button type="button" aria-label={`${index + 1}번째 단계 위로`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
      <button type="button" aria-label={`${index + 1}번째 단계 아래로`} disabled={index === stages.length - 1} onClick={() => move(index, 1)}>↓</button>
      <button type="button" aria-label={`${index + 1}번째 단계 삭제`} disabled={stages.length === 1} onClick={() => onChange(stages.filter((_, i) => i !== index))}>삭제</button>
    </div>)}
    <button type="button" style={{ marginTop: 8 }} onClick={() => onChange([...stages, { key: crypto.randomUUID(), name: "" }])}>단계 추가</button>
  </fieldset>;
}
