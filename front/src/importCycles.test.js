import { test } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// AI작성: src 아래 JS·JSX 파일을 모아 직접 작성된 상대 경로 import를 검사한다.
async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const nested = await Promise.all(entries.map(entry => {
    const target = path.join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(target) : /\.(?:js|jsx)$/.test(entry.name) ? [target] : [];
  }));
  return nested.flat();
}

// AI작성: 현재 경로의 순환을 찾아 읽을 수 있는 파일 목록으로 반환한다.
function findCycle(graph) {
  const visited = new Set();
  const active = new Set();
  const stack = [];

  function visit(file) {
    if (active.has(file)) return [...stack.slice(stack.indexOf(file)), file];
    if (visited.has(file)) return null;
    active.add(file);
    stack.push(file);
    for (const dependency of graph.get(file)) {
      const cycle = visit(dependency);
      if (cycle) return cycle;
    }
    stack.pop();
    active.delete(file);
    visited.add(file);
    return null;
  }

  for (const file of graph.keys()) {
    const cycle = visit(file);
    if (cycle) return cycle;
  }
  return null;
}

// AI작성: 순환이 있을 때 경로를 찾고 비순환 그래프는 통과하는지 확인한다.
test("순환 탐지 결과를 확인한다", () => {
  assert.deepEqual(findCycle(new Map([["a", ["b"]], ["b", ["a"]]])), ["a", "b", "a"]);
  assert.equal(findCycle(new Map([["a", ["b"]], ["b", []]])), null);
});

// AI작성: 정적 import·재내보내기·문자열 동적 import의 상대 경로 순환을 방지한다.
test("상대 경로 JS·JSX import에 순환이 없다", async () => {
  const root = path.dirname(fileURLToPath(import.meta.url));
  const files = await sourceFiles(root);
  const knownFiles = new Set(files);
  const graph = new Map();
  const pattern = /(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["'](\.[^"']+)["']/g;
  for (const file of files) {
    const source = await readFile(file, "utf8");
    const dependencies = [...source.matchAll(pattern)]
      .map(match => path.resolve(path.dirname(file), match[1]))
      .filter(dependency => knownFiles.has(dependency));
    graph.set(file, dependencies);
  }
  const cycle = findCycle(graph);
  assert.equal(cycle, null, cycle ? `순환 참조: ${cycle.map(file => path.relative(root, file)).join(" → ")}` : "");
});
