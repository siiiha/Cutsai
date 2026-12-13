import { createContext, useRef, useState } from "react";
import { checkDialogue } from "../../api/dialogueApi.js";

export const DialogueContext = createContext(null);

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

