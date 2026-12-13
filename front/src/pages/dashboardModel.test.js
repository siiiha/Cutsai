import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDashboard, daysUntil, deadlineState, formatDDay } from "./dashboardModel.js";

// AI작성: UTC 날짜가 같아도 서울 자정 전후에 남은 날짜가 달라지는지 확인한다.
test("서울 날짜 기준으로 마감일 차이를 계산한다", () => {
  assert.equal(daysUntil("2026-12-14", new Date("2026-12-13T14:59:00Z")), 1);
  assert.equal(daysUntil("2026-12-14", new Date("2026-12-13T15:00:00Z")), 0);
  assert.equal(daysUntil(null, new Date("2026-12-13T15:00:00Z")), null);
});

// AI작성: 완료 상태를 우선하고 마감일까지의 날짜에 따라 상태를 구분한다.
test("완료와 마감 상태를 구분한다", () => {
  assert.equal(deadlineState({ isCompleted: true }, -1), "완료");
  assert.equal(deadlineState({ isCompleted: false }, null), "진행 중");
  assert.equal(deadlineState({ isCompleted: false }, -1), "지연");
  assert.equal(deadlineState({ isCompleted: false }, 0), "오늘 마감");
  assert.equal(deadlineState({ isCompleted: false }, 2), "마감 임박");
  assert.equal(deadlineState({ isCompleted: false }, 3), "진행 중");
});

// AI작성: 마감 전·당일·초과와 미설정 표시를 확인한다.
test("남은 기간을 D-day 형식으로 표시한다", () => {
  assert.equal(formatDDay(null), "마감일 미설정");
  assert.equal(formatDDay(0), "D-day");
  assert.equal(formatDDay(2), "D-2");
  assert.equal(formatDDay(-2), "D+2");
});

// AI작성: 서버 집계와 회차를 합칠 때 마감일 순서와 완료 진행률을 유지한다.
test("회차 정렬과 상태 집계를 계산한다", () => {
  const episodes = [
    { episodeId: 1, dueDate: null, isCompleted: true, progress: 30 },
    { episodeId: 2, dueDate: "2026-12-12", isCompleted: false, progress: 40 },
    { episodeId: 3, dueDate: "2026-12-15", isCompleted: false, progress: 20 },
  ];
  const dashboard = { upcomingEpisodes: [{ episodeId: 3, dueDate: "2026-12-15", dDay: 1, progress: 75 }] };
  const result = buildDashboard(episodes, dashboard, new Date("2026-12-13T15:00:00Z"));
  assert.deepEqual(result.items.map(item => item.episodeId), [2, 3, 1]);
  assert.deepEqual(result.items.map(item => item.status), ["지연", "마감 임박", "완료"]);
  assert.deepEqual(result.items.map(item => item.progress), [40, 75, 100]);
  assert.deepEqual([result.inProgress, result.soon, result.late], [2, 1, 1]);
});

// AI작성: 서버 집계의 날짜가 바뀐 회차와 다르면 현재 회차 날짜로 다시 계산한다.
test("날짜가 다른 서버 집계의 남은 기간을 재사용하지 않는다", () => {
  const episodes = [{ episodeId: 1, dueDate: "2026-12-16", isCompleted: false }];
  const dashboard = { upcomingEpisodes: [{ episodeId: 1, dueDate: "2026-12-15", dDay: 1 }] };
  const result = buildDashboard(episodes, dashboard, new Date("2026-12-13T15:00:00Z"));
  assert.equal(result.items[0].dDay, 2);
});
