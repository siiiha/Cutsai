import client from "./client.js";

const path = "/account/studio-profile";

// AI작성: 텍스트와 이미지 변경을 하나의 저장 요청으로 보낸다.
export function saveStudioProfile(settings, avatar, characterImage, background) {
  const body = new FormData();
  body.append("settings", new Blob([JSON.stringify(settings)], { type: "application/json" }));
  if (avatar) body.append("avatar", avatar);
  if (characterImage) body.append("characterImage", characterImage);
  if (background) body.append("background", background);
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

// AI작성: 인증된 회원의 장면 목록을 순서대로 조회한다.
export async function getStudioScenes(signal) {
  const response = await client.get(`${path}/scenes`, { signal });
  return response.data.data;
}

// AI작성: 새 파일 인덱스와 기존 원본 번호를 구분해 전체 목록을 저장한다.
export async function saveStudioScenes(drafts) {
  const body = new FormData();
  let fileIndex = 0;
  const scenes = drafts.map(scene => {
    const input = { dialogue: scene.dialogue, sceneName: scene.sceneName?.trim() || null };
    if (scene.file) {
      input.fileIndex = fileIndex++;
      body.append("images", scene.file);
    } else if (scene.imageId) input.imageId = scene.imageId;
    return input;
  });
  body.append("settings", new Blob([JSON.stringify({ scenes })], { type: "application/json" }));
  const response = await client.post(`${path}/scenes`, body);
  return response.data.data;
}

// AI작성: 공통 인증 클라이언트로 장면 원본을 읽는다.
export async function getStudioSceneImage(imageId, signal) {
  const response = await client.get(`${path}/scenes/images/${imageId}`, { responseType: "blob", signal });
  return response.data;
}
