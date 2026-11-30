import test from "node:test";
import assert from "node:assert/strict";
import { buildDashboard, daysUntil, formatDDay } from "../../../front/src/pages/dashboardModel.js";

// AI작성: 마감 당일과 전후의 회차 상태 및 집계가 일치하는지 확인한다.
test("마감 상태와 요약은 완료 여부 및 마감일에 따라 일치한다", () => {
  const dates = ["2026-12-02", "2026-12-01", "2026-11-30", "2026-11-29", null, "2026-11-29"];
  const items = dates.map((dueDate, i) => ({ episodeId: i + 1, dueDate, isCompleted: i === 5 }));
  const summary = { upcomingEpisodes: items.map(item => ({ ...item, dDay: item.dueDate ? daysUntil(item.dueDate, new Date("2026-11-30T03:00:00Z")) : null })) };
  const result = buildDashboard(items, summary);
  assert.deepEqual(Object.fromEntries(result.items.map(item => [item.episodeId, item.status])), {
    1: "마감 임박", 2: "마감 임박", 3: "오늘 마감", 4: "지연", 5: "진행 중", 6: "완료",
  });
  assert.equal(result.inProgress, 5);
  assert.equal(result.soon, 2);
  assert.equal(result.late, 1);
  assert.equal(result.items.at(-1).dueDate, null);
  assert.equal(formatDDay(0), "D-day");
});

// AI작성: 응답 사이 회차가 변경된 경우 목록을 기준으로 날짜를 다시 계산한다.
test("회차 목록의 변경이 집계와 목록에 같이 반영된다", () => {
  const now = new Date("2026-11-29T15:30:00Z");
  const old = { episodeId: 1, dueDate: "2026-12-01", dDay: 1, isCompleted: false };
  const updated = { ...old, dueDate: "2026-11-30", isCompleted: true };
  const result = buildDashboard([updated], { upcomingEpisodes: [old] }, now);
  assert.equal(result.items[0].dDay, 0);
  assert.equal(result.items[0].status, "완료");
  assert.equal(result.inProgress, 0);
  assert.equal(result.soon, 0);
  assert.equal(result.late, 0);
  assert.deepEqual(buildDashboard([], { upcomingEpisodes: [] }, now).items, []);
});
