import { test } from "node:test";
import assert from "node:assert/strict";
import { getAllEpisodes } from "./episodePagination.js";

// AI작성: 이미 받은 첫 페이지를 재요청하지 않고 최초 페이지 수를 유지한다.
test("첫 페이지를 재사용하고 최초 페이지 수를 따른다", async () => {
  const calls = [];
  const getEpisodes = async params => {
    calls.push(params);
    return { data: { data: { items: [params.page], totalPages: 3 } } };
  };
  const items = await getAllEpisodes(getEpisodes, { firstPage: { items: [1], totalPages: 2 }, refreshTotalPages: false });
  assert.deepEqual(items, [1, 2]);
  assert.deepEqual(calls, [{ page: 2, size: 100 }]);
});

// AI작성: 페이지별로 변경된 전체 페이지 수를 반영한다.
test("조회 중 변경된 페이지 수를 반영한다", async () => {
  const calls = [];
  const getEpisodes = async params => {
    calls.push(params.page);
    return { data: { data: { items: [params.page], totalPages: params.page === 1 ? 2 : 3 } } };
  };
  assert.deepEqual(await getAllEpisodes(getEpisodes), [1, 2, 3]);
  assert.deepEqual(calls, [1, 2, 3]);
});

// AI작성: 목록 조회 오류는 호출 화면의 기존 오류 처리로 전달한다.
test("페이지 조회 오류를 전달한다", async () => {
  const error = new Error("request failed");
  await assert.rejects(getAllEpisodes(async () => { throw error; }), error);
});
