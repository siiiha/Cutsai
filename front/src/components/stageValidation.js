// AI작성: 방과 회차에서 같은 작업 단계 개수와 이름 규칙을 확인한다.
export function validateStages(stages) {
  if (!stages.length) return "작업 단계는 최소 1개가 필요해요.";
  if (stages.some(stage => !stage.name.trim() || stage.name.length > 8)) return "단계 이름은 앞뒤 공백을 포함해 8자 이하로 입력하고, 공백만 입력하지 마세요.";
  return "";
}
