import { test } from "node:test";
import assert from "node:assert/strict";
import { filterDictionary } from "./dictionaryFilter.js";

// AI작성: 사전의 표현·활용형·뜻·태그 및 유형 필터를 대표 데이터로 확인한다.
const entries = [
  { id: 1, rootExpression: "두근", derivedForms: ["두근두근"], tags: ["설렘"], senses: [{ senseId: 1, type: "의성어", description: "심장이 뛰는 소리" }] },
  { id: 2, rootExpression: "살금", tags: ["조심"], senses: [{ senseId: 1, type: "의태어", description: "조용히 걷는 모습" }] },
];

// AI작성: 빈 검색과 유형 필터의 결과를 확인한다.
test("전체 표현과 유형별 표현을 찾는다", () => {
  assert.equal(filterDictionary(entries, "", "전체").length, 2);
  assert.deepEqual(filterDictionary(entries, "", "의태어").map(item => item.expression), ["살금"]);
});

// AI작성: 표현·활용형·뜻·태그가 모두 검색 대상인지 확인한다.
test("표현, 활용형, 뜻과 태그를 검색한다", () => {
  for (const query of ["두근", "두근두근", "심장", "설렘"]) {
    assert.deepEqual(filterDictionary(entries, query, "전체").map(item => item.expression), ["두근"]);
  }
  assert.deepEqual(filterDictionary(entries, "설렘", "의태어"), []);
  assert.deepEqual(filterDictionary(entries, "없는 표현", "전체"), []);
});
