import { useState, useMemo, useRef, useEffect } from "react";
import * as XLSX from "https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";

// ─────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────
const QS_FLOW  = ["Draft","Pending Estimate","In Progress","Quoted","Approved","Declined"];
const QS_COLOR = {"Draft":"#6b7280","Pending Estimate":"#2563eb","In Progress":"#d97706","Quoted":"#7c3aed","Approved":"#059669","Declined":"#dc2626"};
const QS_BG    = {"Draft":"#f3f4f6","Pending Estimate":"#dbeafe","In Progress":"#fef3c7","Quoted":"#ede9fe","Approved":"#d1fae5","Declined":"#fee2e2"};
const ROLES    = ["Salesperson","Estimator","Admin"];

const ENV_FLAT     = ["#9 (3.875 x 8.875)","#10 (4.125 x 9.5)","#5.75 x 9\"","#5.75 x 9.5\"","#6 x 9\"","#6 x 9.5\"","#6.5 x 9.5\"","#A6 (4.75 x 6.5)","#A7 (5.25 x 7.25)","#A2 (4.375 x 5.75)","#4.25 x 6.25","#5 x 6.5","#3.875 x 7.5","#9 x 12","#10 x 13"];
const NON_ENV_FLAT = ["2 x 3.5","3 x 4","3.5 x 8.5","4 x 4","4 x 6","4.25 x 5.5","4.25 x 6.25","4.75 x 6.5","5 x 5","5 x 6.5","5 x 7","5 x 8.5","5.5 x 8.5","5.5 x 8.75","5.5 x 11","5.875 x 9","5.875 x 9.5","6 x 6","6 x 9","6 x 9.5","6 x 12","6.25 x 9.5","6.5 x 9.5","7 x 8.5","7 x 10","8 x 10","8 x 14","8.5 x 11","8.5 x 11.25","8.5 x 13.5","8.5 x 14","8.5 x 14.25","8.5 x 17","9 x 12","11 x 17","12 x 18","14 x 20","18 x 24"];
const ENV_FIN      = ["Closed Face","Window","2 x 3.5","3.5 x 6.25","3.67 x 8.5","3.75 x 7.75","3.75 x 8.5","4.125 x 9.5","4.25 x 6.25","4.75 x 6.5","5 x 6.5","5.875 x 9.5","6 x 9.5"];
const NON_ENV_FIN  = ["2 x 3.5","3 x 4","3.5 x 8.5","4.25 x 6.25","5 x 5","5 x 7","5 x 7.5","5.5 x 8.5","5.5 x 11","6 x 6","6 x 9","6 x 9.5","6 x 12","7 x 10","8 x 10","8 x 14","8.25 x 10.25","8.5 x 11","8.5 x 14","9 x 12","11 x 17","11 x 17.25"];
const STOCKS       = ["8pt C1S","8pt C2S","10pt C1S","10pt C2S","12pt C2S","14pt C2S","24lb White Wove","60lb House Text","60lb House Matte Text","60lb House Silk Text","60lb Lynx Opaque Text","60lb Rolland Opaque Text","60lb Offset","60lb Cream Text","70lb House Offset Text","70lb House Matte Text","70lb House Silk Text","70lb House Gloss Text","70lb Soperset Text","70lb Husky Text","70lb Lynx Opaque Text","70lb Rolland Opaque Text","80lb House Offset Text","80lb House Matte Text","80lb House Silk Text","80lb House Gloss Text","80lb Soperset Text","80lb Husky Text","80lb Lynx Opaque Text","80lb Rolland Opaque Text","100lb House Offset Text","100lb House Matte Text","100lb House Silk Text","100lb House Gloss Text","100lb Lynx Opaque Text","115lb House Matte Text","115lb House Silk Text","115lb House Gloss Text","80lb House Offset Cover","80lb House Matte Cover","80lb House Silk Cover","80lb House Gloss Cover","100lb House Offset Cover","100lb House Matte Cover","100lb House Silk Cover","100lb House Gloss Cover"];
const INKS         = ["1 Over 0","1 Over 1","2 Over 0","2 Over 1","2 Over 2","2 Over 3","3 Over 0","3 Over 1","3 Over 2","3 Over 3","4 Over 0","4 Over 1","4 Over 4","5 Over 0","5 Over 1","5 Over 2","5 Over 5","6 Over 0","6 Over 1","6 Over 6","VPOD"];
const COATINGS     = ["No","Gloss AQ","Matte AQ","Silk AQ","Spot AQ"];
const ENV_FINS     = ["Convert","Jet Print","Flexo","Blank"];
const NON_ENV_FINS = ["Trim","Fold - Right Angle","Fold - Roll Fold","Fold - Z Fold","Fold - Gate Fold","Press Perf","Die score","Die perf","Diecut round corners","Diecut","Kiss cut","Pad","Band in 25's","Shrinkwrap in 25's","Laminate - Gloss","Laminate - Matte/Silk","Laminate - Soft Touch Matte/Silk","VPOD"];

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
let _qseq = 3, _iseq = 100, _dlseq = 0;
const newQId   = () => `Q-${new Date().getFullYear()}-${String(_qseq++).padStart(3,"0")}`;
const newIId   = () => `i${++_iseq}`;
const newDlId  = () => `dl-${++_dlseq}`;
const fmtQty   = (raw) => { const n=parseInt(String(raw).replace(/[^0-9]/g,""),10); return isNaN(n)?"":n.toLocaleString("en-CA"); };
const rawQty   = (s)   => parseInt(String(s).replace(/[^0-9]/g,""),10)||0;

const blankItem  = () => ({ id:newIId(), name:"", productType:"Non-Envelope", flatSize:"", finishSize:"", stock:"", ink:"", bleed:"Yes", coating:"No", finish1:"", finish2:"", finish3:"", qtys:Array(8).fill(""), combineWith:"None" });
const blankQuote = () => ({ id:newQId(), date:new Date().toISOString().slice(0,10), dueDate:"", client:"", sales:"", desc:"", notes:"", status:"Draft", items:[blankItem()] });

const dupeQuote  = (q) => ({ ...q, id:newQId(), date:new Date().toISOString().slice(0,10), dueDate:"", status:"Draft", items: q.items.map(it=>({ ...it, id:newIId(), qtys:Array(8).fill("") })) });

// ─────────────────────────────────────────────
// DEMO DATA
// ─────────────────────────────────────────────
const DEMO = [
  { id:"Q-2024-001", date:"2024-01-08", dueDate:"2024-01-25", client:"Blue North Strategies", sales:"J. Smith", desc:"DBFB 082 – DM Package", notes:"Client wants 3 qty options. Budget ~$12K.", status:"In Progress",
    items:[
      { id:"i1", name:"DBFB 082 OE 1",    productType:"Envelope",     flatSize:"#10 (4.125 x 9.5)", finishSize:"Window",     stock:"60lb Offset",     ink:"4 Over 0", bleed:"Yes", coating:"No", finish1:"Convert",           finish2:"", finish3:"", qtys:["46500","5000","","","","","",""], combineWith:"None" },
      { id:"i2", name:"DBFB 082 LH RD H", productType:"Non-Envelope", flatSize:"8.5 x 14",          finishSize:"8.5 x 14",   stock:"60lb House Text", ink:"4 Over 1", bleed:"Yes", coating:"No", finish1:"Trim",              finish2:"", finish3:"", qtys:["52000","14000","5000","","","","",""], combineWith:"None" },
      { id:"i3", name:"DBFB 082 Card C",  productType:"Non-Envelope", flatSize:"6.25 x 7",          finishSize:"6 x 6",      stock:"60lb House Text", ink:"4 Over 1", bleed:"Yes", coating:"No", finish1:"Fold - Right Angle", finish2:"", finish3:"", qtys:["4500","","","","","","",""], combineWith:"i2" },
      { id:"i4", name:"DBFB 082 RE H",    productType:"Envelope",     flatSize:"#9 (3.875 x 8.875)",finishSize:"Closed Face", stock:"24lb White Wove", ink:"1 Over 0", bleed:"No",  coating:"No", finish1:"Jet Print",         finish2:"", finish3:"", qtys:["50500","","","","","","",""], combineWith:"None" },
    ]
  },
  { id:"Q-2024-002", date:"2024-01-12", dueDate:"2024-02-05", client:"Maple Leaf Foods", sales:"A. Brown", desc:"Newsletter – Spring Edition", notes:"", status:"Quoted",
    items:[
      { id:"i5", name:"Newsletter 4pp", productType:"Non-Envelope", flatSize:"8.5 x 11", finishSize:"8.5 x 11", stock:"80lb House Gloss Text", ink:"4 Over 4", bleed:"Yes", coating:"Gloss AQ", finish1:"Fold - Right Angle", finish2:"", finish3:"", qtys:["5000","10000","","","","","",""], combineWith:"None" },
    ]
  },
];

// ─────────────────────────────────────────────
// EXCEL EXPORT
// ─────────────────────────────────────────────
function doExportQuote(q) {
  try {
    const wb = XLSX.utils.book_new();
    const hdr = [["Commerce Press – Quote"],[""],["Quote #",q.id],["Date",q.date],["Due Date",q.dueDate],["Client",q.client],["Salesperson",q.sales],["Description",q.desc],["Status",q.status],["Notes",q.notes]];
    const ws1 = XLSX.utils.aoa_to_sheet(hdr);
    ws1["!cols"] = [{wch:16},{wch:40}];
    XLSX.utils.book_append_sheet(wb, ws1, "Quote Header");
    const cols = ["#","Item Name","Product Type","Flat Size","Finish Size","Stock","Ink (F/B)","Bleed","Coating","Finish 1","Finish 2","Finish 3","Qty 1","Qty 2","Qty 3","Qty 4","Qty 5","Qty 6","Qty 7","Qty 8","Combine With"];
    const rows = q.items.map((it,i) => [i+1,it.name,it.productType,it.flatSize,it.finishSize,it.stock,it.ink,it.bleed,it.coating,it.finish1,it.finish2,it.finish3,...it.qtys.map(v=>rawQty(v)||""),it.combineWith!=="None"?(q.items.find(x=>x.id===it.combineWith)?.name||""):"",]);
    const ws2 = XLSX.utils.aoa_to_sheet([cols,...rows]);
    ws2["!cols"] = cols.map((_,i)=>({wch:i===1?28:i<12?14:9}));
    XLSX.utils.book_append_sheet(wb, ws2, "Items");
    XLSX.writeFile(wb, `${q.id} – ${q.client}.xlsx`);
  } catch(e) {
    alert("Excel export works in the full Replit build.\nRun: npm install xlsx\nThen use import * as XLSX from 'xlsx'");
  }
}
function doExportAll(quotes) {
  try {
    const wb = XLSX.utils.book_new();
    const cols = ["Quote #","Date","Due Date","Client","Salesperson","Description","Status","# Items"];
    const rows = quotes.map(q=>[q.id,q.date,q.dueDate,q.client,q.sales,q.desc,q.status,q.items.length]);
    const ws = XLSX.utils.aoa_to_sheet([cols,...rows]);
    ws["!cols"] = [{wch:14},{wch:12},{wch:12},{wch:28},{wch:14},{wch:36},{wch:18},{wch:9}];
    XLSX.utils.book_append_sheet(wb, ws, "All Quotes");
    XLSX.writeFile(wb, `Commerce_Press_Quotes_${new Date().toISOString().slice(0,10)}.xlsx`);
  } catch(e) {
    alert("Excel export works in the full Replit build.\nRun: npm install xlsx");
  }
}

// ─────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────
const S = {
  page:     { background:"#f4f5f7", minHeight:"100vh", fontFamily:"system-ui,sans-serif", fontSize:13, color:"#1a1a2e" },
  nav:      { background:"#1e3a5f", padding:"0 20px", height:44, display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0, zIndex:100 },
  card:     { background:"#fff", border:"1px solid #dde1e7", borderRadius:6, marginBottom:12, overflow:"hidden" },
  secLabel: { fontSize:10, textTransform:"uppercase", letterSpacing:".09em", color:"#6b7280", fontWeight:600, padding:"10px 16px", borderBottom:"1px solid #e5e7eb", background:"#f8f9fb", display:"block" },
  th:       { background:"#f8f9fb", border:"1px solid #dde1e7", padding:0, fontSize:12, fontWeight:600, color:"#1e3a5f", textAlign:"center", whiteSpace:"nowrap" },
  thRow:    { textAlign:"left", background:"#f0f4f8", color:"#4b5563", fontSize:10, textTransform:"uppercase", letterSpacing:".07em", fontWeight:600, padding:"7px 10px", whiteSpace:"nowrap", width:110, border:"1px solid #dde1e7" },
  td:       { border:"1px solid #e5e7eb", padding:"2px 4px", verticalAlign:"middle" },
  tdRow:    { background:"#f8f9fb", fontSize:11, color:"#4b5563", fontWeight:500, padding:"5px 10px", whiteSpace:"nowrap", border:"1px solid #e5e7eb" },
  tdQty:    { background:"#f9fafb", padding:0, border:"1px solid #e5e7eb", verticalAlign:"middle" },
  tdQtyHdr: { background:"#eef2ff", fontSize:11, color:"#3730a3", fontWeight:600, padding:"5px 10px", whiteSpace:"nowrap", border:"1px solid #e5e7eb" },
  inp:      { border:"none", outline:"none", boxShadow:"none", WebkitAppearance:"none", appearance:"none", background:"transparent", padding:"3px 4px", fontSize:11, width:"100%", color:"#1a1a2e", fontFamily:"inherit", borderRadius:0 },
  hInp:     { border:"none", outline:"none", boxShadow:"none", WebkitAppearance:"none", appearance:"none", background:"transparent", padding:0, width:"100%", fontSize:12, color:"#1a1a2e", fontFamily:"inherit" },
};

const selBase = { border:"none", outline:"none", boxShadow:"none", WebkitAppearance:"none", appearance:"none", background:"transparent", padding:"3px 18px 3px 4px", fontSize:11, width:"100%", color:"#1a1a2e", fontFamily:"inherit", borderRadius:0, cursor:"pointer", backgroundImage:"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%239ca3af'/%3E%3C/svg%3E\")", backgroundRepeat:"no-repeat", backgroundPosition:"right 4px center" };

// ─────────────────────────────────────────────
// PRIMITIVES
// ─────────────────────────────────────────────
function Btn({ children, onClick, bg, col, small, disabled, danger }) {
  const bg2 = danger ? "#fee2e2" : (bg||"#fff");
  const col2 = danger ? "#dc2626" : (col||"#6b7280");
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ display:"inline-flex", alignItems:"center", gap:4, padding:small?"3px 8px":"6px 14px", borderRadius:4, fontSize:small?11:12, fontWeight:500, cursor:disabled?"not-allowed":"pointer", opacity:disabled?0.5:1, border:bg||danger?"none":"1px solid #dde1e7", background:bg2, color:col2 }}>
      {children}
    </button>
  );
}

function Badge({ s }) {
  return <span style={{ display:"inline-block", padding:"2px 8px", borderRadius:3, fontSize:10, fontWeight:600, background:QS_BG[s]||"#f3f4f6", color:QS_COLOR[s]||"#6b7280", border:`1px solid ${QS_COLOR[s]}44` }}>{s}</span>;
}

// Combobox: free text + dropdown suggestions via datalist
function Combo({ value, onChange, options, placeholder="—", style={} }) {
  const id = useRef(newDlId());
  return (
    <>
      <input list={id.current} value={value||""} onChange={e=>onChange(e.target.value)} placeholder={placeholder}
        style={{ ...S.inp, ...style }} />
      <datalist id={id.current}>
        {options.map(o=><option key={o} value={o}/>)}
      </datalist>
    </>
  );
}

// Confirm modal
function Confirm({ msg, onOk, onCancel }) {
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.25)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:2000 }}>
      <div style={{ background:"#fff", borderRadius:8, padding:"24px 28px", maxWidth:380, width:"90%", border:"1px solid #dde1e7", boxShadow:"0 4px 24px rgba(0,0,0,0.08)" }}>
        <div style={{ fontSize:14, color:"#1a1a2e", marginBottom:20, lineHeight:1.6 }}>{msg}</div>
        <div style={{ display:"flex", gap:8, justifyContent:"flex-end" }}>
          <Btn onClick={onCancel}>Cancel</Btn>
          <Btn onClick={onOk} bg="#1e3a5f" col="#fff">Confirm</Btn>
        </div>
      </div>
    </div>
  );
}

// Breadcrumb nav
function Breadcrumb({ onBack, label }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:14 }}>
      <button onClick={onBack} style={{ background:"none", border:"none", padding:0, cursor:"pointer", color:"#2563eb", fontSize:13, fontWeight:500, display:"flex", alignItems:"center", gap:4 }}>
        ← Quotes
      </button>
      <span style={{ color:"#d1d5db" }}>/</span>
      <span style={{ fontFamily:"monospace", color:"#1e3a5f", fontWeight:700, fontSize:13 }}>{label}</span>
    </div>
  );
}

// ─────────────────────────────────────────────
// QTY CELL — contenteditable with Tab navigation
// ─────────────────────────────────────────────
function QtyCell({ value, onChange }) {
  const ref     = useRef(null);
  const focused = useRef(false);

  useEffect(() => {
    if (ref.current && !focused.current) {
      ref.current.textContent = value ? fmtQty(value) : "";
    }
  }, [value]);

  const format = () => {
    const raw       = ref.current.textContent.replace(/[^0-9]/g,"");
    const formatted = raw ? Number(raw).toLocaleString("en-CA") : "";
    ref.current.textContent = formatted;
    onChange(raw);
  };

  const handleBlur = () => { focused.current = false; format(); };
  const handleFocus = () => { focused.current = true; };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") { e.preventDefault(); ref.current.blur(); return; }
    if (e.key === "Tab") {
      e.preventDefault();
      format();
      // find all qty cells and move to next/prev
      const cells = Array.from(document.querySelectorAll("[data-qty-cell]"));
      const idx   = cells.indexOf(ref.current);
      const next  = e.shiftKey ? cells[idx-1] : cells[idx+1];
      if (next) { setTimeout(()=>next.focus(), 0); }
      return;
    }
    const ok = ["Backspace","Delete","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"];
    if (!ok.includes(e.key) && !/^\d$/.test(e.key)) e.preventDefault();
  };

  return (
    <div ref={ref} contentEditable suppressContentEditableWarning
      data-qty-cell="true"
      onFocus={handleFocus} onBlur={handleBlur} onKeyDown={handleKeyDown}
      style={{ display:"block", width:"100%", minHeight:26, padding:"4px 8px", fontFamily:"monospace", fontSize:11, textAlign:"right", color:"#1a1a2e", cursor:"text", outline:"none" }}
      data-ph="—"
    />
  );
}

// ─────────────────────────────────────────────
// ITEM GRID
// ─────────────────────────────────────────────
function ItemGrid({ items, onChange, onAddItem, onDeleteItem }) {
  const [showExtraQtys, setShowExtraQtys] = useState(false);
  const [expandedFinishes, setExpandedFinishes]   = useState({});
  const [confirmDelete, setConfirmDelete]          = useState(null); // idx to delete

  const setItem = (idx,f,v)  => onChange(items.map((it,i)=>i===idx?{...it,[f]:v}:it));
  const setQty  = (idx,qi,v) => onChange(items.map((it,i)=>{ if(i!==idx) return it; const q=[...it.qtys];q[qi]=v;return{...it,qtys:q}; }));
  const toggleFinish = (id)  => setExpandedFinishes(p=>({...p,[id]:!p[id]}));

  const bundleLeaders = new Set(items.filter(x=>x.combineWith!=="None").map(x=>x.combineWith));
  const colWidth = Math.max(120, Math.floor(520/Math.max(items.length,1)));

  const sel = (extra={}) => ({...selBase,...extra});

  const bleedCoatCell = (it,idx) => (
    <div style={{ display:"grid", gridTemplateColumns:"1fr 1px 1fr" }}>
      <div>
        <div style={{ fontSize:9, color:"#9ca3af", textTransform:"uppercase", letterSpacing:".06em", padding:"2px 4px 0" }}>Bleed</div>
        <select style={sel()} value={it.bleed} onChange={e=>setItem(idx,"bleed",e.target.value)}>
          <option>Yes</option><option>No</option>
        </select>
      </div>
      <div style={{ background:"#e5e7eb", margin:"3px 0" }}/>
      <div>
        <div style={{ fontSize:9, color:"#9ca3af", textTransform:"uppercase", letterSpacing:".06em", padding:"2px 4px 0" }}>Coating</div>
        <Combo value={it.coating} onChange={v=>setItem(idx,"coating",v)} options={COATINGS} style={{ fontSize:11, padding:"3px 4px" }}/>
      </div>
    </div>
  );

  return (
    <div style={{ padding:"10px 16px 4px", overflowX:"auto" }}>
      {confirmDelete!==null && (
        <Confirm
          msg={`Remove item "${items[confirmDelete]?.name||`Item ${confirmDelete+1}`}" from this quote?`}
          onOk={()=>{ onDeleteItem(confirmDelete); setConfirmDelete(null); }}
          onCancel={()=>setConfirmDelete(null)}
        />
      )}

      <table style={{ borderCollapse:"collapse", width:"100%", minWidth:560 }}>
        <thead>
          <tr>
            <th style={S.thRow}>Spec</th>
            {items.map((it,idx)=>{
              const isBundle  = it.combineWith!=="None";
              const isLeader  = bundleLeaders.has(it.id);
              const parentName = isBundle?(items.find(x=>x.id===it.combineWith)?.name||"item"):"";
              return (
                <th key={it.id} style={{ ...S.th, width:colWidth, position:"relative" }}>
                  <div style={{ padding:"5px 28px 5px 10px", display:"flex", flexDirection:"column", gap:2, alignItems:"center" }}>
                    <span style={{ fontFamily:"monospace", fontSize:15, fontWeight:700, color:"#1e3a5f", lineHeight:1 }}>{String.fromCharCode(64+idx+1)}</span>
                    <span style={{ fontSize:11, fontWeight:400, color:"#6b7280", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", maxWidth:colWidth-36 }}>
                      {it.name||<span style={{ color:"#c4c9d4" }}>unnamed</span>}
                    </span>
                    {(isBundle||isLeader) && (
                      <span style={{ fontSize:9, fontWeight:700, background:"#fef3c7", color:"#92400e", border:"1px solid #fcd34d", padding:"1px 5px", borderRadius:2 }}>
                        {isBundle?`ganged with ${parentName.split(" ").slice(-1)[0]}`:"bundle leader"}
                      </span>
                    )}
                  </div>
                  {items.length>1 && (
                    <button
                      onClick={()=>setConfirmDelete(idx)}
                      title="Remove this item"
                      style={{ position:"absolute", top:4, right:5, background:"none", border:"none", cursor:"pointer", color:"#d1d5db", fontSize:14, lineHeight:1, padding:2 }}
                      onMouseEnter={e=>e.target.style.color="#dc2626"}
                      onMouseLeave={e=>e.target.style.color="#d1d5db"}
                    >✕</button>
                  )}
                </th>
              );
            })}
            {items.length<8 && (
              <th style={{ border:"1px dashed #d1d5db", background:"#fafafa", textAlign:"center", padding:4, width:46 }}>
                <button onClick={onAddItem} style={{ border:"1px dashed #d1d5db", background:"#fff", padding:"2px 10px", color:"#9ca3af", fontSize:17, cursor:"pointer", borderRadius:3, lineHeight:1 }}>+</button>
              </th>
            )}
          </tr>
        </thead>
        <tbody>

          {/* Item name */}
          <tr>
            <td style={S.tdRow}>Item name</td>
            {items.map((it,idx)=>(
              <td key={it.id} style={S.td}>
                <input style={S.inp} value={it.name} onChange={e=>setItem(idx,"name",e.target.value)} placeholder="e.g. OE, Letter…" tabIndex={0}/>
              </td>
            ))}
            {items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Product type */}
          <tr>
            <td style={S.tdRow}>Product type</td>
            {items.map((it,idx)=>(
              <td key={it.id} style={S.td}>
                <select style={sel()} value={it.productType} onChange={e=>setItem(idx,"productType",e.target.value)}>
                  <option>Non-Envelope</option><option>Envelope</option>
                </select>
              </td>
            ))}
            {items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Flat size */}
          <tr>
            <td style={S.tdRow}>Flat size</td>
            {items.map((it,idx)=>(
              <td key={it.id} style={S.td}>
                <Combo value={it.flatSize} onChange={v=>setItem(idx,"flatSize",v)} options={it.productType==="Envelope"?ENV_FLAT:NON_ENV_FLAT}/>
              </td>
            ))}
            {items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Finish size */}
          <tr>
            <td style={S.tdRow}>Finish size</td>
            {items.map((it,idx)=>(
              <td key={it.id} style={S.td}>
                <Combo value={it.finishSize} onChange={v=>setItem(idx,"finishSize",v)} options={it.productType==="Envelope"?ENV_FIN:NON_ENV_FIN}/>
              </td>
            ))}
            {items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Stock */}
          <tr>
            <td style={S.tdRow}>Stock</td>
            {items.map((it,idx)=>(
              <td key={it.id} style={S.td}>
                <Combo value={it.stock} onChange={v=>setItem(idx,"stock",v)} options={STOCKS}/>
              </td>
            ))}
            {items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Ink */}
          <tr>
            <td style={S.tdRow}>Ink (F/B)</td>
            {items.map((it,idx)=>(
              <td key={it.id} style={S.td}>
                <Combo value={it.ink} onChange={v=>setItem(idx,"ink",v)} options={INKS}/>
              </td>
            ))}
            {items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Bleed / Coating */}
          <tr>
            <td style={S.tdRow}>Bleed / Coating</td>
            {items.map((it,idx)=>(<td key={it.id} style={S.td}>{bleedCoatCell(it,idx)}</td>))}
            {items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Finish */}
          <tr>
            <td style={S.tdRow}>Finish</td>
            {items.map((it,idx)=>{
              const opts     = it.productType==="Envelope"?ENV_FINS:NON_ENV_FINS;
              const expanded = expandedFinishes[it.id];
              return (
                <td key={it.id} style={S.td}>
                  <Combo value={it.finish1} onChange={v=>setItem(idx,"finish1",v)} options={opts}/>
                  {expanded && <>
                    <Combo value={it.finish2} onChange={v=>setItem(idx,"finish2",v)} options={opts} style={{ marginTop:2 }}/>
                    <Combo value={it.finish3} onChange={v=>setItem(idx,"finish3",v)} options={opts} style={{ marginTop:2 }}/>
                  </>}
                  <span onClick={()=>toggleFinish(it.id)} style={{ fontSize:10, color:"#2563eb", cursor:"pointer", display:"block", marginTop:2, padding:"0 2px", opacity:.7 }}>
                    {expanded?"− fewer":"+ add finish"}
                  </span>
                </td>
              );
            })}
            {items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Combine with — note in header */}
          <tr>
            <td style={{ ...S.tdRow, lineHeight:1.3 }}>
              <div>Combine with</div>
              <div style={{ fontSize:9, color:"#9ca3af", fontWeight:400, textTransform:"none", letterSpacing:0 }}>gang on same form</div>
            </td>
            {items.map((it,idx)=>{
              const isBundle = it.combineWith!=="None";
              return (
                <td key={it.id} style={{ ...S.td, ...(isBundle?{background:"#fffbeb"}:{}) }}>
                  <select style={sel(isBundle?{color:"#92400e",background:"#fffbeb"}:{})} value={it.combineWith} onChange={e=>setItem(idx,"combineWith",e.target.value)}>
                    <option value="None">None</option>
                    {items.filter(x=>x.id!==it.id).map(x=>(
                      <option key={x.id} value={x.id}>{String.fromCharCode(64+items.indexOf(x)+1)} — {x.name||"unnamed"}</option>
                    ))}
                  </select>
                </td>
              );
            })}
            {items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Qty 1–3 always visible */}
          {[0,1,2].map(qi=>(
            <tr key={qi}>
              <td style={S.tdQtyHdr}>Qty {qi+1}</td>
              {items.map((it,idx)=>(<td key={it.id} style={S.tdQty}><QtyCell value={it.qtys[qi]} onChange={v=>setQty(idx,qi,v)}/></td>))}
              {items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
            </tr>
          ))}

          {/* Qty 4–8 expandable */}
          {showExtraQtys && [3,4,5,6,7].map(qi=>(
            <tr key={qi}>
              <td style={S.tdQtyHdr}>Qty {qi+1}</td>
              {items.map((it,idx)=>(<td key={it.id} style={S.tdQty}><QtyCell value={it.qtys[qi]} onChange={v=>setQty(idx,qi,v)}/></td>))}
              {items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
            </tr>
          ))}
        </tbody>
      </table>

      <button onClick={()=>setShowExtraQtys(p=>!p)} style={{ background:"none", border:"none", fontSize:11, color:"#9ca3af", cursor:"pointer", padding:"6px 0 10px", display:"block" }}>
        {showExtraQtys?"− hide Qty 4–8":"+ show Qty 4–8"}
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────
// QUOTE FORM
// ─────────────────────────────────────────────
function QuoteForm({ d, setD, onSubmit, onCancel, onExport, isEdit }) {
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const set = (f,v) => setD(p=>({...p,[f]:v}));
  const addItem    = () => { if(d.items.length<8) setD(p=>({...p,items:[...p.items,blankItem()]})); };
  const deleteItem = (idx) => setD(p=>({...p,items:p.items.filter((_,i)=>i!==idx).map(it=>it.combineWith===p.items[idx].id?{...it,combineWith:"None"}:it)}));

  const cellBorder = "1px solid #e5e7eb";
  const hCell = (label, content, width) => (
    <td style={{ borderRight:cellBorder, borderBottom:cellBorder, padding:0, verticalAlign:"top", ...(width?{width}:{}) }}>
      <div style={{ padding:"8px 12px" }}>
        <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#9ca3af", fontWeight:500, marginBottom:4 }}>{label}</div>
        {content}
      </div>
    </td>
  );

  return (
    <div style={{ padding:"16px 20px", maxWidth:1100 }}>
      {confirmSubmit && (
        <Confirm
          msg="Submit this quote for estimating? The status will change to 'Pending Estimate' and the estimator will be notified."
          onOk={()=>{ setConfirmSubmit(false); onSubmit(); }}
          onCancel={()=>setConfirmSubmit(false)}
        />
      )}

      <Breadcrumb onBack={onCancel} label={d.id} />

      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:14 }}>
        <div>
          <div style={{ fontSize:10, color:"#6b7280", textTransform:"uppercase", letterSpacing:".09em", marginBottom:2 }}>{isEdit?"Edit quote":"New quote — salesperson"}</div>
          <div style={{ fontSize:20, fontWeight:700, fontFamily:"monospace", color:"#1e3a5f" }}>{d.id}</div>
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <Btn onClick={onCancel}>Cancel</Btn>
          <Btn onClick={onExport} bg="#eff6ff" col="#1d4ed8">↓ Excel</Btn>
          <Btn onClick={isEdit?onSubmit:()=>setConfirmSubmit(true)} bg="#1e3a5f" col="#fff">
            {isEdit?"✓ Save changes":"✓ Submit for estimating"}
          </Btn>
        </div>
      </div>

      {/* Job details — grid table, no section label, no quote # */}
      <div style={S.card}>
        <table style={{ width:"100%", borderCollapse:"collapse" }}>
          <tbody>
            <tr>
              {hCell("Client",        <input style={S.hInp} value={d.client} onChange={e=>set("client",e.target.value)} placeholder="Client name"/>, "22%")}
              {hCell("Job description",<input style={S.hInp} value={d.desc}   onChange={e=>set("desc",e.target.value)}   placeholder="e.g. Spring DM Package…"/>)}
              {hCell("Salesperson",   <input style={S.hInp} value={d.sales}  onChange={e=>set("sales",e.target.value)}  placeholder="Your name"/>, "16%")}
              <td style={{ borderBottom:cellBorder, padding:0, verticalAlign:"top", width:148 }}>
                <div style={{ padding:"8px 12px" }}>
                  <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#9ca3af", fontWeight:500, marginBottom:4 }}>Due date</div>
                  <input style={S.hInp} type="date" value={d.dueDate} min={d.date} onChange={e=>set("dueDate",e.target.value)}/>
                </div>
              </td>
            </tr>
            <tr>
              <td colSpan={4} style={{ padding:0 }}>
                <div style={{ padding:"8px 12px" }}>
                  <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#9ca3af", fontWeight:500, marginBottom:4 }}>Notes</div>
                  <textarea
                    value={d.notes} onChange={e=>set("notes",e.target.value)}
                    placeholder="Budget ceiling, special requests, client context… (optional)"
                    rows={2}
                    style={{ ...S.hInp, resize:"vertical", lineHeight:1.5, fontSize:12 }}
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Items */}
      <div style={S.card}>
        <span style={S.secLabel}>Items — {d.items.length} of 8</span>
        <ItemGrid items={d.items} onChange={items=>setD(p=>({...p,items}))} onAddItem={addItem} onDeleteItem={deleteItem}/>
      </div>

      <div style={{ display:"flex", justifyContent:"space-between", paddingTop:12, borderTop:"1px solid #e5e7eb" }}>
        <Btn onClick={onCancel}>Cancel</Btn>
        <div style={{ display:"flex", gap:8 }}>
          <Btn onClick={onExport} bg="#eff6ff" col="#1d4ed8">↓ Excel</Btn>
          <Btn onClick={isEdit?onSubmit:()=>setConfirmSubmit(true)} bg="#1e3a5f" col="#fff">
            {isEdit?"✓ Save changes":"✓ Submit for estimating"}
          </Btn>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// QUOTE DETAIL
// ─────────────────────────────────────────────
function QuoteDetail({ q, onBack, onEdit, onAdv, role, onExport }) {
  const bundleLeaders = new Set(q.items.filter(x=>x.combineWith!=="None").map(x=>x.combineWith));
  const statusIdx     = QS_FLOW.indexOf(q.status);
  const canFwd        = !["Approved","Declined"].includes(q.status) && statusIdx < QS_FLOW.length-1;
  const canBck        = statusIdx > 0;
  const locked        = !["Draft","Declined"].includes(q.status) && role==="Salesperson";

  return (
    <div style={{ padding:"16px 20px", maxWidth:1100 }}>
      <Breadcrumb onBack={onBack} label={q.id}/>

      <div style={{ display:"flex", alignItems:"flex-start", justifyContent:"space-between", marginBottom:14 }}>
        <div>
          <div style={{ fontSize:10, color:"#6b7280", textTransform:"uppercase", letterSpacing:".09em", marginBottom:2 }}>Quote</div>
          <div style={{ fontSize:20, fontWeight:700, fontFamily:"monospace", color:"#1e3a5f" }}>{q.id}</div>
          <div style={{ fontSize:12, color:"#6b7280", marginTop:2 }}>{q.client} — {q.desc}</div>
        </div>
        <div style={{ display:"flex", gap:7, alignItems:"center" }}>
          <Btn onClick={onExport} bg="#eff6ff" col="#1d4ed8">↓ Excel</Btn>
          {(role==="Salesperson"||role==="Admin") && !locked && <Btn onClick={onEdit}>Edit</Btn>}
          {locked && <span style={{ fontSize:11, color:"#9ca3af", fontStyle:"italic" }}>With estimator</span>}
          <div style={{ display:"flex", gap:4, alignItems:"center" }}>
            <Btn onClick={()=>onAdv(-1)} disabled={!canBck} small>◀ Back</Btn>
            <Badge s={q.status}/>
            <Btn onClick={()=>onAdv(1)} disabled={!canFwd} bg="#d1fae5" col="#065f46" small>Fwd ▶</Btn>
          </div>
        </div>
      </div>

      {/* Header */}
      <div style={{ ...S.card, padding:0, marginBottom:10 }}>
        <table style={{ width:"100%", borderCollapse:"collapse" }}>
          <tbody><tr>
            {[["Client",q.client],["Salesperson",q.sales],["Job",q.desc],["Due",q.dueDate||"—"]].map(([l,v])=>(
              <td key={l} style={{ padding:"10px 14px", borderRight:"1px solid #e5e7eb", verticalAlign:"top" }}>
                <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".07em", color:"#9ca3af", fontWeight:500, marginBottom:2 }}>{l}</div>
                <div style={{ fontWeight:500, color:"#1a1a2e", fontSize:13 }}>{v}</div>
              </td>
            ))}
            <td style={{ padding:"10px 14px", textAlign:"right", verticalAlign:"middle" }}>
              <div style={{ fontSize:10, color:"#9ca3af", marginBottom:3 }}>Created {q.date}</div>
            </td>
          </tr></tbody>
        </table>
      </div>

      {q.notes && <div style={{ background:"#fff", border:"1px solid #dde1e7", borderRadius:6, padding:"8px 14px", marginBottom:10, fontSize:12, color:"#6b7280", lineHeight:1.5 }}><strong style={{ color:"#9ca3af" }}>Notes: </strong>{q.notes}</div>}

      {/* Items */}
      <div style={S.card}>
        <span style={S.secLabel}>Items — {q.items.length}</span>
        <div style={{ padding:"10px 16px 14px" }}>
          {q.items.map((it,idx)=>{
            const isBundle   = it.combineWith!=="None";
            const isLeader   = bundleLeaders.has(it.id);
            const parentName = isBundle?(q.items.find(x=>x.id===it.combineWith)?.name||""):"";
            const bl         = isBundle||isLeader?"3px solid #fcd34d":"3px solid transparent";
            return (
              <div key={it.id} style={{ background:"#f8f9fb", border:"1px solid #e5e7eb", borderLeft:bl, borderRadius:4, padding:"10px 14px", marginBottom:8 }}>
                <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:8 }}>
                  <span style={{ fontFamily:"monospace", color:"#1e3a5f", fontWeight:700, fontSize:15 }}>{String.fromCharCode(64+idx+1)}</span>
                  <span style={{ fontWeight:600, fontSize:13, color:"#1a1a2e", flex:1 }}>{it.name||`Item ${idx+1}`}</span>
                  <span style={{ fontSize:11, color:"#6b7280", border:"1px solid #e5e7eb", padding:"1px 7px", borderRadius:3, background:"#fff" }}>{it.productType}</span>
                  {(isBundle||isLeader)&&<span style={{ fontSize:10, fontWeight:700, color:"#92400e", background:"#fef3c7", border:"1px solid #fcd34d", padding:"1px 6px", borderRadius:2 }}>BUNDLE</span>}
                </div>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(6,1fr)", gap:"4px 14px", fontSize:12, marginBottom:8 }}>
                  {[["Flat",it.flatSize],["Finish",it.finishSize],["Stock",it.stock],["Ink",it.ink],["Bleed",it.bleed],["Coating",it.coating],["Finish 1",it.finish1||"—"],["Finish 2",it.finish2||"—"],["Finish 3",it.finish3||"—"]].map(([l,v])=>(
                    <div key={l}><div style={{ color:"#9ca3af", fontSize:10, textTransform:"uppercase", letterSpacing:".07em" }}>{l}</div><div style={{ color:"#374151", fontWeight:500 }}>{v}</div></div>
                  ))}
                </div>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  {it.qtys.filter(Boolean).map((v,qi)=>(
                    <span key={qi} style={{ fontFamily:"monospace", fontSize:12, color:"#1e3a5f", background:"#fff", border:"1px solid #dde1e7", padding:"2px 8px", borderRadius:3 }}>{fmtQty(v)}</span>
                  ))}
                </div>
                {isBundle&&<div style={{ marginTop:6, fontSize:11, color:"#92400e" }}>Ganged with: <strong>{parentName}</strong> — combined pricing</div>}
              </div>
            );
          })}
        </div>
      </div>

      {(role==="Estimator"||role==="Admin") && (
        <div style={{ background:"#eff6ff", border:"1px solid #bfdbfe", borderRadius:6, padding:"12px 16px" }}>
          <div style={{ fontSize:12, color:"#1d4ed8", fontWeight:600, marginBottom:3 }}>Estimator pricing panel</div>
          <div style={{ fontSize:12, color:"#6b7280" }}>Phase 2 — imposition suggestion, 4-scenario cost build-up, and sell price calculation will appear here.</div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// REGISTER
// ─────────────────────────────────────────────
function Register({ quotes, role, onNew, onView, onEdit, onAdv, onDelete, onDupe, onExportAll }) {
  const [filt, setFilt]           = useState("All");
  const [q, setQ]                 = useState("");
  const [confirmDel, setConfirmDel] = useState(null);

  const visible = useMemo(()=>quotes.filter(qt=>{
    if (filt!=="All"&&qt.status!==filt) return false;
    if (q&&![qt.id,qt.client,qt.desc].some(s=>s.toLowerCase().includes(q.toLowerCase()))) return false;
    return true;
  }),[quotes,filt,q]);

  const pending  = quotes.filter(x=>x.status==="Pending Estimate");
  const inProg   = quotes.filter(x=>x.status==="In Progress");
  const approved = quotes.filter(x=>x.status==="Approved");
  const active   = quotes.filter(x=>!["Approved","Declined"].includes(x.status));

  const TH = ({ children, w }) => (
    <th style={{ padding:"8px 10px", textAlign:"left", fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#6b7280", fontWeight:600, borderBottom:"2px solid #dde1e7", background:"#f8f9fb", whiteSpace:"nowrap", ...(w?{width:w}:{}) }}>
      {children}
    </th>
  );
  const TD = ({ children, muted, mono, bold, maxW }) => (
    <td style={{ padding:"8px 10px", borderBottom:"1px solid #f0f2f5", fontSize:12, color:muted?"#9ca3af":bold?"#111":"#374151", fontFamily:mono?"monospace":"inherit", fontWeight:bold?600:400, ...(maxW?{maxWidth:maxW,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}:{}) }}>
      {children}
    </td>
  );

  return (
    <div style={{ padding:"16px 20px" }}>
      {confirmDel!==null && (
        <Confirm
          msg={`Delete quote ${confirmDel.id} for ${confirmDel.client}? This cannot be undone.`}
          onOk={()=>{ onDelete(confirmDel.id); setConfirmDel(null); }}
          onCancel={()=>setConfirmDel(null)}
        />
      )}

      {/* Stats */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gap:10, marginBottom:14 }}>
        {[{l:"Total",v:quotes.length,c:"#1e3a5f"},{l:"Active",v:active.length,c:"#2563eb"},{l:"Pending est.",v:pending.length,c:pending.length?"#dc2626":"#9ca3af"},{l:"In progress",v:inProg.length,c:"#d97706"},{l:"Approved",v:approved.length,c:"#059669"}].map(s=>(
          <div key={s.l} style={{ background:"#fff", border:"1px solid #dde1e7", borderRadius:6, padding:"10px 14px" }}>
            <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".09em", color:"#9ca3af", fontWeight:500, marginBottom:4 }}>{s.l}</div>
            <div style={{ fontSize:22, fontWeight:700, fontFamily:"monospace", color:s.c }}>{s.v}</div>
          </div>
        ))}
      </div>

      {/* Estimator alert */}
      {role==="Estimator"&&pending.length>0&&(
        <div style={{ background:"#dbeafe", border:"1px solid #93c5fd", borderRadius:6, padding:"8px 14px", marginBottom:10, fontSize:12, color:"#1e40af" }}>
          {pending.length} quote{pending.length>1?"s":""} awaiting estimate: {pending.map(x=>x.id).join(", ")}
        </div>
      )}

      {/* Toolbar */}
      <div style={{ display:"flex", gap:8, marginBottom:10, flexWrap:"wrap", alignItems:"center", justifyContent:"space-between" }}>
        <div style={{ display:"flex", gap:6, alignItems:"center", flexWrap:"wrap" }}>
          <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search quotes…" style={{ border:"1px solid #dde1e7", borderRadius:4, padding:"5px 10px", fontSize:12, width:180, background:"#fff", color:"#1a1a2e", outline:"none" }}/>
          <div style={{ display:"flex", gap:3, flexWrap:"wrap" }}>
            {["All",...QS_FLOW].map(s=>(
              <button key={s} onClick={()=>setFilt(s)} style={{ padding:"3px 8px", borderRadius:3, fontSize:11, fontWeight:500, cursor:"pointer", border:`1px solid ${filt===s?QS_COLOR[s]||"#1e3a5f":"#dde1e7"}`, background:filt===s?QS_COLOR[s]||"#1e3a5f":"#fff", color:filt===s?"#fff":"#6b7280" }}>{s}</button>
            ))}
          </div>
        </div>
        <div style={{ display:"flex", gap:7 }}>
          <Btn onClick={onExportAll} bg="#eff6ff" col="#1d4ed8">↓ Export all</Btn>
          {(role==="Salesperson"||role==="Admin")&&<Btn onClick={onNew} bg="#1e3a5f" col="#fff">+ New quote</Btn>}
        </div>
      </div>

      {/* Table */}
      <div style={{ background:"#fff", border:"1px solid #dde1e7", borderRadius:6, overflow:"hidden" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", minWidth:860, tableLayout:"fixed" }}>
          <colgroup>
            <col style={{ width:120 }}/><col style={{ width:90 }}/><col style={{ width:90 }}/><col style={{ width:"18%" }}/><col/><col style={{ width:100 }}/><col style={{ width:110 }}/><col style={{ width:180 }}/>
          </colgroup>
          <thead>
            <tr><TH>Quote #</TH><TH>Date</TH><TH>Due date</TH><TH>Client</TH><TH>Description</TH><TH>Items</TH><TH>Status</TH><TH></TH></tr>
          </thead>
          <tbody>
            {visible.length===0&&<tr><td colSpan={8} style={{ padding:30, textAlign:"center", color:"#9ca3af" }}>No quotes found</td></tr>}
            {visible.map(qt=>(
              <tr key={qt.id} onMouseEnter={e=>e.currentTarget.style.background="#fafafa"} onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                <TD mono bold>{qt.id}</TD>
                <TD muted>{qt.date}</TD>
                <TD muted={!qt.dueDate}>{qt.dueDate||"—"}</TD>
                <TD bold maxW={180}>{qt.client}</TD>
                <TD muted maxW={220}>{qt.desc}</TD>
                <TD>
                  <span>{qt.items.length} item{qt.items.length!==1?"s":""}</span>
                  {qt.items.some(x=>x.combineWith!=="None")&&<span style={{ fontSize:10, fontWeight:600, color:"#92400e", background:"#fef3c7", border:"1px solid #fcd34d", padding:"0px 4px", borderRadius:2, marginLeft:5 }}>bundle</span>}
                </TD>
                <TD><Badge s={qt.status}/></TD>
                <td style={{ padding:"6px 8px", borderBottom:"1px solid #f0f2f5" }}>
                  <div style={{ display:"flex", gap:3, flexWrap:"wrap" }}>
                    <Btn onClick={()=>onView(qt)} bg="#eff6ff" col="#1d4ed8" small>View</Btn>
                    {(role==="Salesperson"||role==="Admin")&&qt.status==="Draft"&&<Btn onClick={()=>onEdit(qt)} small>Edit</Btn>}
                    {(role==="Salesperson"||role==="Admin")&&<Btn onClick={()=>onDupe(qt)} small>Copy</Btn>}
                    {!["Approved","Declined"].includes(qt.status)&&<Btn onClick={()=>onAdv(qt.id,1)} bg="#d1fae5" col="#065f46" small>▶</Btn>}
                    {(role==="Admin")&&<Btn onClick={()=>setConfirmDel(qt)} small danger>✕</Btn>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div style={{ fontSize:11, color:"#9ca3af", marginTop:8 }}>
        {role!=="Admin"&&"Tip: switch role to Admin to delete quotes."}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// ROOT APP
// ─────────────────────────────────────────────
export default function App() {
  const [view,   setView]   = useState("reg");
  const [quotes, setQuotes] = useState(DEMO);
  const [ed,     setEd]     = useState(blankQuote());
  const [cur,    setCur]    = useState(null);
  const [role,   setRole]   = useState("Salesperson");
  const [isEdit, setIsEdit] = useState(false);

  const openNew  = ()  => { setEd(blankQuote()); setIsEdit(false); setView("form"); };
  const openEdit = q   => { setEd({...q}); setIsEdit(true); setView("form"); };
  const openView = q   => { setCur(q); setView("detail"); };
  const openDupe = q   => { const d=dupeQuote(q); setQuotes(p=>[d,...p]); setEd(d); setIsEdit(false); setView("form"); };

  const submit = () => {
    const next = { ...ed, status: isEdit ? ed.status : "Pending Estimate" };
    setQuotes(p => { const i=p.findIndex(x=>x.id===next.id); if(i>=0){const n=[...p];n[i]=next;return n;} return [next,...p]; });
    setView("reg");
  };

  const adv = (id, dir) => {
    setQuotes(p => p.map(q => {
      if (q.id!==id) return q;
      const i   = QS_FLOW.indexOf(q.status);
      const ni  = Math.max(0, Math.min(QS_FLOW.length-1, i+dir));
      return { ...q, status:QS_FLOW[ni] };
    }));
    if (cur?.id===id) {
      const i  = QS_FLOW.indexOf(cur.status);
      const ni = Math.max(0, Math.min(QS_FLOW.length-1, i+dir));
      setCur(p=>({...p,status:QS_FLOW[ni]}));
    }
  };

  const deleteQuote = (id) => {
    setQuotes(p=>p.filter(q=>q.id!==id));
    if (cur?.id===id) setView("reg");
  };

  return (
    <div style={S.page}>
      <style>{`
        *{box-sizing:border-box}
        ::-webkit-scrollbar{width:4px;height:4px}
        ::-webkit-scrollbar-thumb{background:#d1d5db;border-radius:2px}
        input[list]{cursor:text}
        input[type=date]::-webkit-calendar-picker-indicator{opacity:.4;cursor:pointer}
        [contenteditable]:empty:before{content:attr(data-ph);color:#d1d5db}
        textarea{font-family:inherit}
        @media print{nav,button{display:none}}
      `}</style>

      <nav style={S.nav}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ background:"#fff", color:"#1e3a5f", fontWeight:700, fontSize:11, width:26, height:26, borderRadius:4, display:"flex", alignItems:"center", justifyContent:"center" }}>CP</div>
          <span style={{ color:"#fff", fontWeight:600, fontSize:14, letterSpacing:".03em" }}>Commerce Press</span>
          <span style={{ color:"rgba(255,255,255,.3)", margin:"0 3px" }}>/</span>
          <span style={{ color:"#93c5fd", fontSize:13 }}>Estimating</span>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:12, color:"rgba(255,255,255,.6)" }}>
            <span>Role:</span>
            <select value={role} onChange={e=>setRole(e.target.value)} style={{ background:"#2d5380", border:"1px solid rgba(255,255,255,.2)", color:"#e2e8f0", borderRadius:4, padding:"3px 7px", fontSize:12 }}>
              {ROLES.map(r=><option key={r}>{r}</option>)}
            </select>
          </div>
          {(role==="Salesperson"||role==="Admin")&&<Btn onClick={openNew} bg="#fff" col="#1e3a5f">+ New quote</Btn>}
        </div>
      </nav>

      {view==="reg"    && <Register quotes={quotes} role={role} onNew={openNew} onView={openView} onEdit={openEdit} onAdv={adv} onDelete={deleteQuote} onDupe={openDupe} onExportAll={()=>doExportAll(quotes)}/>}
      {view==="form"   && <QuoteForm d={ed} setD={setEd} onSubmit={submit} onCancel={()=>setView("reg")} onExport={()=>doExportQuote(ed)} isEdit={isEdit}/>}
      {view==="detail" && cur && <QuoteDetail q={cur} role={role} onBack={()=>setView("reg")} onEdit={()=>openEdit(cur)} onAdv={(dir)=>adv(cur.id,dir)} onExport={()=>doExportQuote(cur)}/>}
    </div>
  );
}
