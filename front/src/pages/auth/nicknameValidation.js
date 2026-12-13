// AI작성: 백엔드와 같은 닉네임 문자와 길이 기준을 확인한다.
export function validateNickname(value) {
  return /^[가-힣ㄱ-ㅎㅏ-ㅣa-zA-Z0-9]{2,12}$/.test(value.trim())
    ? "" : "닉네임은 한글, 영문, 숫자만 사용하여 2~12자로 입력해 주세요.";
}
