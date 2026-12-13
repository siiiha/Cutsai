import { Link } from "react-router-dom";
import { AudioLines, MessageCircleMore, MonitorPlay } from "lucide-react";
import WorkLayout from "../../components/WorkLayout.jsx";
import heroImage from "./landing-hero.webp";
import jumpBat from "./landing-jump-bat.webp";
import titleBrush from "./landing-brush.webp";
import titleRays from "./landing-rays.webp";
import manuscriptImage from "./landing-manuscript.webp";
import dialogueImage from "./landing-dialogue.webp";
import soundImage from "./landing-sound.webp";

// AI작성: 실제 비회원 기능 경로와 카드에 표시할 내용을 함께 관리한다.
const features = [
  { title: "원고 미리보기", description: "업로드한 원고를 회차별로 미리 확인하고,\n수정이 필요한 부분을 빠르게 체크해요.", to: "/manuscript/upload", Icon: MonitorPlay },
  { title: "대사 점검", description: "웹툰 대사를 맞춤법·가독성·줄바꿈까지\n한번에 점검하고 자연스럽게 다듬어요.", to: "/dialogue", Icon: MessageCircleMore },
  { title: "효과음 찾기", description: "상황에 어울리는 효과음과 의성어를 찾고,\n장면에 맞게 골라보세요.", to: "/sound-effects", Icon: AudioLines },
];

// AI작성: 비회원에게 제공 중인 기능과 실제 진입 경로를 소개한다.
export default function Landing() {
  return <>
    <WorkLayout />
    {/* AI작성: 소개 문구와 일러스트를 나란히 놓고 작은 화면에서는 순서대로 쌓는다. */}
    <style>{`
      /* AI작성: 홈 화면의 배경을 흰색으로 표시한다. */
      body:has(.landing-home){background:#fff}
      .landing-home{width:min(100% - 64px,var(--content-width));margin:0 auto;padding:46px 0 56px}.landing-intro{display:grid;place-items:center;gap:20px;min-height:290px;padding:30px 20px 38px;text-align:center}.landing-intro.has-image{grid-template-columns:1fr 1fr;text-align:left;gap:32px}.landing-intro-content{min-width:0}.landing-intro h1{font-size:clamp(32px,4vw,48px);line-height:1.2;letter-spacing:-1.5px;overflow-wrap:anywhere}.landing-intro p{margin:18px 0 24px;font-size:17px;color:#58635d}.landing-intro-link{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:48px;padding:0 22px;border-radius:9px;background:var(--studio-mint);color:#151a17;font-weight:700;font-size:16px;text-decoration:none}.landing-intro-image{width:100%;height:auto;max-height:300px;object-fit:contain}.landing-features{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}.landing-feature{display:flex;flex-direction:column;min-width:0;min-height:220px;padding:24px;border-color:var(--studio-border)}.landing-feature-heading{display:flex;align-items:center;gap:10px}.landing-feature-heading svg{flex:none;color:var(--studio-green)}.landing-feature h2{margin:0;font-size:20px}.landing-feature p{margin:16px 0 0;font-size:14px;overflow-wrap:anywhere}.landing-feature{color:inherit;text-decoration:none}.landing-intro-link:focus-visible,.landing-feature:focus-visible{outline:2px solid #087744;outline-offset:3px}
      @media(max-width:700px){.landing-home{width:calc(100% - 32px);padding:24px 0 40px}.landing-intro,.landing-intro.has-image{grid-template-columns:1fr;min-height:0;padding:36px 4px;text-align:center}.landing-intro h1{font-size:32px}.landing-intro p{font-size:15px}.landing-features{grid-template-columns:1fr;gap:12px}.landing-feature{min-height:0;padding:20px}}
      /* AI작성: 원본 비율의 일러스트와 소개 글을 정렬하고 카드 링크를 같은 높이에 둔다. */
      /* AI작성: 소개 영역과 기능 카드 사이 여백을 줄인다. */
      .landing-home{padding-top:24px}.landing-intro.has-image{grid-template-columns:minmax(0,1fr) minmax(0,620px);align-items:center;justify-items:stretch;min-height:0;padding:16px 40px 8px;text-align:left}.landing-intro-image{display:block;width:100%;max-width:620px;max-height:none;height:auto;justify-self:end;border-radius:14px}.landing-feature{min-height:180px}.landing-feature p{margin-top:12px}
      /* AI작성: 넓은 화면에서는 제목을 한 줄로 유지하며 이미지보다 앞에 표시한다. */
      /* AI작성: 제목 위에 여백을 추가한다. */
      .landing-intro-content{position:relative;z-index:1;padding-top:16px}.landing-intro h1{white-space:nowrap;font-weight:800}
      /* AI작성: 기능 카드의 아이콘과 제목을 함께 강조하고 설명 글자는 작게 표시한다. */
      .landing-feature-heading svg{width:34px;height:34px}.landing-feature h2{font-size:24px}
      /* AI작성: 제목의 첫 단어를 기준으로 붓선과 강조선을 배치한다. */
      .landing-title-word{position:relative;display:inline-block}.landing-title-brush{position:absolute;left:-.08em;top:95%;width:4.5em;height:auto;pointer-events:none}.landing-title-rays{position:absolute;right:calc(100% - .60em);bottom:36%;width:1.5em;height:auto;pointer-events:none;z-index:-1}
      /* AI작성: 제목 밑줄과 설명 문구 사이에 여유를 둔다. */
      .landing-intro p{margin-top:40px}
      @media(max-width:700px){.landing-intro.has-image{grid-template-columns:1fr;gap:24px;padding:20px 0 8px}.landing-intro-image{justify-self:center;max-width:500px}.landing-feature{min-height:0}}
      /* AI작성: 카드 이미지를 원본 비율로 표시한다. */
      /* AI작성: 세 기능 카드를 아래로 내려 메인 이미지와 간격을 둔다. */
      .landing-features{position:relative;margin-top:0}
      @media(max-width:700px){.landing-features{margin-top:-8px}}
      .landing-feature-image{display:block;width:100%;height:150px;object-fit:contain;margin-top:12px}
      @media(max-width:700px){.landing-intro h1{white-space:normal}.landing-title-rays{display:none}.landing-title-brush{width:3.2em;height:auto}}
      /* AI작성: 데스크톱에서 후터 공간을 확보하고 작은 화면에서는 자연스럽게 스크롤한다. */
      @media(min-width:701px){.landing-home{padding-top:8px;padding-bottom:16px}.landing-intro.has-image{padding-top:8px;padding-bottom:8px}.landing-intro-image{max-height:clamp(200px,calc(100vh - 520px),360px);width:auto;max-width:100%;object-fit:contain}.landing-feature{padding:18px;min-height:0}.landing-feature-image{height:clamp(70px,calc(100vh - 680px),150px)}}
      /* AI작성: 넓은 화면의 남는 공간을 카드 위에 배분해 푸터와 카드 사이 여백을 줄인다. */
      @media(min-width:1101px){.landing-home{min-height:calc(100dvh - 134px);display:flex;flex-direction:column}.landing-features{margin-top:auto;margin-bottom:16px}}
      /* AI작성: 메인 일러스트 안에 박쥐를 겹쳐 배치하고 기존 카드 위치를 유지한다. */
      .landing-hero-art{position:relative;justify-self:end;width:fit-content;max-width:100%}.landing-hero-bat{position:absolute;left:22%;top:8%;width:55%;height:84%;object-fit:contain;pointer-events:none}
      @media(max-width:700px){.landing-hero-art{justify-self:center}}
      @media(min-width:701px){.landing-hero-art{transform:translateY(18px) scale(1.06);transform-origin:center right}}
    `}</style>
    <main className="landing-home">
      <section className={`landing-intro${heroImage ? " has-image" : ""}`}>
        <div className="landing-intro-content">
          {/* AI작성: 시각 장식은 보조 기술에 읽히지 않도록 제목 텍스트와 분리한다. */}
          <h1><span className="landing-title-word">웹툰을<img className="landing-title-brush" src={titleBrush} alt="" aria-hidden="true" /><img className="landing-title-rays" src={titleRays} alt="" aria-hidden="true" /></span> 만드는 사이마다</h1>
          <p>원고를 확인하고, 대사를 다듬고, 일정 체크를<br />한번에 관리해요!</p>
          <Link className="landing-intro-link" to="/manuscript/upload"><MonitorPlay aria-hidden="true" size={20} />원고 미리보기</Link>
        </div>
        {/* AI작성: 기존 일러스트 위에 점프하는 박쥐를 장식으로 표시한다. */}
        {heroImage && <div className="landing-hero-art"><img className="landing-intro-image" src={heroImage} alt="" /><img className="landing-hero-bat" src={jumpBat} alt="" /></div>}
      </section>
      <section className="landing-features" aria-label="비회원 이용 기능">
        {/* AI작성: 카드 전체를 링크로 제공한다. */}
        {features.map(({ title, description, to, Icon }) => <Link className="card landing-feature" key={to} to={to}>
          <div className="landing-feature-heading"><Icon aria-hidden="true" size={27} /><h2>{title}</h2></div>
          {/* AI작성: 설명에 지정한 줄바꿈을 화면에 반영한다. */}
          <p className="description-text">{description}</p>
          {/* AI작성: 각 기능 카드에 제공된 이미지를 표시한다. */}
          {to === "/manuscript/upload" && <img className="landing-feature-image" src={manuscriptImage} alt="" />}
          {to === "/dialogue" && <img className="landing-feature-image" src={dialogueImage} alt="" />}
          {to === "/sound-effects" && <img className="landing-feature-image" src={soundImage} alt="" />}
        </Link>)}
      </section>
    </main>
  </>;
}
