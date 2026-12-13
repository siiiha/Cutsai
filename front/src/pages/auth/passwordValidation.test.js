import { test } from "node:test";
import assert from "node:assert/strict";
import { validatePassword } from "./passwordValidation.js";

// AI작성: 8자와 16자 경계 및 범위 밖 길이를 확인한다.
test("비밀번호 길이의 경계를 확인한다", () => {
  for (const value of ["a1!aaaaa", "a1!aaaaaaaaaaaaa"]) assert.equal(validatePassword(value), "");
  for (const value of ["a1!aaaa", "a1!aaaaaaaaaaaaaa"]) assert.notEqual(validatePassword(value), "");
});

// AI작성: 영문·숫자·특수문자 중 하나라도 빠지면 거부한다.
test("필수 문자 조합을 확인한다", () => {
  for (const value of ["abcdefgh!", "12345678!", "abc12345"]) assert.notEqual(validatePassword(value), "");
  assert.equal(validatePassword("Abc123!@"), "");
});
