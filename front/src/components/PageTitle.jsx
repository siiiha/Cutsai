import underlineImage from "./page-title-underline.png";

// AI작성: 요청한 네 화면에서만 이미지 밑줄을 사용한다.
const imageUnderlineTitles = new Set(["회차 관리", "원고 미리보기", "대사 점검", "효과음 찾기"]);

// AI작성: 공통 화면 제목과 선택적 설명을 표시한다.
export default function PageTitle({ icon: Icon, title, description, children }) {
  const imageUnderline = imageUnderlineTitles.has(title);
  return <header className={`head page-title${imageUnderline ? " page-title-image-underline" : ""}`}>
    {/* AI작성: 밑줄의 두께를 유지하며 제목 너비에 맞추고 설명을 반응형으로 배치한다. */}
    {imageUnderline && <style>{`.page-title.page-title-image-underline{display:flex;align-items:baseline;flex-wrap:wrap;column-gap:20px;row-gap:14px}.page-title.page-title-image-underline p{margin:0;min-width:0}.page-title.page-title-image-underline h1 span::after{left:0;bottom:-14px;width:100%;height:20px;background: url("${underlineImage}") left center / 100% 14px no-repeat;border-radius:0;transform:none;pointer-events:none}@media(max-width:700px){.page-title.page-title-image-underline{flex-direction:column;align-items:flex-start}}`}</style>}
    <h1><Icon aria-hidden="true" className="page-title-icon" strokeWidth={1.8} /><span>{title}</span></h1>{description && <p>{description}</p>}{children}
  </header>;
}
