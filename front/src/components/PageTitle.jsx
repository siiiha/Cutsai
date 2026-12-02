// AI작성: 작업 화면의 제목과 설명, 아이콘을 동일한 형태로 표시한다.
export default function PageTitle({ icon: Icon, title, description, children }) {
  return <header className="head page-title"><h1><Icon aria-hidden="true" className="page-title-icon" strokeWidth={1.8} /><span>{title}</span></h1>{description && <p>{description}</p>}{children}</header>;
}
