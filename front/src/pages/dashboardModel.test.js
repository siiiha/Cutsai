import { test } from "node:test";
import assert from "node:assert/strict";
import { daysUntil, deadlineState, formatDDay } from "./dashboardModel.js";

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
