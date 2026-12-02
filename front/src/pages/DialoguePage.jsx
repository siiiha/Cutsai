import { createContext, useContext, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { BookOpenText, ClipboardCheck, Copy, Eye, MessageCircleMore, PencilLine, Split, TextQuote } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";

const DialogueContext = createContext(null);

// AI작성: 대사와 점검 결과를 화면 전환 동안 메모리에만 보관한다.
export function DialogueProvider({ children }) {
  const [text, setText] = useState("");
  const [original, setOriginal] = useState(null);
  const [checked, setChecked] = useState(null);
  return <DialogueContext.Provider value={{ text, setText, original, setOriginal, checked, setChecked }}>{children}</DialogueContext.Provider>;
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
  const { text, setText, original, setOriginal, checked, setChecked } = state;
  const [copyNotice, setCopyNotice] = useState("");
  const consent = pathname.endsWith("/consent");
  const result = pathname.endsWith("/results");
  if (consent || (result && checked === null)) return <Navigate to="/dialogue" replace />;
  const stale = result && text !== checked;
  const sentences = (checked || "").match(/[^.!?。！？\n]+[.!?。！？]*/gu) || [];
  const longSentences = sentences.map((sentence) => sentence.trim()).filter((sentence) => [...sentence].length >= 28);
  const bubbles = splitBubbles(checked || "");
  const wrapped = wrapLines(checked || "");

  // AI작성: 빈 입력은 점검하지 않고 현재 대사를 기준으로 통합 결과를 표시한다.
  function runCheck() { if (!text.trim()) return; if (original === null) setOriginal(text); setChecked(text); setCopyNotice(""); navigate("/dialogue/results"); }
  // AI작성: 선택한 제안만 현재 입력에 반영하고 이전 결과를 재적용하지 못하게 한다.
  function apply(value) { setText(value); setCopyNotice(""); }

  // AI작성: 줄바꿈 제안을 개행 그대로 복사하고 실패 시 안내한다.
  async function copyWrapped() {
    try { await navigator.clipboard.writeText(wrapped); setCopyNotice("복사했어요."); }
    catch { setCopyNotice("복사하지 못했어요. 텍스트를 직접 선택해 복사해 주세요."); }
  }

  return <div className="workspace page-workspace"><main className="main">
    <PageTitle icon={MessageCircleMore} title="대사 점검" description="웹툰 대사를 맞춤법·가독성·줄바꿈까지 한번에 점검하는 대사 리뷰 도구예요." />
    {/* AI작성: 실제 점검 결과와 미연동 상태를 구분하고 좁은 화면에서는 세로로 배치한다. */}
    <style>{`
      .dialogue-pair{grid-template-columns:minmax(0, .85fr) minmax(0, 1.15fr);align-items:start}.dialogue-card{min-width:0;border-color:var(--studio-border);padding:24px}.dialogue-card-title{display:flex;align-items:center;gap:9px;margin:0 0 20px;font-size:18px}.dialogue-card-title svg{color:#087744}.dialogue-help{margin:0 0 10px;font-size:13px}.dialogue-input{display:block;width:100%;min-height:220px;resize:vertical;border-color:#cbded3;background:#fcfefd;font:inherit}.dialogue-input-meta{display:flex;justify-content:space-between;gap:12px;margin-top:8px}.dialogue-check{width:100%;height:44px;margin-top:18px;border-radius:9px;cursor:pointer}.dialogue-check:disabled{opacity:.5;cursor:not-allowed}.dialogue-original{margin-top:20px;padding:14px;border-radius:10px;background:#f5f9f6}.dialogue-original h3{margin:0;font-size:13px}.dialogue-original p{margin:6px 0 0;white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}
      .dialogue-results{display:grid;gap:10px}.dialogue-result{padding:15px 16px;border:1px solid #dbeae1;border-radius:11px;background:#fff}.dialogue-result h3{display:flex;align-items:center;gap:8px;margin:0;font-size:14px}.dialogue-result h3 svg{flex:none;color:#79609c}.dialogue-result p{margin:8px 0 0;font-size:13px;overflow-wrap:anywhere}.dialogue-result .dialogue-muted{color:#78897e}.dialogue-result .dialogue-prose{white-space:pre-wrap}.dialogue-result-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.dialogue-result-actions button{height:34px;font-size:12px;cursor:pointer}.dialogue-bubble{position:relative;margin:12px 0 2px;padding:20px 24px;border:1px solid #d6c5ec;border-radius:22px;background:#faf6ff;color:#282033;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.7}.dialogue-split-item{display:flex;align-items:flex-start;gap:10px;margin-top:10px}.dialogue-split-item strong{flex:none;padding:4px 8px;border-radius:8px;background:#e9f9ef;color:#087744;font-size:12px}.dialogue-split-item span{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}.dialogue-notice{margin:0 0 12px;padding:12px;border-radius:9px;background:#fff3d6;color:#805100;font-size:13px}.dialogue-copy-icon{vertical-align:middle;margin-right:5px}
      @media(max-width:700px){.dialogue-pair{grid-template-columns:1fr}.dialogue-card{padding:18px}.dialogue-input{min-height:180px}}
    `}</style>
    <div className="pair dialogue-pair"><section className="card dialogue-card"><h2 className="dialogue-card-title"><PencilLine aria-hidden="true" size={21} />대사 입력</h2>
      <p className="dialogue-help">한 말풍선 분량의 대사를 입력해 주세요.</p>
      <textarea aria-label="대사 입력" id="dialogue-text" className="textarea dialogue-input" value={text} onChange={(event) => { setText(event.target.value); setCopyNotice(""); }} placeholder="점검할 대사를 입력하세요." />
      <div className="dialogue-input-meta"><small>입력한 대사는 저장되지 않습니다.</small><small>{text.length}자</small></div>
      <button type="button" className="primary dialogue-check" disabled={!text.trim()} onClick={runCheck}>{result ? "다시 점검" : "대사 점검"}</button>
      {original !== null && <div className="dialogue-original"><h3>처음 입력한 원문</h3><p>{original}</p></div>}
    </section><section className="card dialogue-card"><h2 className="dialogue-card-title"><ClipboardCheck aria-hidden="true" size={21} />점검 결과</h2>
      {stale && <p role="status" className="dialogue-notice">대사가 변경되었습니다. 현재 대사에 대한 제안을 보려면 다시 점검해 주세요.</p>}
      {!result && <p className="dialogue-help">대사를 입력하고 점검을 시작하면 제안이 표시됩니다.</p>}
      <div className="dialogue-results">
        <div className="dialogue-result"><h3><BookOpenText aria-hidden="true" size={19} />맞춤법·띄어쓰기</h3><p className="dialogue-muted">맞춤법 검사는 아직 연동되지 않았어요.</p></div>
        <div className="dialogue-result"><h3><Eye aria-hidden="true" size={19} />가독성 점검</h3>{!result || stale ? <p className="dialogue-muted">{stale ? "다시 점검하면 결과가 표시돼요." : "점검 후 제안이 표시돼요."}</p> : longSentences.length ? longSentences.map((sentence, index) => <p key={index} className="dialogue-prose">{sentence}<br /><small>28자 이상으로 한 호흡에 읽기 길 수 있어요.</small></p>) : <p>제안 없음</p>}</div>
        <div className="dialogue-result"><h3><Split aria-hidden="true" size={19} />말풍선 분할</h3>{!result || stale ? <p className="dialogue-muted">{stale ? "다시 점검하면 결과가 표시돼요." : "점검 후 제안이 표시돼요."}</p> : bubbles.length ? <><p>문장 끝이나 쉼표, 어절 사이에서 호흡을 나눌 수 있어요.</p>{bubbles.map((bubble, index) => <div className="dialogue-split-item" key={index}><strong>말풍선 {index + 1}</strong><span>{bubble}</span></div>)}<div className="dialogue-result-actions"><button type="button" onClick={() => apply(bubbles.join("\n\n"))}>분할 적용</button></div></> : <p>제안 없음</p>}</div>
        <div className="dialogue-result"><h3><TextQuote aria-hidden="true" size={19} />말풍선 안 줄바꿈</h3>{!result || stale ? <p className="dialogue-muted">{stale ? "다시 점검하면 결과가 표시돼요." : "점검 후 제안이 표시돼요."}</p> : wrapped !== checked ? <><p>문장부호와 어절 경계에서 줄을 나눌 수 있어요.</p><div className="dialogue-bubble">{wrapped}</div><div className="dialogue-result-actions"><button type="button" onClick={copyWrapped}><Copy className="dialogue-copy-icon" aria-hidden="true" size={14} />복사</button><button type="button" onClick={() => apply(wrapped)}>줄바꿈 적용</button></div>{copyNotice && <p role="status">{copyNotice}</p>}</> : <p>제안 없음</p>}</div>
      </div>
    </section></div>
  </main></div>;
}
