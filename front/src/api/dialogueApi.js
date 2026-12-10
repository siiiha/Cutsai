import client from "./client.js";

// AI작성: 사용자 대사를 백엔드에 전달하고 공통 응답에서 교정 결과를 꺼낸다.
export async function checkDialogue(text) {
  const response = await client.post("/dialogues/check", { text }, { timeout: 25000 });
  const result = response.data?.data;
  if (typeof result?.origin !== "string" || typeof result?.revised !== "string" || !Array.isArray(result?.revisedBlocks)) {
    throw new Error("맞춤법 검사 응답을 확인할 수 없습니다.");
  }
  return result;
}
