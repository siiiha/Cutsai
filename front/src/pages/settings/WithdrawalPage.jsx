import Settings from "./SettingsPage.jsx";
import WithdrawalModal from "./WithdrawalModal.jsx";

// AI작성: 기존 탈퇴 경로에서도 설정 화면 위에 같은 탈퇴 모달을 표시한다.
export default function Withdrawal() {
  return <><Settings /><WithdrawalModal /></>;
}
