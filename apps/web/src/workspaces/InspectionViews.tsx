import {useMemo, useRef, useState} from "react";

// Keep the complete source available for copying. Large objects default to a
// bounded field index so inspecting a record doesn't expand the entire page.
export function RecordView({text, label = "Record", sourceField}: {
  text: string;
  label?: string;
  sourceField?: {name:string; className?:string};
}) {
  // Explicit source and evidence views open on the original text. Avoid indexing
  // a complete device capture until someone asks to browse its fields.
  const [exact,setExact] = useState(!!sourceField);
  const raw = useRef<HTMLTextAreaElement>(null);
  const deferred = !!sourceField && exact;
  const [filter,setFilter] = useState("");
  const [offset,setOffset] = useState(0);
  const limit = 12;
  const rows = useMemo(() => {
    if (deferred) return [];
    const result: [string,string][] = [];
    function collect(value:unknown, path:string) {
      if (value !== null && typeof value === "object") {
        const entries = Object.entries(value);
        if (entries.length) {
          for (const [k,v] of entries) collect(v,Array.isArray(value) ? path+"["+k+"]" : path ? path+"."+k : k);
          return;
        }
      }
      result.push([path || "Value",JSON.stringify(value)]);
    }
    try { collect(JSON.parse(text),""); } catch { return []; }
    return result;
  },[text,deferred]);
  const query = rows.length > limit ? filter.trim().toLowerCase() : "";
  const matches = query ? rows.filter(([field,value]) => field.toLowerCase().includes(query) || value.toLowerCase().includes(query)) : rows;
  const start = offset >= matches.length ? 0 : offset;
  const showSource = exact || !rows.length;
  const canBrowse = deferred ? /^\s*[\[{]/.test(text) : rows.length > 0;
  return <div className="inspection-record" role="group" aria-label={label}>
    {(canBrowse || sourceField) && <div className="inspection-toolbar">
      {canBrowse && <>
        <button type="button" aria-pressed={!showSource} onClick={()=>setExact(false)}>Fields</button>
        <button type="button" aria-pressed={showSource} onClick={()=>setExact(true)}>Exact JSON</button>
      </>}
      {sourceField && showSource && <button type="button" onClick={()=>raw.current?.select()}>Select all text</button>}
      {sourceField && !exact && !rows.length && <small role="status">No fields available for this text.</small>}
      {!exact && rows.length > limit && <input type="search" aria-label={"Filter "+label+" fields"} placeholder="Find a field or value"
        value={filter} onChange={event=>{setFilter(event.target.value); setOffset(0);}} />}
    </div>}
    {showSource ? sourceField
      ? <textarea readOnly ref={raw} className={sourceField.className} aria-label={sourceField.name} value={text} />
      : <pre tabIndex={0}>{text}</pre> : <>
      {matches.length > 0 ? <div key={start} className="inspection-scroll"><table aria-label="Field values">
        <thead><tr><th>Field</th><th>Value</th></tr></thead>
        <tbody>{matches.slice(start,start+limit).map(([field,value],i)=><tr key={i}>
          <th scope="row">{field}</th><td><code>{value.length > 180 ? value.slice(0,177)+"…" : value}</code>
          {value.length > 180 && <button type="button" onClick={()=>setExact(true)}>View full JSON</button>}</td>
        </tr>)}</tbody>
      </table></div> : <p aria-live="polite">No fields match. Clear the search to see all fields.</p>}
      {matches.length > limit && <div className="inspection-toolbar">
        <button type="button" disabled={!start} onClick={()=>setOffset(start-limit)}>Previous</button>
        <span aria-live="polite">{start+1}–{Math.min(start+limit,matches.length)} of {matches.length}</span>
        <button type="button" disabled={start+limit >= matches.length} onClick={()=>setOffset(start+limit)}>Next</button>
      </div>}
    </>}
  </div>;
}

export function ChoiceIndex<T extends string | number>({label,items,value,select}:{
  label:string; items: readonly {id:T; name:string; hint?:string}[]; value:T; select:(id:T)=>void;
}) {
  const [filter,setFilter] = useState("");
  const query = items.length > 8 ? filter.trim().toLowerCase() : "";
  const visible = items.filter(item => !query || (item.name+" "+(item.hint ?? "")).toLowerCase().includes(query));
  return <div className="inspection-index" role="group" aria-label={label}>
    {items.length > 8 && <input type="search" aria-label={"Search "+label} value={filter}
      placeholder={"Search "+label.toLowerCase()} onChange={event=>setFilter(event.currentTarget.value)}/>}
    <div>{visible.map(item=><button type="button" key={item.id} aria-pressed={item.id === value}
      onClick={()=>select(item.id)}>{item.name}{item.hint && <small>{item.hint}</small>}</button>)}</div>
    {query && !visible.some(item=>item.id===value) && <p aria-live="polite">
      {!visible.length && "No matches. "}Showing {items.find(item=>item.id===value)?.name} until you select another result.{" "}
      <button type="button" onClick={()=>setFilter("")}>Clear search</button>
    </p>}
  </div>;
}
