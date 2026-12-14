import { test } from "node:test";
import assert from "node:assert/strict";
import { validateStages } from "./stageValidation.js";

// AI작성: 단계가 없거나 이름이 공백이면 저장할 수 없다.
test("빈 단계 목록과 공백 이름을 거부한다", () => {
  assert.notEqual(validateStages([]), "");
  assert.notEqual(validateStages([{ name: "   " }]), "");
});

// AI작성: 앞뒤 공백을 포함한 이름의 8자 경계를 확인한다.
test("단계 이름의 8자 경계를 확인한다", () => {
  assert.equal(validateStages([{ name: "12345678" }, { name: " 콘티 " }]), "");
  assert.notEqual(validateStages([{ name: "123456789" }]), "");
  assert.notEqual(validateStages([{ name: " 12345678" }]), "");
});
