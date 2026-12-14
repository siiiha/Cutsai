import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestBubbles, suggestLines } from "./dialogueLayout.js";

// AI작성: 빈 입력과 짧은 대사는 불필요한 줄이나 말풍선을 만들지 않는다.
test("빈 입력과 짧은 대사를 처리한다", () => {
  assert.deepEqual(suggestLines(""), []);
  assert.deepEqual(suggestBubbles(""), []);
  assert.deepEqual(suggestLines("안녕하세요"), ["안녕하세요"]);
  assert.deepEqual(suggestBubbles("안녕하세요"), ["안녕하세요"]);
});

// AI작성: 대표 문장의 기존 줄바꿈 결과를 유지한다.
test("긴 문장의 줄바꿈을 유지한다", () => {
  const dialogue = "오늘은 날씨가 좋아서 함께 산책을 하러 가요.";
  const lines = ["오늘은", "날씨가 좋아서", "함께 산책을", "하러 가요."];
  assert.deepEqual(suggestLines(dialogue), lines);
  assert.deepEqual(suggestBubbles(dialogue), [lines.join("\n")]);
});

// AI작성: 문장과 빈 줄을 기준으로 나뉘는 기존 말풍선을 확인한다.
test("문장과 문단의 말풍선을 나눈다", () => {
  assert.deepEqual(suggestBubbles("첫 번째 문장입니다. 두 번째 문장입니다."), ["첫 번째\n문장입니다.", "두 번째\n문장입니다."]);
  assert.deepEqual(suggestBubbles("하나 둘 셋\n\n넷 다섯 여섯"), ["하나 둘 셋", "넷 다섯 여섯"]);
});
