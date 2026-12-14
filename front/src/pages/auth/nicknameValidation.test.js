import { test } from "node:test";
import assert from "node:assert/strict";
import { validateNickname } from "./nicknameValidation.js";

// AI작성: 서버가 허용하는 문자와 앞뒤 공백 정리 결과를 확인한다.
test("한글, 영문, 숫자와 앞뒤 공백을 처리한다", () => {
  for (const nickname of ["작가", "abc123", "작가A1", "  작가  "]) {
    assert.equal(validateNickname(nickname), "");
  }
});

// AI작성: 최소·최대 길이와 빈 값을 확인한다.
test("닉네임의 2자와 12자 경계를 확인한다", () => {
  for (const nickname of ["", "가", "1234567890123"]) assert.notEqual(validateNickname(nickname), "");
  for (const nickname of ["가나", "123456789012"]) assert.equal(validateNickname(nickname), "");
});

// AI작성: 서버에서 허용하지 않는 밑줄, 특수문자와 내부 공백을 거부한다.
test("허용하지 않는 문자를 거부한다", () => {
  for (const nickname of ["작가_1", "작가!", "작가 이름"]) assert.notEqual(validateNickname(nickname), "");
});
