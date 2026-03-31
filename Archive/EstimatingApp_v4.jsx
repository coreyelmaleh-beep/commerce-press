import { useState, useMemo, useRef, useEffect } from "react";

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
const newDlId  = () => `dl${++_dlseq}`;
const fmtQty   = (r) => { const n=parseInt(String(r).replace(/[^0-9]/g,""),10); return isNaN(n)?"":n.toLocaleString("en-CA"); };
const rawQty   = (s) => parseInt(String(s).replace(/[^0-9]/g,""),10)||0;
const fmtCad   = (v) => { const n=parseFloat(v); return isNaN(n)?"—":`$${n.toLocaleString("en-CA",{minimumFractionDigits:2,maximumFractionDigits:2})}`; };

const blankPricing = () => ({ basePrice:"", additionalAmt:"", estimatorNotes:"" });
const blankItem    = () => ({ id:newIId(), name:"", productType:"Non-Envelope", flatSize:"", finishSize:"", stock:"", ink:"", bleed:"Yes", coating:"No", finish1:"", finish2:"", finish3:"", qtys:Array(8).fill(""), combineWith:"None" });
const blankQuote   = () => ({ id:newQId(), date:new Date().toISOString().slice(0,10), dueDate:"", client:"", sales:"", desc:"", notes:"", status:"Draft", items:[blankItem()], pricing:blankPricing() });
const dupeQuote    = (q) => ({ ...q, id:newQId(), date:new Date().toISOString().slice(0,10), dueDate:"", status:"Draft", pricing:blankPricing(), items:q.items.map(it=>({...it,id:newIId(),qtys:Array(8).fill("")})) });

// ─────────────────────────────────────────────
// DEMO DATA
// ─────────────────────────────────────────────
const DEMO = [
  { id:"Q-2024-001", date:"2024-01-08", dueDate:"2024-01-25", client:"Blue North Strategies", sales:"J. Smith", desc:"DBFB 082 – DM Package", notes:"3 qty options needed. Budget ~$12K.", status:"In Progress", pricing:{ basePrice:"9800", additionalAmt:"", estimatorNotes:"Maverick quote pending for envelope converting." },
    items:[
      { id:"i1", name:"OE #10 Window",   productType:"Envelope",     flatSize:"#10 (4.125 x 9.5)", finishSize:"Window",     stock:"60lb Offset",     ink:"4 Over 0", bleed:"Yes", coating:"No", finish1:"Convert",           finish2:"", finish3:"", qtys:["46500","5000","","","","","",""], combineWith:"None" },
      { id:"i2", name:"Letter 8.5x14",   productType:"Non-Envelope", flatSize:"8.5 x 14",          finishSize:"8.5 x 14",   stock:"60lb House Text", ink:"4 Over 1", bleed:"Yes", coating:"No", finish1:"Trim",              finish2:"", finish3:"", qtys:["52000","14000","5000","","","","",""], combineWith:"None" },
      { id:"i3", name:"Card 6.25x3.5",   productType:"Non-Envelope", flatSize:"6.25 x 7",          finishSize:"6 x 6",      stock:"60lb House Text", ink:"4 Over 1", bleed:"Yes", coating:"No", finish1:"Fold - Right Angle", finish2:"", finish3:"", qtys:["4500","","","","","","",""], combineWith:"i2" },
      { id:"i4", name:"BRE #9",          productType:"Envelope",     flatSize:"#9 (3.875 x 8.875)",finishSize:"Closed Face", stock:"24lb White Wove", ink:"1 Over 0", bleed:"No",  coating:"No", finish1:"Jet Print",         finish2:"", finish3:"", qtys:["50500","","","","","","",""], combineWith:"None" },
    ]
  },
  { id:"Q-2024-002", date:"2024-01-12", dueDate:"2024-02-05", client:"Maple Leaf Foods", sales:"A. Brown", desc:"Newsletter – Spring Edition", notes:"", status:"Quoted", pricing:{ basePrice:"3200", additionalAmt:"150", estimatorNotes:"" },
    items:[
      { id:"i5", name:"Newsletter 4pp", productType:"Non-Envelope", flatSize:"8.5 x 11", finishSize:"8.5 x 11", stock:"80lb House Gloss Text", ink:"4 Over 4", bleed:"Yes", coating:"Gloss AQ", finish1:"Fold - Right Angle", finish2:"", finish3:"", qtys:["5000","10000","","","","","",""], combineWith:"None" },
    ]
  },
];

// ─────────────────────────────────────────────
// CSV EXPORT — works in every environment
// ─────────────────────────────────────────────
function toCSV(rows) {
  return rows.map(row =>
    row.map(cell => {
      const s = String(cell ?? "");
      return (s.includes(",") || s.includes('"') || s.includes("\n")) ? `"${s.replace(/"/g,'""')}"` : s;
    }).join(",")
  ).join("\n");
}
function dlCSV(filename, csv) {
  const bom  = "\uFEFF";
  const blob = new Blob([bom + csv], { type:"text/csv;charset=utf-8;" });
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement("a"), { href:url, download:filename });
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
function exportQuoteCSV(q) {
  const p   = q.pricing||{};
  const base  = parseFloat(p.basePrice)||0;
  const addl  = parseFloat(p.additionalAmt)||0;
  const total = base + addl;
  const rows  = [
    ["Commerce Press – Quote"],
    [],
    ["Quote #", q.id], ["Date", q.date], ["Due Date", q.dueDate],
    ["Client", q.client], ["Salesperson", q.sales], ["Description", q.desc],
    ["Status", q.status], ["Notes", q.notes],
    [],
    ["Base Price", base||""], ["Additional Amount", addl||""], ["Total", total||""],
    ["Estimator Notes", p.estimatorNotes||""],
    [],
    ["#","Item Name","Product Type","Flat Size","Finish Size","Stock","Ink (F/B)","Bleed","Coating","Finish 1","Finish 2","Finish 3","Qty 1","Qty 2","Qty 3","Qty 4","Qty 5","Qty 6","Qty 7","Qty 8","Combine With"],
    ...q.items.map((it,i) => [
      i+1, it.name, it.productType, it.flatSize, it.finishSize, it.stock,
      it.ink, it.bleed, it.coating, it.finish1, it.finish2, it.finish3,
      ...it.qtys.map(v=>rawQty(v)||""),
      it.combineWith!=="None"?(q.items.find(x=>x.id===it.combineWith)?.name||""):""
    ])
  ];
  dlCSV(`${q.id} – ${q.client}.csv`, toCSV(rows));
}
function exportAllCSV(quotes) {
  const rows = [
    ["Quote #","Date","Due Date","Client","Salesperson","Description","Status","# Items","Base Price","Additional","Total"],
    ...quotes.map(q=>{
      const p=q.pricing||{}; const b=parseFloat(p.basePrice)||0; const a=parseFloat(p.additionalAmt)||0;
      return [q.id,q.date,q.dueDate,q.client,q.sales,q.desc,q.status,q.items.length,b||"",a||"",b+a||""];
    })
  ];
  dlCSV(`Commerce_Press_Quotes_${new Date().toISOString().slice(0,10)}.csv`, toCSV(rows));
}

// ─────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────
const S = {
  page:    { background:"#f4f5f7", minHeight:"100vh", fontFamily:"system-ui,sans-serif", fontSize:13, color:"#1a1a2e" },
  nav:     { background:"#1e3a5f", padding:"0 20px", height:44, display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0, zIndex:100 },
  card:    { background:"#fff", border:"1px solid #dde1e7", borderRadius:6, marginBottom:10, overflow:"hidden" },
  slbl:    { fontSize:10, textTransform:"uppercase", letterSpacing:".09em", color:"#6b7280", fontWeight:600, padding:"9px 16px", borderBottom:"1px solid #e5e7eb", background:"#f8f9fb", display:"block" },
  th:      { background:"#f8f9fb", border:"1px solid #dde1e7", padding:0, fontSize:12, fontWeight:600, color:"#1e3a5f", textAlign:"center", whiteSpace:"nowrap" },
  thRow:   { textAlign:"left", background:"#f0f4f8", color:"#4b5563", fontSize:10, textTransform:"uppercase", letterSpacing:".07em", fontWeight:600, padding:"6px 10px", whiteSpace:"nowrap", width:108, border:"1px solid #dde1e7" },
  td:      { border:"1px solid #e5e7eb", padding:"2px 4px", verticalAlign:"middle" },
  tdRow:   { background:"#f8f9fb", fontSize:11, color:"#4b5563", fontWeight:500, padding:"5px 10px", whiteSpace:"nowrap", border:"1px solid #e5e7eb", verticalAlign:"top" },
  tdQty:   { background:"#f9fafb", padding:0, border:"1px solid #e5e7eb", verticalAlign:"middle" },
  tdQtyH:  { background:"#eef2ff", fontSize:11, color:"#3730a3", fontWeight:600, padding:"5px 10px", whiteSpace:"nowrap", border:"1px solid #e5e7eb" },
  inp:     { border:"none", outline:"none", boxShadow:"none", WebkitAppearance:"none", appearance:"none", background:"transparent", padding:"2px 4px", fontSize:11, width:"100%", color:"#1a1a2e", fontFamily:"inherit", borderRadius:0 },
  hInp:    { border:"none", outline:"none", boxShadow:"none", WebkitAppearance:"none", appearance:"none", background:"transparent", padding:0, fontSize:12, width:"100%", color:"#1a1a2e", fontFamily:"inherit" },
  selBase: { border:"none", outline:"none", boxShadow:"none", WebkitAppearance:"none", appearance:"none", background:"transparent", padding:"2px 18px 2px 4px", fontSize:11, width:"100%", color:"#1a1a2e", fontFamily:"inherit", borderRadius:0, cursor:"pointer", backgroundImage:"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%239ca3af'/%3E%3C/svg%3E\")", backgroundRepeat:"no-repeat", backgroundPosition:"right 4px center" },
};

// ─────────────────────────────────────────────
// PRIMITIVES
// ─────────────────────────────────────────────
function Btn({ children, onClick, bg, col, small, disabled, danger }) {
  return (
    <button onClick={onClick} disabled={disabled}
      style={{ display:"inline-flex", alignItems:"center", gap:4, padding:small?"3px 8px":"6px 14px", borderRadius:4, fontSize:small?11:12, fontWeight:500, cursor:disabled?"not-allowed":"pointer", opacity:disabled?0.5:1, border:"none", background:danger?"#fee2e2":bg||"#f1f3f5", color:danger?"#dc2626":col||"#374151" }}>
      {children}
    </button>
  );
}

function Badge({ s }) {
  return <span style={{ display:"inline-block", padding:"2px 8px", borderRadius:3, fontSize:10, fontWeight:600, background:QS_BG[s]||"#f3f4f6", color:QS_COLOR[s]||"#6b7280", border:`1px solid ${QS_COLOR[s]}44` }}>{s}</span>;
}

function Combo({ value, onChange, options, placeholder="", tabIndex }) {
  const id = useRef(newDlId()).current;
  return (
    <>
      <input list={id} value={value||""} onChange={e=>onChange(e.target.value)} placeholder={placeholder}
        tabIndex={tabIndex} style={S.inp}/>
      <datalist id={id}>{options.map(o=><option key={o} value={o}/>)}</datalist>
    </>
  );
}

function Confirm({ msg, onOk, onCancel }) {
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,.22)", display:"flex", alignItems:"center", justifyContent:"center", zIndex:2000 }}>
      <div style={{ background:"#fff", borderRadius:8, padding:"22px 26px", maxWidth:370, width:"90%", border:"1px solid #dde1e7" }}>
        <div style={{ fontSize:13, color:"#1a1a2e", marginBottom:18, lineHeight:1.6 }}>{msg}</div>
        <div style={{ display:"flex", gap:8, justifyContent:"flex-end" }}>
          <Btn onClick={onCancel}>Cancel</Btn>
          <Btn onClick={onOk} bg="#1e3a5f" col="#fff">Confirm</Btn>
        </div>
      </div>
    </div>
  );
}

function Breadcrumb({ onBack, label }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:12 }}>
      <button onClick={onBack} style={{ background:"none", border:"none", padding:0, cursor:"pointer", color:"#2563eb", fontSize:13, fontWeight:500 }}>← Quotes</button>
      <span style={{ color:"#d1d5db" }}>/</span>
      <span style={{ fontFamily:"monospace", color:"#1e3a5f", fontWeight:700, fontSize:13 }}>{label}</span>
    </div>
  );
}

// ─────────────────────────────────────────────
// QTY CELL — tab stays within same item column
// ─────────────────────────────────────────────
function QtyCell({ value, onChange, itemId, qtyIdx }) {
  const ref     = useRef(null);
  const focused = useRef(false);

  useEffect(() => {
    if (ref.current && !focused.current)
      ref.current.textContent = value ? fmtQty(value) : "";
  }, [value]);

  const format = () => {
    const raw = ref.current.textContent.replace(/[^0-9]/g,"");
    ref.current.textContent = raw ? Number(raw).toLocaleString("en-CA") : "";
    onChange(raw);
  };

  const handleKeyDown = (e) => {
    if (e.key==="Enter") { e.preventDefault(); ref.current.blur(); return; }
    if (e.key==="Tab") {
      e.preventDefault();
      format();
      // Navigate vertically within this item only
      const cells = Array.from(document.querySelectorAll(`[data-qty-cell][data-item-id="${itemId}"]`))
        .sort((a,b)=>parseInt(a.dataset.qtyIdx)-parseInt(b.dataset.qtyIdx));
      const cur = cells.findIndex(c=>parseInt(c.dataset.qtyIdx)===qtyIdx);
      const nxt = e.shiftKey ? cells[cur-1] : cells[cur+1];
      if (nxt) setTimeout(()=>nxt.focus(),0);
      return;
    }
    const ok=["Backspace","Delete","ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"];
    if (!ok.includes(e.key)&&!/^\d$/.test(e.key)) e.preventDefault();
  };

  return (
    <div ref={ref} contentEditable suppressContentEditableWarning
      data-qty-cell data-item-id={itemId} data-qty-idx={qtyIdx}
      onFocus={()=>{focused.current=true;}}
      onBlur={()=>{focused.current=false;format();}}
      onKeyDown={handleKeyDown}
      style={{ display:"block", width:"100%", minHeight:24, padding:"3px 8px", fontFamily:"monospace", fontSize:11, textAlign:"right", color:"#1a1a2e", cursor:"text", outline:"none" }}
      data-ph="—"
    />
  );
}

// ─────────────────────────────────────────────
// ITEM GRID — shared by form (editable) and detail (readOnly)
// ─────────────────────────────────────────────
function ItemGrid({ items, onChange, onAddItem, onDeleteItem, readOnly=false }) {
  const [showExtra,   setShowExtra]   = useState(false);
  const [exFin,       setExFin]       = useState({});
  const [confirmDel,  setConfirmDel]  = useState(null);

  const setItem = (idx,f,v)  => !readOnly&&onChange(items.map((it,i)=>i===idx?{...it,[f]:v}:it));
  const setQty  = (idx,qi,v) => !readOnly&&onChange(items.map((it,i)=>{if(i!==idx)return it;const q=[...it.qtys];q[qi]=v;return{...it,qtys:q};}));
  const toggleFin=(id)=>setExFin(p=>({...p,[id]:!p[id]}));

  const bundleLeaders = new Set(items.filter(x=>x.combineWith!=="None").map(x=>x.combineWith));
  const colW = Math.max(120, Math.floor(540/Math.max(items.length,1)));
  const sel  = (extra={}) => ({...S.selBase,...extra});

  // Read-only cell just shows text
  const ROCell = ({v, mono}) => (
    <div style={{ padding:"3px 6px", fontSize:11, color:"#374151", fontFamily:mono?"monospace":"inherit", minHeight:24 }}>{v||<span style={{ color:"#d1d5db" }}>—</span>}</div>
  );

  const rows = [
    { key:"name",   label:"Item name",    render:(it,idx)=> readOnly
        ? <ROCell v={it.name}/>
        : <input style={S.inp} value={it.name} onChange={e=>setItem(idx,"name",e.target.value)} placeholder="e.g. OE, Letter…" tabIndex={0}/>
    },
    { key:"pt",     label:"Product type", render:(it,idx)=> readOnly
        ? <ROCell v={it.productType}/>
        : <select style={sel()} value={it.productType} onChange={e=>setItem(idx,"productType",e.target.value)}><option>Non-Envelope</option><option>Envelope</option></select>
    },
    { key:"flat",   label:"Flat size",    render:(it,idx)=> readOnly
        ? <ROCell v={it.flatSize}/>
        : <Combo value={it.flatSize} onChange={v=>setItem(idx,"flatSize",v)} options={it.productType==="Envelope"?ENV_FLAT:NON_ENV_FLAT}/>
    },
    { key:"fin",    label:"Finish size",  render:(it,idx)=> readOnly
        ? <ROCell v={it.finishSize}/>
        : <Combo value={it.finishSize} onChange={v=>setItem(idx,"finishSize",v)} options={it.productType==="Envelope"?ENV_FIN:NON_ENV_FIN}/>
    },
    { key:"stock",  label:"Stock",        render:(it,idx)=> readOnly
        ? <ROCell v={it.stock}/>
        : <Combo value={it.stock} onChange={v=>setItem(idx,"stock",v)} options={STOCKS}/>
    },
    { key:"ink",    label:"Ink (F/B)",    render:(it,idx)=> readOnly
        ? <ROCell v={it.ink}/>
        : <Combo value={it.ink} onChange={v=>setItem(idx,"ink",v)} options={INKS}/>
    },
    {
      key:"bc", label:<div><div>Bleed / Coating</div></div>,
      render:(it,idx)=> readOnly
        ? <div style={{ display:"grid", gridTemplateColumns:"1fr 1px 1fr" }}>
            <div><div style={{ fontSize:9, color:"#9ca3af", textTransform:"uppercase", padding:"2px 6px 0" }}>Bleed</div><ROCell v={it.bleed}/></div>
            <div style={{ background:"#e5e7eb", margin:"2px 0" }}/>
            <div><div style={{ fontSize:9, color:"#9ca3af", textTransform:"uppercase", padding:"2px 6px 0" }}>Coating</div><ROCell v={it.coating}/></div>
          </div>
        : <div style={{ display:"grid", gridTemplateColumns:"1fr 1px 1fr" }}>
            <div>
              <div style={{ fontSize:9, color:"#9ca3af", textTransform:"uppercase", padding:"2px 4px 0" }}>Bleed</div>
              <select style={sel()} value={it.bleed} onChange={e=>setItem(idx,"bleed",e.target.value)}><option>Yes</option><option>No</option></select>
            </div>
            <div style={{ background:"#e5e7eb", margin:"2px 0" }}/>
            <div>
              <div style={{ fontSize:9, color:"#9ca3af", textTransform:"uppercase", padding:"2px 4px 0" }}>Coating</div>
              <Combo value={it.coating} onChange={v=>setItem(idx,"coating",v)} options={COATINGS}/>
            </div>
          </div>
    },
    {
      key:"finish", label:<div><div>Finish</div></div>,
      render:(it,idx)=>{
        const opts = it.productType==="Envelope"?ENV_FINS:NON_ENV_FINS;
        const exp  = exFin[it.id];
        return readOnly
          ? <div style={{ padding:"2px 6px", fontSize:11, color:"#374151" }}>
              {[it.finish1,it.finish2,it.finish3].filter(Boolean).join(", ")||<span style={{ color:"#d1d5db" }}>—</span>}
            </div>
          : <div>
              <Combo value={it.finish1} onChange={v=>setItem(idx,"finish1",v)} options={opts}/>
              {exp && <>
                <Combo value={it.finish2} onChange={v=>setItem(idx,"finish2",v)} options={opts} style={{ marginTop:2 }}/>
                <Combo value={it.finish3} onChange={v=>setItem(idx,"finish3",v)} options={opts} style={{ marginTop:2 }}/>
              </>}
              <span onClick={()=>toggleFin(it.id)} style={{ fontSize:10, color:"#2563eb", cursor:"pointer", display:"block", marginTop:2, padding:"0 2px", opacity:.7 }}>{exp?"− fewer":"+ add finish"}</span>
            </div>;
      }
    },
    {
      key:"comb", label:<div><div>Combine with</div><div style={{ fontSize:9, color:"#9ca3af", fontWeight:400, textTransform:"none", letterSpacing:0 }}>gang on same form</div></div>,
      render:(it,idx)=>{
        const isB=it.combineWith!=="None";
        return readOnly
          ? <ROCell v={isB?(items.find(x=>x.id===it.combineWith)?.name||""):"None"}/>
          : <td style={{ ...S.td, ...(isB?{background:"#fffbeb"}:{}) }} key="inner">
              <select style={sel(isB?{color:"#92400e",background:"#fffbeb"}:{})} value={it.combineWith} onChange={e=>setItem(idx,"combineWith",e.target.value)}>
                <option value="None">None</option>
                {items.filter(x=>x.id!==it.id).map(x=>(
                  <option key={x.id} value={x.id}>{String.fromCharCode(64+items.indexOf(x)+1)} — {x.name||"unnamed"}</option>
                ))}
              </select>
            </td>;
      }
    },
  ];

  return (
    <div style={{ padding:"10px 16px 4px", overflowX:"auto" }}>
      {confirmDel!==null && (
        <Confirm msg={`Remove item "${items[confirmDel]?.name||`Item ${confirmDel+1}`}"?`}
          onOk={()=>{onDeleteItem(confirmDel);setConfirmDel(null);}} onCancel={()=>setConfirmDel(null)}/>
      )}

      <table style={{ borderCollapse:"collapse", width:"100%", minWidth:520 }}>
        <thead>
          <tr>
            <th style={S.thRow}>Spec</th>
            {items.map((it,idx)=>{
              const isB = it.combineWith!=="None", isL = bundleLeaders.has(it.id);
              const par = isB?(items.find(x=>x.id===it.combineWith)?.name||"item"):"";
              return (
                <th key={it.id} style={{ ...S.th, width:colW, position:"relative" }}>
                  <div style={{ padding:"5px 26px 5px 10px", display:"flex", flexDirection:"column", gap:2, alignItems:"center" }}>
                    <span style={{ fontFamily:"monospace", fontSize:15, fontWeight:700, color:"#1e3a5f" }}>{String.fromCharCode(64+idx+1)}</span>
                    <span style={{ fontSize:11, fontWeight:400, color:"#6b7280", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", maxWidth:colW-34 }}>{it.name||<span style={{ color:"#c4c9d4" }}>unnamed</span>}</span>
                    {(isB||isL)&&<span style={{ fontSize:9, fontWeight:700, background:"#fef3c7", color:"#92400e", border:"1px solid #fcd34d", padding:"1px 5px", borderRadius:2 }}>{isB?`+${par.split(" ").slice(-1)[0]}`:"leader"}</span>}
                  </div>
                  {!readOnly && items.length>1 && (
                    <button onClick={()=>setConfirmDel(idx)} title="Remove"
                      style={{ position:"absolute", top:4, right:5, background:"none", border:"none", cursor:"pointer", color:"#d1d5db", fontSize:13, padding:2, lineHeight:1 }}
                      onMouseEnter={e=>e.target.style.color="#dc2626"} onMouseLeave={e=>e.target.style.color="#d1d5db"}>✕</button>
                  )}
                </th>
              );
            })}
            {!readOnly && items.length<8 && (
              <th style={{ border:"1px dashed #d1d5db", background:"#fafafa", textAlign:"center", padding:4, width:44 }}>
                <button onClick={onAddItem} style={{ border:"1px dashed #d1d5db", background:"#fff", padding:"2px 10px", color:"#9ca3af", fontSize:17, cursor:"pointer", borderRadius:3, lineHeight:1 }}>+</button>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map(row=>(
            <tr key={row.key}>
              <td style={S.tdRow}>{row.label}</td>
              {items.map((it,idx)=>{
                const r = row.render(it,idx);
                if (row.key==="comb" && !readOnly) return r; // already a <td>
                return <td key={it.id} style={row.key==="comb"?{...S.td,...(it.combineWith!=="None"?{background:"#fffbeb"}:{})}:S.td}>{r}</td>;
              })}
              {!readOnly && items.length<8 && <td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
            </tr>
          ))}

          {/* Qty rows */}
          {Array.from({length: showExtra?8:3},(_,qi)=>(
            <tr key={qi}>
              <td style={S.tdQtyH}>Qty {qi+1}</td>
              {items.map((it,idx)=>(
                <td key={it.id} style={S.tdQty}>
                  {readOnly
                    ? <div style={{ padding:"3px 8px", fontFamily:"monospace", fontSize:11, textAlign:"right", color:it.qtys[qi]?"#1a1a2e":"#d1d5db" }}>{it.qtys[qi]?fmtQty(it.qtys[qi]):"—"}</div>
                    : <QtyCell value={it.qtys[qi]} onChange={v=>setQty(idx,qi,v)} itemId={it.id} qtyIdx={qi}/>
                  }
                </td>
              ))}
              {!readOnly && items.length<8 && <td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
            </tr>
          ))}
        </tbody>
      </table>

      <button onClick={()=>setShowExtra(p=>!p)} style={{ background:"none", border:"none", fontSize:11, color:"#9ca3af", cursor:"pointer", padding:"6px 0 8px", display:"block" }}>
        {showExtra?"− hide Qty 4–8":"+ show Qty 4–8"}
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────
// PRICING SECTION
// ─────────────────────────────────────────────
function PricingSection({ pricing, onChange, role, status }) {
  const p      = pricing||{};
  const base   = parseFloat(p.basePrice)||0;
  const addl   = parseFloat(p.additionalAmt)||0;
  const total  = base + addl;
  const canEst = role==="Estimator"||role==="Admin";
  const canSal = role==="Salesperson"||role==="Admin";
  const set    = (f,v) => onChange({...p,[f]:v});

  const FLD = ({label,children,note}) => (
    <div>
      <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#9ca3af", fontWeight:500, marginBottom:3 }}>{label}{note&&<span style={{ fontSize:9, color:"#c4c9d4", marginLeft:4 }}>({note})</span>}</div>
      {children}
    </div>
  );
  const NumInp = ({value,onChange,readOnly,placeholder="0.00"}) => (
    <input type="number" min={0} step="0.01" value={value||""} onChange={e=>onChange(e.target.value)}
      readOnly={readOnly} placeholder={placeholder}
      style={{ ...S.hInp, fontSize:13, fontFamily:"monospace", color:readOnly?"#9ca3af":"#1a1a2e", paddingLeft:14, width:"100%" }}/>
  );

  return (
    <div style={{ ...S.card, border:"1px solid #dde1e7" }}>
      <span style={S.slbl}>Pricing</span>
      <div style={{ padding:"12px 16px" }}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:16, marginBottom:12 }}>
          <FLD label="Base price (estimator)" note={canEst?"editable":"read-only"}>
            <div style={{ position:"relative" }}>
              <span style={{ position:"absolute", left:0, top:"50%", transform:"translateY(-50%)", color:"#9ca3af", fontSize:12, pointerEvents:"none" }}>$</span>
              <NumInp value={p.basePrice} onChange={v=>set("basePrice",v)} readOnly={!canEst}/>
            </div>
          </FLD>
          <FLD label="Additional amount (salesperson)" note="must be ≥ 0">
            <div style={{ position:"relative" }}>
              <span style={{ position:"absolute", left:0, top:"50%", transform:"translateY(-50%)", color:"#9ca3af", fontSize:12, pointerEvents:"none" }}>$</span>
              <NumInp value={p.additionalAmt}
                onChange={v=>{ const n=parseFloat(v); if(isNaN(n)||n>=0) set("additionalAmt",v); }}
                readOnly={!canSal}/>
            </div>
          </FLD>
          <FLD label="Total">
            <div style={{ fontFamily:"monospace", fontSize:16, fontWeight:700, color:total?"#1e3a5f":"#d1d5db", paddingTop:2 }}>
              {total ? fmtCad(total) : "—"}
            </div>
          </FLD>
        </div>
        <FLD label="Estimator notes" note={canEst?"editable":"read-only"}>
          <textarea value={p.estimatorNotes||""} onChange={e=>canEst&&set("estimatorNotes",e.target.value)}
            readOnly={!canEst} rows={2} placeholder={canEst?"Internal notes on costing, supplier quotes, assumptions…":"—"}
            style={{ ...S.hInp, fontSize:12, lineHeight:1.5, resize:"vertical", color:canEst?"#1a1a2e":"#9ca3af" }}/>
        </FLD>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// QUOTE FORM — compact header + auto-save
// ─────────────────────────────────────────────
function QuoteForm({ d, setD, onSaveAndSubmit, onCancel, isEdit, role }) {
  const [confirmSub,  setConfirmSub]  = useState(false);
  const [saveState,   setSaveState]   = useState("saved"); // "unsaved"|"saving"|"saved"
  const [notesOpen,   setNotesOpen]   = useState(!!d.notes);
  const saveTimer = useRef(null);

  const set   = (f,v)  => { setD(p=>({...p,[f]:v})); setSaveState("unsaved"); };
  const setPri= (pri)  => { setD(p=>({...p,pricing:pri})); setSaveState("unsaved"); };
  const addItem    = () => { if(d.items.length<8) setD(p=>({...p,items:[...p.items,blankItem()]})); setSaveState("unsaved"); };
  const deleteItem = (idx) => setD(p=>({...p,items:p.items.filter((_,i)=>i!==idx).map(it=>it.combineWith===p.items[idx].id?{...it,combineWith:"None"}:it)}));

  // Auto-save emitted to parent via a prop
  // Here we just show the indicator; actual save triggered via onAutoSave prop
  useEffect(() => {
    if (saveState!=="unsaved") return;
    clearTimeout(saveTimer.current);
    setSaveState("saving");
    saveTimer.current = setTimeout(()=>{ setSaveState("saved"); }, 900);
    return ()=>clearTimeout(saveTimer.current);
  }, [d]);

  const statusIdx = QS_FLOW.indexOf(d.status);
  const showPricing = statusIdx>=1 || role==="Estimator" || role==="Admin";

  return (
    <div style={{ padding:"14px 20px", maxWidth:1100 }}>
      {confirmSub && (
        <Confirm msg="Submit this quote for estimating? Status will change to 'Pending Estimate'."
          onOk={()=>{setConfirmSub(false);onSaveAndSubmit(true);}} onCancel={()=>setConfirmSub(false)}/>
      )}

      <Breadcrumb onBack={onCancel} label={d.id}/>

      {/* Compact single-bar header */}
      <div style={{ ...S.card, marginBottom:10 }}>
        {/* Row 1: main fields */}
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1.6fr 1fr 130px", borderBottom:"1px solid #e5e7eb" }}>
          {[
            { label:"Client",         val:d.client,  field:"client",  ph:"Client name" },
            { label:"Job description",val:d.desc,    field:"desc",    ph:"e.g. Spring DM Package…" },
            { label:"Salesperson",    val:d.sales,   field:"sales",   ph:"Your name" },
          ].map(({label,val,field,ph},i)=>(
            <div key={field} style={{ padding:"8px 12px", borderRight:"1px solid #e5e7eb" }}>
              <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#9ca3af", fontWeight:500, marginBottom:3 }}>{label}</div>
              <input style={S.hInp} value={val} onChange={e=>set(field,e.target.value)} placeholder={ph}/>
            </div>
          ))}
          <div style={{ padding:"8px 12px" }}>
            <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#9ca3af", fontWeight:500, marginBottom:3 }}>Due date</div>
            <input style={S.hInp} type="date" value={d.dueDate} min={d.date} onChange={e=>set("dueDate",e.target.value)}/>
          </div>
        </div>
        {/* Row 2: notes (collapsible) */}
        <div style={{ padding:"6px 12px", borderBottom:notesOpen?"1px solid #e5e7eb":"none" }}>
          <button onClick={()=>setNotesOpen(p=>!p)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, color:"#9ca3af", padding:0, display:"flex", alignItems:"center", gap:4 }}>
            {notesOpen?"▾":"▸"} Notes{d.notes&&!notesOpen&&<span style={{ color:"#374151", marginLeft:4 }}>— {d.notes.slice(0,60)}{d.notes.length>60?"…":""}</span>}
          </button>
        </div>
        {notesOpen && (
          <div style={{ padding:"4px 12px 10px" }}>
            <textarea value={d.notes} onChange={e=>set("notes",e.target.value)} rows={2}
              placeholder="Budget ceiling, special requests, client context…"
              style={{ ...S.hInp, fontSize:12, lineHeight:1.5, resize:"vertical", width:"100%" }}/>
          </div>
        )}
        {/* Row 3: status bar */}
        <div style={{ padding:"6px 12px", background:"#f8f9fb", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <Badge s={d.status}/>
            <span style={{ fontSize:11, color:"#9ca3af" }}>
              {saveState==="unsaved"&&"● Unsaved"}
              {saveState==="saving" &&<span style={{ color:"#2563eb" }}>● Saving…</span>}
              {saveState==="saved"  &&<span style={{ color:"#059669" }}>✓ Saved</span>}
            </span>
          </div>
          <div style={{ display:"flex", gap:7 }}>
            <Btn onClick={()=>exportQuoteCSV(d)}>↓ Export CSV</Btn>
            {d.status==="Draft" && (role==="Salesperson"||role==="Admin") && (
              <Btn onClick={()=>setConfirmSub(true)} bg="#1e3a5f" col="#fff">Submit for estimating →</Btn>
            )}
          </div>
        </div>
      </div>

      {/* Items */}
      <div style={S.card}>
        <span style={S.slbl}>Items — {d.items.length} of 8</span>
        <ItemGrid items={d.items} onChange={items=>{ setD(p=>({...p,items})); setSaveState("unsaved"); }}
          onAddItem={addItem} onDeleteItem={deleteItem}/>
      </div>

      {/* Pricing */}
      {showPricing && (
        <PricingSection pricing={d.pricing} onChange={setPri} role={role} status={d.status}/>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// QUOTE DETAIL
// ─────────────────────────────────────────────
function QuoteDetail({ q, onBack, onEdit, onAdv, role, onExport, onPricingChange }) {
  const idx    = QS_FLOW.indexOf(q.status);
  const canFwd = !["Approved","Declined"].includes(q.status) && idx<QS_FLOW.length-1;
  const canBck = idx>0;
  const locked = !["Draft","Declined"].includes(q.status) && role==="Salesperson";

  return (
    <div style={{ padding:"14px 20px", maxWidth:1100 }}>
      <Breadcrumb onBack={onBack} label={q.id}/>

      {/* Header bar */}
      <div style={{ ...S.card, marginBottom:10 }}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1.6fr 1fr 130px", borderBottom:"1px solid #e5e7eb" }}>
          {[["Client",q.client],["Job",q.desc],["Salesperson",q.sales]].map(([l,v])=>(
            <div key={l} style={{ padding:"8px 12px", borderRight:"1px solid #e5e7eb" }}>
              <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#9ca3af", fontWeight:500, marginBottom:3 }}>{l}</div>
              <div style={{ fontSize:12, color:"#1a1a2e", fontWeight:500 }}>{v||"—"}</div>
            </div>
          ))}
          <div style={{ padding:"8px 12px" }}>
            <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#9ca3af", fontWeight:500, marginBottom:3 }}>Due date</div>
            <div style={{ fontSize:12, color:"#1a1a2e", fontWeight:500 }}>{q.dueDate||"—"}</div>
          </div>
        </div>
        {q.notes && (
          <div style={{ padding:"6px 12px", borderBottom:"1px solid #e5e7eb", fontSize:12, color:"#6b7280", lineHeight:1.5 }}>
            <strong style={{ color:"#9ca3af", fontSize:10, textTransform:"uppercase", letterSpacing:".07em" }}>Notes </strong>{q.notes}
          </div>
        )}
        <div style={{ padding:"6px 12px", background:"#f8f9fb", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <Btn onClick={()=>onAdv(-1)} disabled={!canBck} small>◀ Back</Btn>
            <Badge s={q.status}/>
            <Btn onClick={()=>onAdv(1)} disabled={!canFwd} bg="#d1fae5" col="#065f46" small>Fwd ▶</Btn>
            <span style={{ fontSize:11, color:"#9ca3af" }}>Created {q.date}</span>
          </div>
          <div style={{ display:"flex", gap:7 }}>
            <Btn onClick={onExport}>↓ Export CSV</Btn>
            {!locked && (role==="Salesperson"||role==="Admin") && <Btn onClick={onEdit} bg="#f1f3f5" col="#374151">Edit quote</Btn>}
            {locked && <span style={{ fontSize:11, color:"#9ca3af", fontStyle:"italic" }}>With estimator — read only</span>}
          </div>
        </div>
      </div>

      {/* Items — same grid, read-only */}
      <div style={S.card}>
        <span style={S.slbl}>Items — {q.items.length}</span>
        <ItemGrid items={q.items} readOnly/>
      </div>

      {/* Pricing */}
      <PricingSection pricing={q.pricing} onChange={onPricingChange} role={role} status={q.status}/>
    </div>
  );
}

// ─────────────────────────────────────────────
// REGISTER
// ─────────────────────────────────────────────
function Register({ quotes, role, onNew, onView, onEdit, onAdv, onDelete, onDupe, onExportAll }) {
  const [filt, setFilt]     = useState("All");
  const [q,    setQ]        = useState("");
  const [cDel, setCDel]     = useState(null);

  const visible = useMemo(()=>quotes.filter(qt=>{
    if (filt!=="All"&&qt.status!==filt) return false;
    if (q&&![qt.id,qt.client,qt.desc].some(s=>s.toLowerCase().includes(q.toLowerCase()))) return false;
    return true;
  }),[quotes,filt,q]);

  const pending  = quotes.filter(x=>x.status==="Pending Estimate");
  const inProg   = quotes.filter(x=>x.status==="In Progress");
  const approved = quotes.filter(x=>x.status==="Approved");
  const active   = quotes.filter(x=>!["Approved","Declined"].includes(x.status));

  return (
    <div style={{ padding:"16px 20px" }}>
      {cDel && <Confirm msg={`Delete ${cDel.id} for ${cDel.client}? Cannot be undone.`}
        onOk={()=>{onDelete(cDel.id);setCDel(null);}} onCancel={()=>setCDel(null)}/>}

      {/* Stats */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(5,1fr)", gap:10, marginBottom:12 }}>
        {[{l:"Total",v:quotes.length,c:"#1e3a5f"},{l:"Active",v:active.length,c:"#2563eb"},{l:"Pending est.",v:pending.length,c:pending.length?"#dc2626":"#9ca3af"},{l:"In progress",v:inProg.length,c:"#d97706"},{l:"Approved",v:approved.length,c:"#059669"}].map(s=>(
          <div key={s.l} style={{ background:"#fff", border:"1px solid #dde1e7", borderRadius:6, padding:"9px 14px" }}>
            <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".09em", color:"#9ca3af", fontWeight:500, marginBottom:3 }}>{s.l}</div>
            <div style={{ fontSize:20, fontWeight:700, fontFamily:"monospace", color:s.c }}>{s.v}</div>
          </div>
        ))}
      </div>

      {role==="Estimator"&&pending.length>0&&(
        <div style={{ background:"#dbeafe", border:"1px solid #93c5fd", borderRadius:6, padding:"7px 14px", marginBottom:10, fontSize:12, color:"#1e40af" }}>
          {pending.length} quote{pending.length>1?"s":""} awaiting estimate: {pending.map(x=>x.id).join(", ")}
        </div>
      )}

      {/* Toolbar */}
      <div style={{ display:"flex", gap:8, marginBottom:10, flexWrap:"wrap", alignItems:"center", justifyContent:"space-between" }}>
        <div style={{ display:"flex", gap:6, alignItems:"center", flexWrap:"wrap" }}>
          <input value={q} onChange={e=>setQ(e.target.value)} placeholder="Search…"
            style={{ border:"1px solid #dde1e7", borderRadius:4, padding:"4px 10px", fontSize:12, width:160, background:"#fff", color:"#1a1a2e", outline:"none" }}/>
          <div style={{ display:"flex", gap:3, flexWrap:"wrap" }}>
            {["All",...QS_FLOW].map(s=>(
              <button key={s} onClick={()=>setFilt(s)} style={{ padding:"3px 8px", borderRadius:3, fontSize:11, fontWeight:500, cursor:"pointer", border:`1px solid ${filt===s?QS_COLOR[s]||"#1e3a5f":"#dde1e7"}`, background:filt===s?QS_COLOR[s]||"#1e3a5f":"#fff", color:filt===s?"#fff":"#6b7280" }}>{s}</button>
            ))}
          </div>
        </div>
        <div style={{ display:"flex", gap:6 }}>
          <Btn onClick={onExportAll}>↓ Export all CSV</Btn>
          {(role==="Salesperson"||role==="Admin")&&<Btn onClick={onNew} bg="#1e3a5f" col="#fff">+ New quote</Btn>}
        </div>
      </div>

      {/* Table — fixed layout so columns align */}
      <div style={{ background:"#fff", border:"1px solid #dde1e7", borderRadius:6, overflow:"hidden" }}>
        <table style={{ width:"100%", borderCollapse:"collapse", tableLayout:"fixed", minWidth:820 }}>
          <colgroup>
            <col style={{ width:118 }}/><col style={{ width:88 }}/><col style={{ width:88 }}/>
            <col style={{ width:"16%" }}/><col/><col style={{ width:95 }}/>
            <col style={{ width:108 }}/><col style={{ width:164 }}/>
          </colgroup>
          <thead>
            <tr style={{ background:"#f8f9fb", borderBottom:"2px solid #dde1e7" }}>
              {["Quote #","Date","Due date","Client","Description","Items","Status",""].map(h=>(
                <th key={h} style={{ padding:"7px 10px", textAlign:"left", fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#6b7280", fontWeight:600, whiteSpace:"nowrap" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length===0&&<tr><td colSpan={8} style={{ padding:28, textAlign:"center", color:"#9ca3af", fontSize:12 }}>No quotes found</td></tr>}
            {visible.map(qt=>(
              <tr key={qt.id} style={{ borderBottom:"1px solid #f0f2f5" }}
                onMouseEnter={e=>e.currentTarget.style.background="#fafafa"}
                onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                <td style={{ padding:"8px 10px", fontFamily:"monospace", fontWeight:700, color:"#1e3a5f", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{qt.id}</td>
                <td style={{ padding:"8px 10px", color:"#9ca3af", fontSize:12, whiteSpace:"nowrap" }}>{qt.date}</td>
                <td style={{ padding:"8px 10px", color:qt.dueDate?"#374151":"#d1d5db", fontSize:12, whiteSpace:"nowrap" }}>{qt.dueDate||"—"}</td>
                <td style={{ padding:"8px 10px", fontWeight:500, color:"#111", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{qt.client}</td>
                <td style={{ padding:"8px 10px", color:"#6b7280", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", fontSize:12 }}>{qt.desc}</td>
                <td style={{ padding:"8px 10px", whiteSpace:"nowrap", fontSize:12, color:"#374151" }}>
                  {qt.items.length} item{qt.items.length!==1?"s":""}
                  {qt.items.some(x=>x.combineWith!=="None")&&<span style={{ fontSize:10, fontWeight:600, color:"#92400e", background:"#fef3c7", border:"1px solid #fcd34d", padding:"0 4px", borderRadius:2, marginLeft:4 }}>bundle</span>}
                </td>
                <td style={{ padding:"8px 10px" }}><Badge s={qt.status}/></td>
                <td style={{ padding:"6px 8px" }}>
                  <div style={{ display:"flex", gap:3 }}>
                    <Btn onClick={()=>onView(qt)} bg="#eff6ff" col="#1d4ed8" small>View</Btn>
                    {(role==="Salesperson"||role==="Admin")&&qt.status==="Draft"&&<Btn onClick={()=>onEdit(qt)} small>Edit</Btn>}
                    {(role==="Salesperson"||role==="Admin")&&<Btn onClick={()=>onDupe(qt)} small>Copy</Btn>}
                    {!["Approved","Declined"].includes(qt.status)&&<Btn onClick={()=>onAdv(qt.id,1)} bg="#d1fae5" col="#065f46" small>▶</Btn>}
                    {role==="Admin"&&<Btn onClick={()=>setCDel(qt)} danger small>✕</Btn>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {role!=="Admin"&&<div style={{ fontSize:11, color:"#c4c9d4", marginTop:6 }}>Switch to Admin role to delete quotes.</div>}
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

  // Auto-save: whenever ed changes, upsert to quotes if client is filled
  useEffect(() => {
    if (view!=="form") return;
    if (!ed.client) return;
    const t = setTimeout(()=>{
      setQuotes(p=>{
        const i=p.findIndex(x=>x.id===ed.id);
        if(i>=0){const n=[...p];n[i]=ed;return n;}
        return [ed,...p];
      });
    }, 800);
    return ()=>clearTimeout(t);
  }, [ed, view]);

  const openNew  = ()  => { const b=blankQuote(); setEd(b); setIsEdit(false); setView("form"); };
  const openEdit = q   => { setEd({...q}); setIsEdit(true); setView("form"); };
  const openView = q   => { setCur(q); setView("detail"); };
  const openDupe = q   => { const d=dupeQuote(q); setEd(d); setIsEdit(false); setView("form"); };

  const saveAndSubmit = (submit=false) => {
    const next = { ...ed, status: submit?"Pending Estimate":ed.status };
    setQuotes(p=>{const i=p.findIndex(x=>x.id===next.id);if(i>=0){const n=[...p];n[i]=next;return n;}return[next,...p];});
    if (submit) setView("reg");
  };

  const adv = (id, dir) => {
    setQuotes(p=>p.map(q=>{
      if(q.id!==id) return q;
      const ni=Math.max(0,Math.min(QS_FLOW.length-1,QS_FLOW.indexOf(q.status)+dir));
      return {...q,status:QS_FLOW[ni]};
    }));
    if(cur?.id===id) setCur(p=>({...p,status:QS_FLOW[Math.max(0,Math.min(QS_FLOW.length-1,QS_FLOW.indexOf(p.status)+dir))]}));
  };

  const delQ = (id) => { setQuotes(p=>p.filter(q=>q.id!==id)); if(cur?.id===id) setView("reg"); };

  const updatePricing = (id, pri) => {
    setQuotes(p=>p.map(q=>q.id===id?{...q,pricing:pri}:q));
    if(cur?.id===id) setCur(p=>({...p,pricing:pri}));
  };

  return (
    <div style={S.page}>
      <style>{`
        *{box-sizing:border-box}
        ::-webkit-scrollbar{width:4px;height:4px}::-webkit-scrollbar-thumb{background:#d1d5db;border-radius:2px}
        input[type=number]::-webkit-inner-spin-button{opacity:.4}
        input[type=date]::-webkit-calendar-picker-indicator{opacity:.4;cursor:pointer}
        [contenteditable]:empty:before{content:attr(data-ph);color:#d1d5db}
        textarea,input{font-family:inherit}
        @media print{nav,button{display:none!important}}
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

      {view==="reg"    && <Register quotes={quotes} role={role} onNew={openNew} onView={openView} onEdit={openEdit} onAdv={adv} onDelete={delQ} onDupe={openDupe} onExportAll={()=>exportAllCSV(quotes)}/>}
      {view==="form"   && <QuoteForm d={ed} setD={setEd} onSaveAndSubmit={saveAndSubmit} onCancel={()=>setView("reg")} isEdit={isEdit} role={role}/>}
      {view==="detail" && cur && <QuoteDetail q={cur} role={role} onBack={()=>setView("reg")} onEdit={()=>openEdit(cur)} onAdv={(dir)=>adv(cur.id,dir)} onExport={()=>exportQuoteCSV(cur)} onPricingChange={pri=>updatePricing(cur.id,pri)}/>}
    </div>
  );
}
