import { createContext, useContext, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";

const DialogueContext = createContext(null);

// AI작성: 대사와 점검 결과를 화면 전환 동안 메모리에만 보관한다.
export function DialogueProvider({ children }) {
  const [text, setText] = useState("");
  const [stage, setStage] = useState("콘티");
  const [original, setOriginal] = useState(null);
  const [checked, setChecked] = useState(null);
  return <DialogueContext.Provider value={{ text, setText, stage, setStage, original, setOriginal, checked, setChecked }}>{children}</DialogueContext.Provider>;
}

// AI작성: 문장 끝을 우선 분리하고 긴 말풍선은 쉼표 또는 어절 경계에서 나눈다.
function splitBubbles(value) {
  const sentences = [];
  const ends = /[.!?。！？]+["'”’」』]*/gu;
  let start = 0;
  for (const match of value.matchAll(ends)) {
    const end = match.index + match[0].length;
    if (value.slice(end).trim()) {
      const sentence = value.slice(start, end).trim();
      if (sentence) sentences.push(sentence);
      start = end;
    }
  }
  const last = value.slice(start).trim();
  if (last) sentences.push(last);

  const bubbles = [];
  for (const sentence of sentences) {
    let remaining = sentence;
    while ([...remaining].length >= 28) {
      const chars = [...remaining];
      const min = Math.ceil(chars.length / 3);
      const max = Math.floor(chars.length * 2 / 3);
      const commas = [];
      const spaces = [];
      for (let i = min; i <= max; i++) {
        if (/[，,]/u.test(chars[i - 1]) && chars.slice(i).join("").trim()) commas.push(i);
        if (/\s/u.test(chars[i]) && !/[.!?。！？,，]/u.test(chars.slice(i).join("").trimStart()[0] || "")) spaces.push(i);
      }
      const candidates = commas.length ? commas : spaces;
      if (!candidates.length) break;
      const boundary = candidates.reduce((best, point) => Math.abs(point - chars.length / 2) < Math.abs(best - chars.length / 2) ? point : best);
      const head = chars.slice(0, boundary).join("").trim();
      const tail = chars.slice(boundary).join("").trim();
      if (!head || !tail) break;
      bubbles.push(head);
      remaining = tail;
    }
    if (remaining) bubbles.push(remaining);
  }
  return bubbles.length > 1 ? bubbles : [];
}

// AI작성: 기존 줄바꿈을 보존하며 문장부호와 어절 사이 공백만 줄바꿈으로 바꾼다.
function wrapLines(value) {
  return value.split("\n").map((line) => {
    let remaining = line;
    let output = "";
    while (remaining.length > 18) {
      const candidates = [...remaining.matchAll(/\s+/g)].filter((m) => m.index >= 12 && m.index <= 18 && m.index + m[0].length < remaining.length);
      if (!candidates.length) break;
      const punctuation = candidates.filter((m) => /[.!?。！？,，]$/.test(remaining.slice(0, m.index)));
      const boundary = (punctuation.length ? punctuation : candidates).at(-1);
      output += remaining.slice(0, boundary.index + boundary[0].length) + "\n";
      remaining = remaining.slice(boundary.index + boundary[0].length);
    }
    return output + remaining;
  }).join("\n");
}

// AI작성: 안내 확인 후 현재 입력을 기준으로 결과를 생성하고 원본을 최초 한 번만 보관한다.
export default function DialoguePage() {
  const state = useContext(DialogueContext);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { text, setText, stage, setStage, original, setOriginal, checked, setChecked } = state;
  const consent = pathname.endsWith("/consent");
  const result = pathname.endsWith("/results");
  if ((consent && !text.trim()) || (result && checked === null)) return <Navigate to="/dialogue" replace />;
  const stale = result && text !== checked;
  const sentences = (checked || "").match(/[^.!?。！？\n]+[.!?。！？]*/gu) || [];
  const longSentences = sentences.map((sentence) => sentence.trim()).filter((sentence) => [...sentence].length >= 28);
  const bubbles = splitBubbles(checked || "");
  const wrapped = wrapLines(checked || "");

  // AI작성: 빈 입력은 실행하지 않고 이용 안내를 먼저 표시한다.
  function requestCheck() { if (text.trim()) navigate("/dialogue/consent"); }
  // AI작성: 현재 대사를 점검 기준으로 고정하고 통합 결과로 이동한다.
  function runCheck() { if (!text.trim()) return; if (original === null) setOriginal(text); setChecked(text); navigate("/dialogue/results"); }
  // AI작성: 선택한 제안만 현재 입력에 반영하고 이전 결과를 재적용하지 못하게 한다.
  function apply(value) { setText(value); }

  return <div className="workspace"><main className="main">
    <header className="head"><h1>대사 점검</h1><p>한 말풍선 분량의 대사를 확인하세요.</p></header>
    <div className="row">{["콘티", "완성"].map((item) => <button type="button" key={item} className={stage === item ? "soft" : ""} aria-pressed={stage === item} onClick={() => setStage(item)}>{item}</button>)}</div><br />
    <div className="pair"><section className="card"><h2>대사 입력</h2>
      <label htmlFor="dialogue-text">말풍선 하나에 들어갈 대사</label>
      <textarea id="dialogue-text" className="textarea" style={{display:"block", width:"100%", boxSizing:"border-box"}} value={text} onChange={(event) => setText(event.target.value)} placeholder="점검할 대사를 입력하세요." />
      <div className="row spread"><small>입력한 대사는 저장되지 않습니다.</small><button type="button" className="primary" disabled={!text.trim()} onClick={requestCheck}>{result ? "다시 확인하기" : "안내 보기"}</button></div>
      {original !== null && <><h3>처음 입력한 원문</h3><p style={{whiteSpace:"pre-wrap"}}>{original}</p></>}
    </section><section className="card"><h2>점검 결과</h2>
      {!result ? <p>대사를 입력하고 점검을 시작하면 제안이 표시됩니다.</p> : <>
        {stale && <p role="status">대사가 변경되었습니다. 현재 대사에 대한 제안을 보려면 다시 점검해 주세요.</p>}
        <div className="result"><b>맞춤법·띄어쓰기</b><p>맞춤법 검사 준비 중</p></div>
        <div className="result"><b>가독성 점검</b>{longSentences.length ? longSentences.map((sentence, index) => <p key={index} style={{whiteSpace:"pre-wrap"}}>{sentence}<br /><small>28자 이상으로 한 호흡에 읽기 길 수 있어요.</small></p>) : <p>제안 없음</p>}</div>
        <div className="result"><b>말풍선 분할</b>{bubbles.length ? <><p>문장 끝이나 쉼표, 어절 사이에서 호흡을 나눌 수 있어요.</p>{bubbles.map((bubble, index) => <p key={index}><strong>말풍선 {index + 1}</strong> <span className="bubble" style={{whiteSpace:"pre-wrap"}}>{bubble}</span></p>)}<button type="button" disabled={stale} onClick={() => apply(bubbles.join("\n\n"))}>분할 적용</button></> : <p>제안 없음</p>}</div>
        <div className="result"><b>말풍선 안 줄바꿈</b>{wrapped !== checked ? <><p>문장부호와 어절 경계에서 줄을 나눌 수 있어요.</p><p className="bubble" style={{whiteSpace:"pre-wrap"}}>{wrapped}</p><p><button type="button" disabled={stale} onClick={() => apply(wrapped)}>줄바꿈 적용</button></p></> : <p>제안 없음</p>}</div>
      </>}
    </section></div>
  </main>{consent && <div className="modalshade"><div className="card modal" role="dialog" aria-modal="true" aria-labelledby="dialogue-guide"><h2 id="dialogue-guide">대사 점검 이용 안내</h2><div className="notice">입력한 대사를 브라우저에서 점검합니다. 결과는 참고용이며 선택한 제안만 적용됩니다. 맞춤법 검사는 준비 중입니다.</div><div className="actions"><button type="button" onClick={() => navigate("/dialogue")}>닫기</button><button type="button" className="primary" onClick={runCheck}>확인하고 점검</button></div></div></div>}</div>;
}
