// AI작성: 회원가입과 비밀번호 변경에 공통으로 적용할 길이와 문자 규칙을 확인한다.
export function validatePassword(value) {
  if (value.length < 8 || value.length > 16) return "비밀번호는 8~16자로 입력해 주세요.";
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value) || !/[\p{P}\p{S}]/u.test(value)) {
    return "비밀번호에 영문, 숫자, 특수문자를 각각 하나 이상 포함해 주세요.";
  }
  return "";
}
