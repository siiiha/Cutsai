// AI작성: 대시보드와 미리보기에서 같은 기본 캐릭터 이름과 대사를 사용한다.
export const DEFAULT_CHARACTER_NAME = "사이";
const DEFAULT_CHARACTER_DIALOGUE = "프로필 편집에서 메시지를 수정할 수 있어요!";

// AI작성: 이미지 전용 장면과 빈 대사에 같은 기본 안내를 표시한다.
export function getSceneDialogue(scene) {
  return scene?.dialogue?.trim() || DEFAULT_CHARACTER_DIALOGUE;
}

// AI작성: 서울 기준 오늘 날짜와 마감일의 날짜 차이를 구한다.
export function daysUntil(dueDate, now = new Date()) {
  if (!dueDate) return null;
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const value = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return (Date.parse(`${dueDate}T00:00:00Z`) - Date.parse(`${value.year}-${value.month}-${value.day}T00:00:00Z`)) / 86400000;
}

// AI작성: 완료 여부와 마감일까지 남은 날로 화면 상태를 결정한다.
export function deadlineState(item, dDay) {
  if (item.isCompleted) return "완료";
  if (dDay === null) return "진행 중";
  if (dDay < 0) return "지연";
  if (dDay === 0) return "오늘 마감";
  if (dDay <= 2) return "마감 임박";
  return "진행 중";
}

// AI작성: 목록과 집계에 같은 상태 판정을 적용하고 마감일순으로 정렬한다.
export function buildDashboard(episodes, dashboard, now = new Date()) {
  const byId = new Map(dashboard.upcomingEpisodes.map(item => [item.episodeId, item]));
  const items = episodes.map(item => {
    const summary = byId.get(item.episodeId);
    const dDay = summary && summary.dueDate === item.dueDate && (summary.dDay === null || Number.isFinite(summary.dDay))
      ? summary.dDay : daysUntil(item.dueDate, now);
    return { ...item, progress: item.isCompleted ? 100 : (summary?.progress ?? item.progress), stages: summary?.stages ?? item.stages, currentStageId: summary?.currentStageId ?? item.currentStageId, stage: summary?.stage ?? item.stage, dDay, status: deadlineState(item, dDay) };
  }).sort((a, b) => a.dueDate === b.dueDate ? 0 : !a.dueDate ? 1 : !b.dueDate ? -1 : a.dueDate.localeCompare(b.dueDate));
  return {
    items,
    inProgress: items.filter(item => !item.isCompleted).length,
    soon: items.filter(item => item.status === "마감 임박").length,
    late: items.filter(item => item.status === "지연").length,
  };
}

// AI작성: 마감일까지의 날짜 차이를 D-day 형식으로 나타낸다.
export function formatDDay(dDay) {
  return dDay === null ? "마감일 미설정" : dDay === 0 ? "D-day" : dDay > 0 ? `D-${dDay}` : `D+${-dDay}`;
}
