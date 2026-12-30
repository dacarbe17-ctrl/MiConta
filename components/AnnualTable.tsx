"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { eur, parseEuros } from "@/lib/money";
import { reportXlsx } from "@/lib/report-xlsx";

type Value = { actual: number | null; planned: number | null };
export type ReportRow = { label: string; depth: number; id?: string; values: Value[] };
const months = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
function total(values: Value[]): Value {
  const sum = (k: keyof Value) => values.some(v => v[k] !== null) ? values.reduce((s,v) => s+(v[k]??0),0) : null;
  return {actual:sum("actual"), planned:sum("planned")};
}
const deviation = (v: Value) => v.actual !== null && v.planned !== null && v.planned !== 0 ? (v.actual-v.planned)/Math.abs(v.planned)*100 : null;
export function AnnualTable({household,year,rows}: {household:string;year:number;rows:ReportRow[]}) {
  const router = useRouter();
  const [collapsed,setCollapsed] = useState<Set<string>>(new Set());
  const [message,setMessage] = useState("");
  const [editing,setEditing] = useState<string|null>(null);
  const [draft,setDraft] = useState("");
  const [saving,setSaving] = useState(false);
  function toggle(key:string) { setCollapsed(prev=>{const next=new Set(prev); if(next.has(key)) next.delete(key); else next.add(key); return next;}); }
  async function save(id:string, month:number) {
    const cents = draft.trim()==="" ? null : parseEuros(draft);
    if(draft.trim()!=="" && (cents===null || cents<0)) { setMessage("Introduce un importe válido."); return; }
    setSaving(true);
    const {error} = await supabaseBrowser().rpc("save_budget",{target:household,category:id,period:year+"-"+String(month+1).padStart(2,"0")+"-01",amount:cents});
    setSaving(false);
    if(error) {setMessage("No se pudo guardar la previsión."); return;}
    setEditing(null); setMessage("Previsión guardada."); router.refresh();
  }
  function exportFile() {
    const bytes=reportXlsx(year,rows);
    const blob=new Blob([new Uint8Array(bytes)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
    const url=URL.createObjectURL(blob), a=document.createElement("a"); a.href=url; a.download="MiConta-resumen-"+year+".xlsx"; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  let section="", group="";
  const rendered = rows.map((r,index)=>{
    if(r.depth===0) {section=String(index);group="";}
    if(r.depth===1) group=String(index);
    const key=section+":"+group;
    const hidden=(r.depth>0 && collapsed.has(section)) || (r.depth>1 && collapsed.has(key));
    if(hidden) return null;
    const toggleKey=r.depth===0?section:key;
    const vals=[...r.values,total(r.values)];
    return <tr key={index} style={{fontWeight:r.depth<2?700:400}}>
      <th style={{position:"sticky",left:0,background:"var(--mc-bg, #fff)",textAlign:"left",paddingLeft:8+r.depth*14,minWidth:190}}>
        {r.depth<2 ? <button type="button" onClick={()=>toggle(toggleKey)} style={{background:"none",color:"inherit",border:0,padding:"0 6px 0 0",cursor:"pointer"}}>{collapsed.has(toggleKey)?"▸":"▾"}</button> : null}{r.label}
      </th>
      {vals.map((v,m)=><FragmentCells key={m}>
        <td className="num r">{v.actual===null?"—":eur(v.actual)}</td>
        <td className="num r">{r.id && m<12 ? editing===r.id+":"+m ?
          <span style={{display:"inline-flex",gap:3}}><input autoFocus aria-label="Previsión" inputMode="decimal" value={draft} onChange={e=>setDraft(e.target.value)} onKeyDown={e=>{if(e.key==="Enter") void save(r.id!,m); if(e.key==="Escape") setEditing(null);}} style={{width:95}}/>
          <button disabled={saving} onClick={()=>void save(r.id!,m)}>✓</button><button onClick={()=>setEditing(null)}>×</button></span> :
          <button type="button" title="Editar previsión" onClick={()=>{setEditing(r.id+":"+m);setDraft(v.planned===null?"":(v.planned/100).toFixed(2).replace(".",","));setMessage("");}}
            style={{border:0,background:"transparent",color:"inherit",cursor:"pointer",textDecoration:"underline dotted"}}>{v.planned===null?"—":eur(v.planned)}</button>
          : v.planned===null?"—":eur(v.planned)}</td>
        <td className="num r">{deviation(v)===null?"—":deviation(v)!.toFixed(1)+" %"}</td>
      </FragmentCells>)}
    </tr>;
  });
  return <div className="card">
    <button type="button" onClick={exportFile}>Descargar resumen Excel</button>
    {message && <p role="status">{message}</p>}
    <div style={{overflowX:"auto",marginTop:16}}>
      <table style={{whiteSpace:"nowrap",borderCollapse:"collapse"}}>
        <thead><tr><th rowSpan={2}>Concepto</th>{[...months,"Total "+year].map(m=><th key={m} colSpan={3} style={{textAlign:"center"}}>{m}</th>)}</tr>
          <tr>{Array.from({length:13},(_,i)=><FragmentCells key={i}><th>Real</th><th>Previsión</th><th>Desv. %</th></FragmentCells>)}</tr></thead>
        <tbody>{rendered}</tbody>
      </table>
    </div>
  </div>;
}
import { Fragment as FragmentCells } from "react";
