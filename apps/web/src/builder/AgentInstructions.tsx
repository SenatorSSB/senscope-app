import {useRef, useState} from "react";

export function AgentInstructions({text, label, action}: {text:string; label:string; action:string}) {
  const [status,setStatus]=useState("");
  const input=useRef<HTMLTextAreaElement>(null);
  return <div className="ide-agent-instructions">
    <textarea readOnly ref={input} aria-label={label} rows={4} value={text}/>
    <div className="ide-glyph-row-actions">
      <button type="button" onClick={async()=>{
        try {
          await navigator.clipboard.writeText(text);
          setStatus("Copied. Paste into your agent.");
        } catch {
          input.current?.select();
          setStatus("Copy the selected text and paste it into your agent.");
        }
      }}>{action}</button>
      {status && <small role="status">{status}</small>}
    </div>
  </div>;
}
