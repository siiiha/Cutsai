import { createContext, useContext, useMemo, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { BookOpenText, ClipboardCheck, Copy, Eye, MessageCircleMore, PencilLine, Split, TextQuote } from "lucide-react";
import PageTitle from "../components/PageTitle.jsx";
import { checkDialogue } from "../api/dialogueApi.js";
import { suggestLines, suggestBubbles } from "./dialogueLayout.js";

const DialogueContext = createContext(null);

// AI작성: 대사와 점검 결과를 화면 전환 동안 메모리에만 보관한다.
export function DialogueProvider({ children }) {
  const [text, setText] = useState("");
  const [checked, setChecked] = useState(null);
  const [spellCheck, setSpellCheck] = useState({ status: "idle", source: "", result: null });
  const requestId = useRef(0);
  const lastSpellResult = useRef(null);

  // AI작성: 화면 이동 중에도 점검 상태를 보관하고 이전 요청의 늦은 응답은 무시한다.
  async function runSpellCheck(source) {
    const id = ++requestId.current;
    // AI작성: 이전에 성공한 동일 대사는 다시 전송하지 않고 검사 결과를 재사용한다.
    if (lastSpellResult.current?.source === source) {
      setSpellCheck({ status: "success", source, result: lastSpellResult.current.result });
      return;
    }
    setSpellCheck({ status: "loading", source, result: null });
    try {
      const result = await checkDialogue(source);
      if (result.origin !== source) throw new Error("원문이 일치하지 않습니다.");
      if (id === requestId.current) {
        lastSpellResult.current = { source, result };
        setSpellCheck({ status: "success", source, result });
      }
    } catch {
      if (id === requestId.current) setSpellCheck({ status: "error", source, result: null });
    }
  }

  return <DialogueContext.Provider value={{ text, setText, checked, setChecked, spellCheck, runSpellCheck }}>{children}</DialogueContext.Provider>;
}

// AI작성: 공백만 바뀐 대사에서 기존 교정 위치를 찾고 원문이 정확히 일치할 때만 반환한다.
function findSpellingStart(source, current, block) {
  const start = block.origin?.beginOffset ?? block.origin?.begin_offset ?? 0;
  const original = block.origin?.content;
  if (!Number.isInteger(start) || start < 0 || typeof original !== "string" || !original || source.slice(start, start + original.length) !== original) return null;
  if (source === current) return start;
  if (source.replace(/\s/gu, "") !== current.replace(/\s/gu, "") || /\s/u.test(source[start])) return null;
  let sourceIndex = 0;
  let currentIndex = 0;
  while (sourceIndex < source.length && currentIndex < current.length) {
    if (/\s/u.test(source[sourceIndex])) { sourceIndex++; continue; }
    if (/\s/u.test(current[currentIndex])) { currentIndex++; continue; }
    if (sourceIndex === start) return current.slice(currentIndex, currentIndex + original.length) === original ? currentIndex : null;
    sourceIndex++;
    currentIndex++;
  }
  return null;
}

// AI작성: 안내 확인 후 현재 입력을 기준으로 결과를 생성하고 원본을 최초 한 번만 보관한다.
export default function DialoguePage() {
  const state = useContext(DialogueContext);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { text, setText, checked, setChecked, spellCheck, runSpellCheck } = state;
  const [copyNotice, setCopyNotice] = useState("");
  const [splitApplied, setSplitApplied] = useState(false);
  const consent = pathname.endsWith("/consent");
  const result = pathname.endsWith("/results");
  // AI작성: 점검한 대사가 같으면 입력과 요청 상태가 바뀌어도 말풍선을 다시 계산하지 않는다.
  const bubbles = useMemo(() => suggestBubbles(checked || ""), [checked]);
  if (consent || (result && checked === null)) return <Navigate to="/dialogue" replace />;
  const stale = result && text !== checked;
  // AI작성: 가독성 점검을 잠시 제외하여 관련 계산을 보관한다.
  // const sentences = (checked || "").match(/[^.!?。！？\n]+[.!?。！？]*/gu) || [];
  // const longSentences = sentences.map((sentence) => sentence.trim()).filter((sentence) => [...sentence].length >= 28);
  const wrapped = bubbles.join("\n\n");

  // AI작성: 빈 입력은 점검하지 않고 현재 대사를 기준으로 통합 결과를 표시한다.
  function runCheck() { if (!text.trim()) return; setChecked(text); setCopyNotice(""); setSplitApplied(false); runSpellCheck(text); navigate("/dialogue/results"); }
  // AI작성: 선택한 제안만 현재 입력에 반영하고 이전 결과를 재적용하지 못하게 한다.
  function apply(value) { setText(value); setCopyNotice(""); }

  // AI작성: 검사 당시 원문의 위치와 내용이 일치할 때만 선택한 교정안을 반영한다.
  function applySpelling(block, replacement) {
    const start = findSpellingStart(spellCheck.source, text, block);
    if (text !== checked || start === null) return;
    apply(text.slice(0, start) + replacement + text.slice(start + block.origin.content.length));
  }

  // AI작성: 분할을 먼저 반영한 뒤 각 말풍선을 기준으로 줄바꿈 제안을 다시 계산한다.
  function applySplit() {
    const divided = bubbles.map((bubble) => bubble.replace(/\n/g, " ")).join("\n\n");
    setText(divided);
    setChecked(divided);
    setSplitApplied(true);
    setCopyNotice("");
  }

  // AI작성: 줄바꿈 제안을 개행 그대로 복사하고 실패 시 안내한다.
  async function copyWrapped() {
    try { await navigator.clipboard.writeText(wrapped); setCopyNotice("복사했어요."); }
    catch { setCopyNotice("복사하지 못했어요. 텍스트를 직접 선택해 복사해 주세요."); }
  }

  return <div className="workspace page-workspace"><main className="main">
    <PageTitle icon={MessageCircleMore} title="대사 점검" description="웹툰 대사를 맞춤법·가독성·줄바꿈까지 한번에 점검하는 대사 리뷰 도구예요." />
    {/* AI작성: 실제 점검 결과와 미연동 상태를 구분하고 좁은 화면에서는 세로로 배치한다. */}
    <style>{`
      .dialogue-pair{grid-template-columns:minmax(0, .85fr) minmax(0, 1.15fr);align-items:start}.dialogue-card{min-width:0;border-color:var(--studio-border);padding:24px}.dialogue-input-card{min-height:448px}.dialogue-card-title{display:flex;align-items:center;gap:9px;margin:0 0 20px;font-size:22px}.dialogue-card-title svg{color:#087744}.dialogue-help{margin:0 0 10px;font-size:13px}.dialogue-input{display:block;width:100%;min-height:220px;resize:none;border-color:#cbded3;background:#fcfefd;font:inherit}.dialogue-input-meta{display:flex;justify-content:flex-end;gap:12px;margin-top:8px}.dialogue-check{width:100%;height:44px;margin-top:18px;border-radius:9px;cursor:pointer}.dialogue-check:disabled{opacity:.5;cursor:not-allowed}
      .dialogue-results{display:grid;gap:10px}.dialogue-result{padding:15px 16px;border:1px solid #dbeae1;border-radius:11px;background:#fff}.dialogue-result h3{display:flex;align-items:center;gap:8px;margin:0;font-size:14px}.dialogue-result h3 svg{flex:none;color:#79609c}.dialogue-result p{margin:8px 0 0;font-size:13px;overflow-wrap:anywhere}.dialogue-result .dialogue-muted{color:#78897e}.dialogue-result .dialogue-prose{white-space:pre-wrap}.dialogue-result-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.dialogue-result-actions button{height:28px;padding:0 9px;font-size:12px;cursor:pointer}.dialogue-bubble{width:fit-content;max-width:100%;margin:8px 0 0;padding:8px 16px;border:1px solid #cfe1d5;border-radius:22px;background:#f2f7f3;color:#263b2c;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.7;text-align:center}.dialogue-split-item{display:flex;align-items:flex-start;gap:10px;margin-top:10px}.dialogue-split-item strong{flex:none;padding:4px 8px;border-radius:8px;background:#e9f9ef;color:#087744;font-size:12px}.dialogue-split-item span{white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px}.dialogue-copy-icon{vertical-align:middle;margin-right:5px}
      .dialogue-correction{align-items:center;flex-wrap:wrap}.dialogue-correction button{height:28px;padding:0 9px;font-size:12px;cursor:pointer} .dialogue-correction .dialogue-correction-revised{background:#fff1cf;color:#7a4b00}
      /* AI작성: 대사 입력 제목과 안내 문구 사이 간격을 줄인다. */
      .dialogue-input-card .dialogue-card-title{margin-bottom:8px}
      @media(max-width:700px){.dialogue-pair{grid-template-columns:1fr}.dialogue-card{padding:18px}.dialogue-input-card{min-height:0}.dialogue-input{min-height:180px}}
    `}</style>
    <div className="pair dialogue-pair"><section className="card dialogue-card dialogue-input-card"><h2 className="dialogue-card-title"><PencilLine aria-hidden="true" size={25} />대사 입력</h2>
      <p className="dialogue-help">점검하고 싶은 대사를 입력하세요.</p>
      {/* AI작성: 대사 입력을 500자로 제한하고 현재 글자 수와 제한을 함께 표시한다. */}
      <textarea aria-label="대사 입력" id="dialogue-text" className="textarea dialogue-input" maxLength={500} value={text} onChange={(event) => { setText(event.target.value); setCopyNotice(""); }} placeholder="점검할 대사를 입력하세요." />
      {/* AI작성: 입력 글자 수와 제한을 표시한다. */}
      <div className="dialogue-input-meta"><small>{text.length}자 / 500자</small></div>
      <button type="button" className="primary dialogue-check" disabled={!text.trim()} onClick={runCheck}>{result ? "다시 점검" : "대사 점검"}</button>
    </section><section className="card dialogue-card"><h2 className="dialogue-card-title"><ClipboardCheck aria-hidden="true" size={25} />점검 결과</h2>
      <div className="dialogue-results">
        {/* AI작성: 맞춤법 결과와 원문 위치를 함께 확인하고 사용자가 선택한 제안만 적용한다. */}
        <div className="dialogue-result"><h3><BookOpenText aria-hidden="true" size={19} />맞춤법·띄어쓰기</h3>{!result || stale || spellCheck.source.replace(/\s/gu, "") !== (checked || "").replace(/\s/gu, "") ? <p className="dialogue-muted">검사할 대사는 바른 서비스로 전송돼요.</p> : spellCheck.status === "loading" ? <p role="status">맞춤법을 확인하고 있어요.</p> : spellCheck.status === "error" ? <p role="status">맞춤법 검사를 불러오지 못했어요. 잠시 후 다시 점검해 주세요.</p> : spellCheck.status !== "success" ? <p className="dialogue-muted">대사를 점검해 주세요.</p> : spellCheck.result.revisedBlocks.length === 0 ? <>{spellCheck.result.revised !== spellCheck.source ? <><div className="dialogue-split-item dialogue-correction"><strong>원문</strong><span>{spellCheck.source}</span><span aria-hidden="true">→</span><strong className="dialogue-correction-revised">수정</strong><span>{spellCheck.result.revised}</span><button type="button" disabled={spellCheck.source !== checked} onClick={() => apply(spellCheck.result.revised)}>적용</button></div>{spellCheck.source !== checked && <p className="dialogue-muted">분할된 대사에 전체 교정을 적용하려면 다시 점검해 주세요.</p>}</> : <p>수정 제안이 없어요.</p>}</> : spellCheck.result.revisedBlocks.map((block, index) => {
          const original = block.origin?.content;
          const candidates = [...new Set([block.revised, ...(Array.isArray(block.revisions) ? block.revisions.map((item) => item.revised) : [])].filter((candidate) => typeof candidate === "string" && candidate !== original))];
          const canApply = findSpellingStart(spellCheck.source, checked, block) !== null;
          return <div key={index}>{candidates.length ? candidates.map((candidate, candidateIndex) => <div className="dialogue-split-item dialogue-correction" key={candidateIndex}><strong>원문</strong><span>{original || "(원문 확인 필요)"}</span><span aria-hidden="true">→</span><strong className="dialogue-correction-revised">수정</strong><span>{candidate || "(삭제)"}</span><button type="button" disabled={!canApply} onClick={() => applySpelling(block, candidate)}>적용</button></div>) : <div className="dialogue-split-item"><strong>원문</strong><span>{original || "(원문 확인 필요)"}</span></div>}{!canApply && <p className="dialogue-muted">원문 위치를 확인할 수 없어 직접 수정해 주세요.</p>}</div>;
        })}</div>
        {/* AI작성: 가독성 점검 화면을 잠시 제외한다.
        <div className="dialogue-result"><h3><Eye aria-hidden="true" size={19} />가독성 점검</h3>{!result || stale ? <p className="dialogue-muted">읽기 긴 문장이 있는지 확인해요.</p> : longSentences.length ? longSentences.map((sentence, index) => <div key={index}><p className="dialogue-prose">{sentence}</p><div className="dialogue-split-item"><strong>가독성</strong><span>28자 이상으로 한 호흡에 읽기 길 수 있어요.</span></div></div>) : <p>제안 없음</p>}</div>
        */}
        <div className="dialogue-result"><h3><Split aria-hidden="true" size={19} />말풍선 분할</h3>{!result || stale ? <p className="dialogue-muted">한 말풍선에 5줄을 목표로 대사를 나눠요.</p> : bubbles.length > 1 ? <><p>{splitApplied ? "분할을 적용했어요." : "기존 빈 줄과 문장부호를 고려해 말풍선을 나눴어요."}</p>{bubbles.map((bubble, index) => <div className="dialogue-split-item" key={index}><strong>말풍선 {index + 1}</strong><span>{bubble.replace(/\n/g, " ")}</span></div>)}{!splitApplied && <div className="dialogue-result-actions"><button type="button" onClick={applySplit}>분할 적용</button></div>}</> : <p>추가 분할 제안 없음</p>}</div>
        <div className="dialogue-result"><h3><TextQuote aria-hidden="true" size={19} />말풍선 안 줄바꿈</h3>{!result || stale ? <p className="dialogue-muted">어절과 호흡을 고려해 가운데가 넓은 형태로 나눠요.</p> : bubbles.length > 1 && !splitApplied ? <p className="dialogue-muted">말풍선 분할을 적용하면 각 말풍선에 맞춰 줄바꿈을 제안해요.</p> : <><p>둥근 말풍선 형태와 읽는 호흡을 고려해 제안해요. 문맥과 실제 말풍선 크기에 맞게 조정해 주세요.</p>{bubbles.map((bubble, index) => <div key={index}><div className="dialogue-split-item"><strong>말풍선 {index + 1}</strong></div><div className="dialogue-bubble">{bubble}</div></div>)}<div className="dialogue-result-actions"><button type="button" onClick={copyWrapped}><Copy className="dialogue-copy-icon" aria-hidden="true" size={14} />복사</button><button type="button" onClick={() => apply(wrapped)}>줄바꿈 적용</button></div>{copyNotice && <p role="status">{copyNotice}</p>}</>}</div>
      </div>
    </section></div>
  </main></div>;
}
