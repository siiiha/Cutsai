import client from "./client.js";

const path = "/account/studio-profile";

// AI작성: 텍스트와 이미지 변경을 하나의 저장 요청으로 보낸다.
export function saveStudioProfile(settings, avatar, characterImage) {
  const body = new FormData();
  body.append("settings", new Blob([JSON.stringify(settings)], { type: "application/json" }));
  if (avatar) body.append("avatar", avatar);
  if (characterImage) body.append("characterImage", characterImage);
  return client.post(path, body);
}

// AI작성: JWT가 포함된 공통 클라이언트로 본인 설정과 이미지를 조회한다.
export async function getStudioProfile(signal) {
  const response = await client.get(path, { signal });
  return response.data.data;
}

export async function getStudioImage(kind, signal) {
  const response = await client.get(`${path}/images/${kind}`, { responseType: "blob", signal });
  return response.data;
}
