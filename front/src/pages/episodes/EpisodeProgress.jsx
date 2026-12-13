import { daysUntil, formatDDay } from "../dashboard/dashboardModel.js";

// AI작성: 선택한 단계까지 완료 표시하며 단계 버튼을 연결선 위에 표시한다.
export default function StageProgress({ item, onChange }) {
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
export function deadline(item) {
  if (item.isCompleted) return { remaining: "완료", color: "#64776b" };
  const dDay = daysUntil(item.dueDate);
  return { remaining: dDay === null ? "—" : formatDDay(dDay), color: dDay === null ? "#64776b" : dDay > 0 ? "#087744" : dDay === 0 ? "#805500" : "#a52342" };
}

