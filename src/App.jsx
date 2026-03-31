import { useState, useMemo, useRef, useEffect } from "react";

// ─────────────────────────────────────────────
// CONSTANTS
// ─────────────────────────────────────────────
const QS_FLOW  = ["Draft","Pending Estimate","In Progress","Quoted","Approved","Declined"];
const QS_COLOR = {"Draft":"#6b7280","Pending Estimate":"#2563eb","In Progress":"#d97706","Quoted":"#7c3aed","Approved":"#059669","Declined":"#dc2626"};
const QS_BG    = {"Draft":"#f3f4f6","Pending Estimate":"#dbeafe","In Progress":"#fef3c7","Quoted":"#ede9fe","Approved":"#d1fae5","Declined":"#fee2e2"};
const ROLES    = ["Salesperson","Estimator","Admin"];

// Dropdown lists — editable by Admin in Settings
const INIT_LISTS = {
  envFlat:    ["#9 (3.875 x 8.875)","#10 (4.125 x 9.5)","#5.75 x 9\"","#5.75 x 9.5\"","#6 x 9\"","#6 x 9.5\"","#6.5 x 9.5\"","#A6 (4.75 x 6.5)","#A7 (5.25 x 7.25)","#A2 (4.375 x 5.75)","#4.25 x 6.25","#5 x 6.5","#3.875 x 7.5","#9 x 12","#10 x 13"],
  nonEnvFlat: ["2 x 3.5","3 x 4","3.5 x 8.5","4 x 4","4 x 6","4.25 x 5.5","4.25 x 6.25","4.75 x 6.5","5 x 5","5 x 6.5","5 x 7","5 x 8.5","5.5 x 8.5","5.5 x 8.75","5.5 x 11","5.875 x 9","5.875 x 9.5","6 x 6","6 x 9","6 x 9.5","6 x 12","6.25 x 9.5","6.5 x 9.5","7 x 8.5","7 x 10","8 x 10","8 x 14","8.5 x 11","8.5 x 11.25","8.5 x 13.5","8.5 x 14","8.5 x 14.25","8.5 x 17","9 x 12","11 x 17","12 x 18","14 x 20","18 x 24"],
  envFin:     ["Closed Face","Window","2 x 3.5","3.5 x 6.25","3.67 x 8.5","3.75 x 7.75","3.75 x 8.5","4.125 x 9.5","4.25 x 6.25","4.75 x 6.5","5 x 6.5","5.875 x 9.5","6 x 9.5"],
  nonEnvFin:  ["2 x 3.5","3 x 4","3.5 x 8.5","4.25 x 6.25","5 x 5","5 x 7","5 x 7.5","5.5 x 8.5","5.5 x 11","6 x 6","6 x 9","6 x 9.5","6 x 12","7 x 10","8 x 10","8 x 14","8.25 x 10.25","8.5 x 11","8.5 x 14","9 x 12","11 x 17","11 x 17.25"],
  stocks:     ["8pt C1S","8pt C2S","10pt C1S","10pt C2S","12pt C2S","14pt C2S","24lb White Wove","60lb House Text","60lb House Matte Text","60lb House Silk Text","60lb Lynx Opaque Text","60lb Rolland Opaque Text","60lb Offset","60lb Cream Text","70lb House Offset Text","70lb House Matte Text","70lb House Silk Text","70lb House Gloss Text","70lb Soperset Text","70lb Husky Text","70lb Lynx Opaque Text","70lb Rolland Opaque Text","80lb House Offset Text","80lb House Matte Text","80lb House Silk Text","80lb House Gloss Text","80lb Soperset Text","80lb Husky Text","80lb Lynx Opaque Text","80lb Rolland Opaque Text","100lb House Offset Text","100lb House Matte Text","100lb House Silk Text","100lb House Gloss Text","100lb Lynx Opaque Text","115lb House Matte Text","115lb House Silk Text","115lb House Gloss Text","80lb House Offset Cover","80lb House Matte Cover","80lb House Silk Cover","80lb House Gloss Cover","100lb House Offset Cover","100lb House Matte Cover","100lb House Silk Cover","100lb House Gloss Cover"],
  inks:       ["1 Over 0","1 Over 1","2 Over 0","2 Over 1","2 Over 2","2 Over 3","3 Over 0","3 Over 1","3 Over 2","3 Over 3","4 Over 0","4 Over 1","4 Over 4","5 Over 0","5 Over 1","5 Over 2","5 Over 5","6 Over 0","6 Over 1","6 Over 6","VPOD"],
  coatings:   ["No","Gloss AQ","Matte AQ","Silk AQ","Spot AQ"],
  envFins:    ["Convert","Jet Print","Flexo","Blank"],
  nonEnvFins: ["Trim","Fold - Right Angle","Fold - Roll Fold","Fold - Z Fold","Fold - Gate Fold","Press Perf","Die score","Die perf","Diecut round corners","Diecut","Kiss cut","Pad","Band in 25's","Shrinkwrap in 25's","Laminate - Gloss","Laminate - Matte/Silk","Laminate - Soft Touch Matte/Silk","VPOD"],
};

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────
let _qseq = 3, _iseq = 100, _dlseq = 0;
const newQId  = () => `Q-${new Date().getFullYear()}-${String(_qseq++).padStart(3,"0")}`;
const newIId  = () => `i${++_iseq}`;
const newDlId = () => `dl${++_dlseq}`;
const fmtQty  = (r) => { const n=parseInt(String(r).replace(/[^0-9]/g,""),10); return isNaN(n)?"":n.toLocaleString("en-CA"); };
const rawQty  = (s) => parseInt(String(s).replace(/[^0-9]/g,""),10)||0;
const fmtCad  = (v) => { const n=parseFloat(v); return isNaN(n)?"—":`$${n.toLocaleString("en-CA",{minimumFractionDigits:2,maximumFractionDigits:2})}`; };

// Pricing lives inside each item
const blankItemPricing = () => ({ basePrice:"", additionalAmt:"", estimatorNotes:"" });
const blankItem  = () => ({ id:newIId(), name:"", productType:"Non-Envelope", flatSize:"", finishSize:"", stock:"", ink:"", bleed:"Yes", coating:"No", finish1:"", finish2:"", finish3:"", qtys:Array(8).fill(""), combineWith:"None", pricing:blankItemPricing() });
const blankQuote = () => ({ id:newQId(), date:new Date().toISOString().slice(0,10), dueDate:"", client:"", sales:"", desc:"", notes:"", status:"Draft", items:[blankItem()], version:1, parentId:null, rootId:null });
const dupeQuote   = (q) => ({ ...q, id:newQId(), date:new Date().toISOString().slice(0,10), dueDate:"", status:"Draft", version:1, parentId:null, rootId:null, items:q.items.map(it=>({...it,id:newIId(),qtys:Array(8).fill(""),pricing:blankItemPricing()})) });
// versionQuote: copies specs, clears pricing, links to parent version chain
const versionQuote = (q) => ({ ...q, id:newQId(), date:new Date().toISOString().slice(0,10), dueDate:"", status:"Draft", version:(q.version||1)+1, parentId:q.id, rootId:q.rootId||q.id, items:q.items.map(it=>({...it,id:newIId(),pricing:blankItemPricing()})) });
// helpers
const getVersionFamily = (quotes, q) => { const root=q.rootId||q.id; return quotes.filter(x=>(x.rootId||x.id)===root||(x.id===root)).sort((a,b)=>(a.version||1)-(b.version||1)); };

// ─────────────────────────────────────────────
// DEMO DATA
// ─────────────────────────────────────────────
const DEMO = [
  { id:"Q-2024-001", date:"2024-01-08", dueDate:"2024-01-25", client:"Blue North Strategies", sales:"J. Smith", desc:"DBFB 082 – DM Package", notes:"3 qty options needed. Budget ~$12K.", status:"In Progress", version:1, parentId:null, rootId:null,
    items:[
      { id:"i1", name:"OE #10 Window", productType:"Envelope",     flatSize:"#10 (4.125 x 9.5)", finishSize:"Window",     stock:"60lb Offset",     ink:"4 Over 0", bleed:"Yes", coating:"No", finish1:"Convert",           finish2:"", finish3:"", qtys:["46500","5000","","","","","",""], combineWith:"None", pricing:{ basePrice:"2400", additionalAmt:"", estimatorNotes:"Maverick converting quote #881." } },
      { id:"i2", name:"Letter 8.5x14", productType:"Non-Envelope", flatSize:"8.5 x 14",          finishSize:"8.5 x 14",   stock:"60lb House Text", ink:"4 Over 1", bleed:"Yes", coating:"No", finish1:"Trim",              finish2:"", finish3:"", qtys:["52000","14000","5000","","","","",""], combineWith:"None", pricing:{ basePrice:"3100", additionalAmt:"", estimatorNotes:"" } },
      { id:"i3", name:"Card 6.25x3.5", productType:"Non-Envelope", flatSize:"6.25 x 7",          finishSize:"6 x 6",      stock:"60lb House Text", ink:"4 Over 1", bleed:"Yes", coating:"No", finish1:"Fold - Right Angle", finish2:"", finish3:"", qtys:["4500","","","","","","",""], combineWith:"i2",  pricing:{ basePrice:"800",  additionalAmt:"", estimatorNotes:"Ganged with B — shared press form." } },
      { id:"i4", name:"BRE #9",        productType:"Envelope",     flatSize:"#9 (3.875 x 8.875)",finishSize:"Closed Face", stock:"24lb White Wove", ink:"1 Over 0", bleed:"No",  coating:"No", finish1:"Jet Print",         finish2:"", finish3:"", qtys:["50500","","","","","","",""], combineWith:"None", pricing:{ basePrice:"1200", additionalAmt:"", estimatorNotes:"" } },
    ]
  },
  { id:"Q-2024-002", date:"2024-01-12", dueDate:"2024-02-05", client:"Maple Leaf Foods", sales:"A. Brown", desc:"Newsletter – Spring Edition", notes:"", status:"Quoted", version:1, parentId:null, rootId:null,
    items:[
      { id:"i5", name:"Newsletter 4pp", productType:"Non-Envelope", flatSize:"8.5 x 11", finishSize:"8.5 x 11", stock:"80lb House Gloss Text", ink:"4 Over 4", bleed:"Yes", coating:"Gloss AQ", finish1:"Fold - Right Angle", finish2:"", finish3:"", qtys:["5000","10000","","","","","",""], combineWith:"None", pricing:{ basePrice:"3200", additionalAmt:"150", estimatorNotes:"" } },
    ]
  },
];

// ─────────────────────────────────────────────
// CSV EXPORT
// ─────────────────────────────────────────────
// ─────────────────────────────────────────────
// EXCEL EXPORT — matches Client Summary format
// Uses ExcelJS loaded dynamically from cdnjs
// (npm install exceljs for Replit deploy)
// ─────────────────────────────────────────────
let _excelJS = null;
async function loadExcelJS() {
  if (_excelJS) return _excelJS;
  if (window.ExcelJS) { _excelJS = window.ExcelJS; return _excelJS; }
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.3.0/exceljs.min.js";
    s.onload = () => { _excelJS = window.ExcelJS; resolve(_excelJS); };
    s.onerror = () => reject(new Error("ExcelJS failed to load"));
    document.head.appendChild(s);
  });
}

const XC = {
  headerBg:"FF333333", headerFg:"FFFFFFFF",
  label:"FF333333",    stripeLabelBg:"FFF5F5F5",
  dataBg:"FFF2F7FB",   yellowBg:"FFFFF2CC",
  blueFg:"FF0000FF",   greenFg:"FF00B050",
  grayFg:"FF666666",   sepBg:"FFE0E0E0",
};

function xCell(cell, {bold=false,color=XC.label,bg=null,align="left",size=10,numFmt=null}={}) {
  cell.font = { name:"Arial", size, bold, color:{ argb:color } };
  cell.alignment = { vertical:"middle", horizontal:align, wrapText:false };
  if (bg) cell.fill = { type:"pattern", pattern:"solid", fgColor:{ argb:bg } };
  if (numFmt) cell.numFmt = numFmt;
}

async function exportQuoteXLSX(q) {
  let EJS;
  try { EJS = await loadExcelJS(); }
  catch(e) { alert("Excel library failed to load. Check your connection and try again."); return; }

  const items = q.items;
  const n     = items.length;
  const COLS  = ['B','C','D','E','F','G','H','I'].slice(0,n);
  const COL   = (i) => String.fromCharCode(66+i); // B=0, C=1, ...

  const wb = new EJS.Workbook();
  wb.creator = "Commerce Press";
  wb.created = new Date();
  const ws = wb.addWorksheet("Client Summary");

  // ── Column widths matching V4 exactly ──
  ws.getColumn('A').width = 16.86;
  for (let i=0; i<n; i++) ws.getColumn(COL(i)).width = 19.53;

  // ── Style helpers ──
  const font = (bold=false, color='FF333333', size=9) => ({
    name:'Arial', size, bold, color:{argb:color}
  });
  const fill = (argb) => argb ? {type:'pattern',pattern:'solid',fgColor:{argb}} : undefined;
  const aln  = (horizontal='left', vertical='middle') => ({horizontal, vertical});
  const bdr  = ({l,r,t,b}={}) => {
    const s = (style) => style ? {style} : {};
    return { left:s(l), right:s(r), top:s(t), bottom:s(b) };
  };

  const sc = (addr, val, opts={}) => {
    const c = ws.getCell(addr);
    c.value = val;
    c.font  = font(opts.bold, opts.color||'FF333333', opts.size||9);
    c.alignment = aln(opts.h||'left');
    if (opts.bg)    c.fill    = fill(opts.bg);
    if (opts.bdr)   c.border  = bdr(opts.bdr);
    if (opts.numFmt) c.numFmt = opts.numFmt;
  };

  // ── Row heights matching V4 ──
  const setH = (row, h) => { ws.getRow(row).height = h; };
  setH(1,15.75); setH(2,14.25); setH(3,14.25); setH(4,14.25);
  setH(5,14.25); setH(6,14.25); setH(7,13.8);  setH(8,13.8);
  setH(9,13.8);  setH(10,13.8); setH(21,5.0);   setH(30,5.0);

  // ── ROWS 1-7: Quote header ──
  sc('A1','CLIENT SUMMARY', {bold:true,size:12});

  sc('A2','Quote #',    {bold:true,h:'right'});
  sc('B2', q.id);

  sc('A3','Client',     {bold:true,h:'right',bdr:{t:'hair'}});
  sc('B3', q.client,    {bdr:{t:'hair'}});

  sc('A4','Job Description',{bold:true,h:'right',bdr:{t:'hair'}});
  sc('B4', q.desc,      {bdr:{t:'hair'}});

  sc('A5','Due Date',   {bold:true,h:'right',bdr:{t:'hair'}});
  sc('B5', q.dueDate,   {bdr:{t:'hair'}});

  sc('A6','# of Items', {bold:true,h:'right',bdr:{t:'hair',b:'hair'}});
  sc('B6', n,           {bold:true,color:'FF00B050',bdr:{t:'hair',b:'hair'}});

  sc('A7','Creation Date',{bold:true,h:'right',bdr:{b:'thin'}});
  sc('B7', q.date,      {color:'FF666666',bdr:{b:'thin'}});
  // thin bottom across all item columns
  for (let i=0; i<n; i++) ws.getCell(`${COL(i)}7`).border = bdr({b:'thin'});

  // ── ROW 8: Item column headers ──
  ws.getCell('A8').fill = fill('FF333333');
  ws.getCell('A8').border = bdr({r:'thin'});
  for (let i=0; i<n; i++) {
    sc(`${COL(i)}8`, `Item ${i+1}`, {
      bold:true, color:'FFFFFFFF', bg:'FF333333', h:'center',
      bdr: i>0 ? {l:'hair'} : {}
    });
  }

  // ── SPEC ROWS 9-20 ──
  // [row, label, getter, labelBg, dataBg, labelRightBorder, dataLeftBorder, dataBold]
  const specRows = [
    [9,  'Product Type', it=>it.productType,                                    'FFFFFFFF','FFFFFFFF',true, 'thin', true ],
    [10, 'Combine With', (it,all)=>it.combineWith!=='None'?(all.find(x=>x.id===it.combineWith)?.name||it.combineWith):'None','FFFFF2CC','FFFFF2CC',false,'thin', true ],
    [11, 'Project Name', it=>it.name,                                           'FFF5F5F5','FFF2F7FB',true, 'hair', false],
    [12, 'Flat Size',    it=>it.flatSize,                                       null,      null,      true, 'hair', false],
    [13, 'Finish Size',  it=>it.finishSize,                                     'FFF5F5F5','FFF2F7FB',true, 'hair', false],
    [14, 'Stock',        it=>it.stock,                                          null,      null,      true, 'hair', false],
    [15, 'Ink',          it=>it.ink,                                            'FFF5F5F5','FFF2F7FB',true, 'hair', false],
    [16, 'Bleed',        it=>it.bleed,                                          null,      null,      true, 'hair', false],
    [17, 'Coating',      it=>it.coating,                                        'FFF5F5F5','FFF2F7FB',true, 'hair', false],
    [18, 'Finish',       it=>it.finish1,                                        null,      null,      true, 'hair', false],
    [19, 'Finish 2',     it=>it.finish2||'',                                    null,      'FFFFFFFF',false,'thin', false],
    [20, 'Finish 3',     it=>it.finish3||'',                                    null,      'FFFFFFFF',false,'thin', false],
  ];

  for (const [row,label,getter,lbg,dbg,rBorder,dLeft,dataBold] of specRows) {
    const isCombine = label === 'Combine With';
    sc(`A${row}`, label, {
      bold:true, h:'right',
      bg: lbg,
      bdr: rBorder ? {r:'thin'} : {}
    });
    for (let i=0; i<n; i++) {
      sc(`${COL(i)}${row}`, getter(items[i], items), {
        bold: dataBold,
        color: isCombine ? 'FF0000FF' : 'FF000000',
        bg: dbg,
        h: 'center',
        bdr: i>0 ? {l:dLeft} : {}
      });
    }
  }

  // ── ROW 21: Separator ──
  ws.getCell('A21').fill = fill('FFE0E0E0');
  for (let i=0; i<n; i++) ws.getCell(`${COL(i)}21`).fill = fill('FFE0E0E0');

  // ── QTY ROWS 22-29 ──
  for (let qi=0; qi<8; qi++) {
    const row    = 22 + qi;
    const stripe = qi % 2 === 0;
    sc(`A${row}`, `Qty ${qi+1}`, {
      bold:true, h:'right',
      bg: stripe ? 'FFF5F5F5' : null,
      bdr: {r:'thin'}
    });
    for (let i=0; i<n; i++) {
      const raw = parseInt(String(items[i].qtys?.[qi]||'').replace(/[^0-9]/g,''),10);
      const c = ws.getCell(`${COL(i)}${row}`);
      c.value = raw || null;
      c.font  = font(false,'FF333333',9);
      c.alignment = aln('center');
      c.numFmt = '#,##0';
      if (stripe) c.fill = fill('FFF2F7FB');
      if (i>0) c.border = bdr({l:'hair'});
    }
  }

  // ── ROW 30: Separator ──
  ws.getCell('A30').fill = fill('FFE0E0E0');
  for (let i=0; i<n; i++) ws.getCell(`${COL(i)}30`).fill = fill('FFE0E0E0');

  // ── PRICING ROWS 31-34 ──
  const priRows = [
    [31, 'Base Price', it=>parseFloat(it.pricing?.basePrice)||null,              true,  'FFF5F5F5','FFF5F5F5', null],
    [32, 'Additional', it=>parseFloat(it.pricing?.additionalAmt)||null,          false, null,       null,       null],
    [33, 'Total',      it=>{const b=parseFloat(it.pricing?.basePrice)||0;const a=parseFloat(it.pricing?.additionalAmt)||0;return(b+a)||null;}, true,'FFF5F5F5','FFF5F5F5',null],
    [34, 'Est. Notes', it=>it.pricing?.estimatorNotes||null,                     false, null,       null,       'thin'],
  ];

  for (const [row,label,getter,stripe,lbg,dbg,bb] of priRows) {
    sc(`A${row}`, label, {
      bold:true, h:'right',
      bg: lbg,
      bdr: bb ? {r:'thin',b:bb} : {r:'thin'}
    });
    for (let i=0; i<n; i++) {
      const val = getter(items[i]);
      const isCurrency = typeof val === 'number';
      const c = ws.getCell(`${COL(i)}${row}`);
      c.value = val;
      c.font  = font(false, isCurrency ? 'FF666666' : 'FF333333', 9);
      c.alignment = aln(isCurrency ? 'center' : 'left');
      if (isCurrency) c.numFmt = '"$"#,##0.00';
      if (dbg) c.fill = fill(dbg);
      const borderOpts = {};
      if (i>0) borderOpts.l = 'hair';
      if (bb)  borderOpts.b = bb;
      if (Object.keys(borderOpts).length) c.border = bdr(borderOpts);
    }
  }

  // ── DOWNLOAD ──
  const buf  = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  const url  = URL.createObjectURL(blob);
  const a    = Object.assign(document.createElement('a'), {href:url, download:`${q.id} – ${q.client}.xlsx`});
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}


async function exportAllXLSX(quotes) {
  let EJS;
  try { EJS = await loadExcelJS(); }
  catch(e) { alert("Excel library failed to load. Check your connection and try again."); return; }

  const wb  = new EJS.Workbook();
  wb.creator = "Commerce Press";
  const ws  = wb.addWorksheet("All Quotes");

  ws.columns = [
    {header:"Quote #",      key:"id",     width:14},
    {header:"Date",         key:"date",   width:12},
    {header:"Due Date",     key:"due",    width:12},
    {header:"Client",       key:"client", width:28},
    {header:"Salesperson",  key:"sales",  width:14},
    {header:"Description",  key:"desc",   width:36},
    {header:"Status",       key:"status", width:18},
    {header:"# Items",      key:"items",  width:9},
  ];

  // Style header row
  const hdr = ws.getRow(1);
  hdr.height = 14.25;
  hdr.eachCell(c => {
    xCell(c, {bold:true, color:XC.headerFg, bg:XC.headerBg, align:"center"});
  });

  // Data rows
  quotes.forEach((q,idx) => {
    const stripe = idx%2===0;
    const row = ws.addRow({
      id:q.id, date:q.date, due:q.dueDate||"", client:q.client,
      sales:q.sales, desc:q.desc, status:q.status, items:q.items.length,
    });
    row.height = 14.25;
    row.eachCell(c => xCell(c, {bg: stripe ? XC.dataBg : null}));
    // Quote # in monospace feel — just bold
    xCell(row.getCell(1), {bold:true, color:XC.headerBg, bg: stripe ? XC.dataBg : null});
  });

  const buf  = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
  const url  = URL.createObjectURL(blob);
  const dt   = new Date().toISOString().slice(0,10);
  const a    = Object.assign(document.createElement("a"), {href:url, download:`Commerce_Press_Quotes_${dt}.xlsx`});
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ─────────────────────────────────────────────
// STYLES
// ─────────────────────────────────────────────
const S = {
  page:   { background:"#f4f5f7", minHeight:"100vh", fontFamily:"system-ui,sans-serif", fontSize:13, color:"#1a1a2e" },
  nav:    { background:"#1e3a5f", padding:"0 20px", height:44, display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0, zIndex:100 },
  card:   { background:"#fff", border:"1px solid #dde1e7", borderRadius:6, marginBottom:10, overflow:"hidden" },
  slbl:   { fontSize:10, textTransform:"uppercase", letterSpacing:".09em", color:"#6b7280", fontWeight:600, padding:"8px 14px", borderBottom:"1px solid #e5e7eb", background:"#f8f9fb", display:"block" },
  th:     { background:"#f8f9fb", border:"1px solid #dde1e7", padding:0, fontSize:11, fontWeight:600, color:"#1e3a5f", textAlign:"center", whiteSpace:"nowrap" },
  thRow:  { textAlign:"left", background:"#f0f4f8", color:"#4b5563", fontSize:10, textTransform:"uppercase", letterSpacing:".07em", fontWeight:600, padding:"4px 8px", whiteSpace:"nowrap", width:106, border:"1px solid #dde1e7" },
  td:     { border:"1px solid #e5e7eb", padding:"2px 3px", verticalAlign:"middle" },
  tdRow:  { background:"#f8f9fb", fontSize:11, color:"#4b5563", fontWeight:500, padding:"3px 8px", whiteSpace:"nowrap", border:"1px solid #e5e7eb", verticalAlign:"middle" },
  tdQty:  { background:"#f9fafb", padding:0, border:"1px solid #e5e7eb", verticalAlign:"middle" },
  tdQtyH: { background:"#eef2ff", fontSize:11, color:"#3730a3", fontWeight:600, padding:"5px 10px", whiteSpace:"nowrap", border:"1px solid #e5e7eb" },
  tdPriH: { background:"#f0fdf4", fontSize:11, color:"#166534", fontWeight:600, padding:"5px 10px", whiteSpace:"nowrap", border:"1px solid #e5e7eb", verticalAlign:"top" },
  tdPri:  { background:"#f9fafb", border:"1px solid #e5e7eb", padding:"4px 6px", verticalAlign:"top" },
  inp:    { border:"none", outline:"none", boxShadow:"none", WebkitAppearance:"none", appearance:"none", background:"transparent", padding:"2px 4px", fontSize:11, width:"100%", color:"#1a1a2e", fontFamily:"inherit", borderRadius:0 },
  hInp:   { border:"none", outline:"none", boxShadow:"none", WebkitAppearance:"none", appearance:"none", background:"transparent", padding:0, fontSize:12, width:"100%", color:"#1a1a2e", fontFamily:"inherit" },
  selBase:{ border:"none", outline:"none", boxShadow:"none", WebkitAppearance:"none", appearance:"none", background:"transparent", padding:"2px 18px 2px 4px", fontSize:11, width:"100%", color:"#1a1a2e", fontFamily:"inherit", borderRadius:0, cursor:"pointer", backgroundImage:"url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6'%3E%3Cpath d='M0 0l5 6 5-6z' fill='%239ca3af'/%3E%3C/svg%3E\")", backgroundRepeat:"no-repeat", backgroundPosition:"right 4px center" },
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

function Combo({ value, onChange, options, placeholder="", tabIndex=-1 }) {
  const id = useRef(newDlId()).current;
  return (
    <>
      <input list={id} value={value||""} onChange={e=>onChange(e.target.value)}
        placeholder={placeholder} tabIndex={tabIndex} style={S.inp}/>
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
// QTY INPUT — plain input, formats on blur
// tabIndex=-1 so container handles all navigation
// ─────────────────────────────────────────────
function QtyInput({ value, onChange }) {
  const [raw, setRaw] = useState(value ? fmtQty(value) : "");
  useEffect(()=>{ setRaw(value ? fmtQty(value) : ""); }, [value]);

  return (
    <input
      type="text" inputMode="numeric"
      tabIndex={-1}
      value={raw}
      onChange={e=>setRaw(e.target.value.replace(/[^0-9]/g,""))}
      onFocus={e=>{ setRaw(value||""); setTimeout(()=>e.target.select(),0); }}
      onBlur={()=>{ const n=raw.replace(/[^0-9]/g,""); const f=n?Number(n).toLocaleString("en-CA"):""; setRaw(f); onChange(n); }}
      onKeyDown={e=>{ if(e.key==="Enter") e.currentTarget.blur(); }}
      placeholder="—"
      style={{ border:"none", outline:"none", boxShadow:"none", WebkitAppearance:"none", appearance:"none", background:"transparent", fontFamily:"monospace", fontSize:11, textAlign:"right", width:"100%", padding:"4px 8px", color:"#1a1a2e", display:"block" }}
    />
  );
}

// ─────────────────────────────────────────────
// ITEM GRID
// Tab navigation: intercepts at container level.
// Every interactive element has tabIndex={-1}.
// Tab/Shift+Tab moves DOWN/UP within same column.
// ─────────────────────────────────────────────
// pricingOnly=true: spec rows are read-only, ✕/+ hidden, pricing follows role
function ItemGrid({ items, onChange, onAddItem, onDeleteItem, readOnly=false, pricingOnly=false, role="Salesperson", lists }) {
  const [showExtra,  setShowExtra]  = useState(false);
  const [exFin,      setExFin]      = useState({});
  const [confirmDel, setConfirmDel] = useState(null);
  const tableRef = useRef(null);

  const specRO = readOnly || pricingOnly;
  const setItem    = (idx,f,v)  => !specRO && onChange(items.map((it,i)=>i===idx?{...it,[f]:v}:it));
  const setQty     = (idx,qi,v) => !specRO && onChange(items.map((it,i)=>{ if(i!==idx)return it; const q=[...it.qtys];q[qi]=v;return{...it,qtys:q}; }));
  const setPricing = (idx,pri)  => !readOnly && onChange(items.map((it,i)=>i===idx?{...it,pricing:pri}:it));
  const toggleFin  = (id)       => setExFin(p=>({...p,[id]:!p[id]}));

  // Container-level Tab handler — moves focus within same column
  const handleTableKeyDown = (e) => {
    if (e.key !== "Tab") return;
    const active = document.activeElement;
    if (!tableRef.current?.contains(active)) return;

    const cell = active.closest("td");
    if (!cell) return;
    const row  = cell.closest("tr");
    if (!row) return;

    const colIdx = Array.from(row.cells).indexOf(cell);
    if (colIdx < 1) return; // row-header column, let browser handle

    e.preventDefault();

    // Collect all rows in tbody that have a cell at this column index
    const tbody = tableRef.current.querySelector("tbody");
    if (!tbody) return;
    const allRows = Array.from(tbody.rows);
    const curRowIdx = allRows.indexOf(row);
    const direction = e.shiftKey ? -1 : 1;

    // Walk rows in direction until we find one with a focusable element at same colIdx
    for (let i = curRowIdx + direction; i >= 0 && i < allRows.length; i += direction) {
      const targetRow = allRows[i];
      if (colIdx >= targetRow.cells.length) continue;
      const targetCell = targetRow.cells[colIdx];
      const focusable = targetCell.querySelector("input, select, textarea, [contenteditable]");
      if (focusable) {
        focusable.focus();
        if (focusable.select) setTimeout(()=>focusable.select(), 0);
        return;
      }
    }
  };

  const bundleLeaders = new Set(items.filter(x=>x.combineWith!=="None").map(x=>x.combineWith));
  const colW = Math.max(118, Math.floor(540/Math.max(items.length,1)));
  const sel  = (extra={}) => ({...S.selBase,...extra,tabIndex:-1});

  const canEst = role==="Estimator"||role==="Admin";
  const canSal = role==="Salesperson"||role==="Admin";

  const ROCell = ({v,mono,muted}) => (
    <div style={{ padding:"3px 6px", fontSize:11, color:muted||!v?"#d1d5db":"#374151", fontFamily:mono?"monospace":"inherit", minHeight:22 }}>{v||"—"}</div>
  );

  const SPEC_ROWS = [
    { key:"name",  label:"Item name",
      edit:(it,idx)=><input style={{...S.inp,tabIndex:-1}} value={it.name} onChange={e=>setItem(idx,"name",e.target.value)} placeholder="e.g. OE, Letter…"/>,
      view:(it)=><ROCell v={it.name}/> },
    { key:"pt",    label:"Product type",
      edit:(it,idx)=><select style={sel()} value={it.productType} onChange={e=>setItem(idx,"productType",e.target.value)}><option>Non-Envelope</option><option>Envelope</option></select>,
      view:(it)=><ROCell v={it.productType}/> },
    { key:"flat",  label:"Flat size",
      edit:(it,idx)=><Combo value={it.flatSize}  onChange={v=>setItem(idx,"flatSize",v)}  options={it.productType==="Envelope"?lists.envFlat:lists.nonEnvFlat}/>,
      view:(it)=><ROCell v={it.flatSize}/> },
    { key:"finsz", label:"Finish size",
      edit:(it,idx)=><Combo value={it.finishSize} onChange={v=>setItem(idx,"finishSize",v)} options={it.productType==="Envelope"?lists.envFin:lists.nonEnvFin}/>,
      view:(it)=><ROCell v={it.finishSize}/> },
    { key:"stock", label:"Stock",
      edit:(it,idx)=><Combo value={it.stock} onChange={v=>setItem(idx,"stock",v)} options={lists.stocks}/>,
      view:(it)=><ROCell v={it.stock}/> },
    { key:"ink",   label:"Ink (F/B)",
      edit:(it,idx)=><Combo value={it.ink} onChange={v=>setItem(idx,"ink",v)} options={lists.inks}/>,
      view:(it)=><ROCell v={it.ink}/> },
    {
      key:"bc", label:"Bleed / Coating",
      edit:(it,idx)=>(
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1px 1fr" }}>
          <div>
            <div style={{ fontSize:9, color:"#9ca3af", textTransform:"uppercase", padding:"2px 4px 0" }}>Bleed</div>
            <select style={sel()} value={it.bleed} onChange={e=>setItem(idx,"bleed",e.target.value)}><option>Yes</option><option>No</option></select>
          </div>
          <div style={{ background:"#e5e7eb", margin:"2px 0" }}/>
          <div>
            <div style={{ fontSize:9, color:"#9ca3af", textTransform:"uppercase", padding:"2px 4px 0" }}>Coating</div>
            <Combo value={it.coating} onChange={v=>setItem(idx,"coating",v)} options={lists.coatings}/>
          </div>
        </div>
      ),
      view:(it)=>(
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1px 1fr" }}>
          <div><div style={{ fontSize:9, color:"#9ca3af", textTransform:"uppercase", padding:"2px 6px 0" }}>Bleed</div><ROCell v={it.bleed}/></div>
          <div style={{ background:"#e5e7eb", margin:"2px 0" }}/>
          <div><div style={{ fontSize:9, color:"#9ca3af", textTransform:"uppercase", padding:"2px 6px 0" }}>Coating</div><ROCell v={it.coating}/></div>
        </div>
      ),
    },
    {
      key:"finish", label:"Finish",
      edit:(it,idx)=>{
        const opts=it.productType==="Envelope"?lists.envFins:lists.nonEnvFins, exp=exFin[it.id];
        return (
          <div>
            <Combo value={it.finish1} onChange={v=>setItem(idx,"finish1",v)} options={opts}/>
            {exp && <>
              <Combo value={it.finish2} onChange={v=>setItem(idx,"finish2",v)} options={opts}/>
              <Combo value={it.finish3} onChange={v=>setItem(idx,"finish3",v)} options={opts}/>
            </>}
            <span onClick={()=>toggleFin(it.id)} style={{ fontSize:10, color:"#2563eb", cursor:"pointer", display:"block", marginTop:2, padding:"0 2px", opacity:.7 }}>{exp?"− fewer":"+ add finish"}</span>
          </div>
        );
      },
      view:(it)=><ROCell v={[it.finish1,it.finish2,it.finish3].filter(Boolean).join(", ")}/>,
    },
    {
      key:"comb", label:"Combine with", sublabel:"gang on same form",
      edit:(it,idx)=>{
        const isB=it.combineWith!=="None";
        return <select style={sel(isB?{color:"#92400e",background:"#fffbeb"}:{})} value={it.combineWith} onChange={e=>setItem(idx,"combineWith",e.target.value)}>
          <option value="None">None</option>
          {items.filter(x=>x.id!==it.id).map(x=>(
            <option key={x.id} value={x.id}>{String.fromCharCode(64+items.indexOf(x)+1)} — {x.name||"unnamed"}</option>
          ))}
        </select>;
      },
      view:(it)=><ROCell v={it.combineWith!=="None"?(items.find(x=>x.id===it.combineWith)?.name||""):"None"}/>,
    },
  ];

  return (
    <div style={{ padding:"10px 16px 4px", overflowX:"auto" }}>
      {confirmDel!==null && (
        <Confirm msg={`Remove item "${items[confirmDel]?.name||`Item ${confirmDel+1}`}"?`}
          onOk={()=>{onDeleteItem(confirmDel);setConfirmDel(null);}} onCancel={()=>setConfirmDel(null)}/>
      )}

      <table ref={tableRef} style={{ borderCollapse:"collapse", width:"100%", minWidth:520 }} onKeyDown={handleTableKeyDown}>
        <thead>
          <tr>
            <th style={S.thRow}>Spec</th>
            {items.map((it,idx)=>{
              const isB=it.combineWith!=="None", isL=bundleLeaders.has(it.id);
              const par=isB?(items.find(x=>x.id===it.combineWith)?.name||"item"):"";
              return (
                <th key={it.id} style={{ ...S.th, width:colW, position:"relative" }}>
                  <div style={{ padding:"5px 24px 5px 8px", display:"flex", flexDirection:"column", gap:2, alignItems:"center" }}>
                    <span style={{ fontFamily:"monospace", fontSize:14, fontWeight:700, color:"#1e3a5f" }}>{String.fromCharCode(64+idx+1)}</span>
                    <span style={{ fontSize:11, fontWeight:400, color:"#6b7280", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis", maxWidth:colW-32 }}>
                      {it.name||<span style={{ color:"#c4c9d4" }}>unnamed</span>}
                    </span>
                    {(isB||isL)&&<span style={{ fontSize:9, fontWeight:700, background:"#fef3c7", color:"#92400e", border:"1px solid #fcd34d", padding:"1px 4px", borderRadius:2 }}>{isB?`+${par.split(" ").slice(-1)[0]}`:"leader"}</span>}
                  </div>
                  {!specRO && items.length>1 && (
                    <button onClick={()=>setConfirmDel(idx)} title="Remove item"
                      style={{ position:"absolute", top:4, right:4, background:"none", border:"none", cursor:"pointer", color:"#d1d5db", fontSize:12, padding:2, lineHeight:1 }}
                      onMouseEnter={e=>e.target.style.color="#dc2626"} onMouseLeave={e=>e.target.style.color="#d1d5db"}>✕</button>
                  )}
                </th>
              );
            })}
            {!specRO && items.length<8 && (
              <th style={{ border:"1px dashed #d1d5db", background:"#fafafa", textAlign:"center", padding:4, width:42 }}>
                <button onClick={onAddItem} style={{ border:"1px dashed #d1d5db", background:"#fff", padding:"2px 9px", color:"#9ca3af", fontSize:17, cursor:"pointer", borderRadius:3, lineHeight:1 }}>+</button>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {/* Spec rows */}
          {SPEC_ROWS.map(row=>(
            <tr key={row.key}>
              <td style={S.tdRow}>
                <div>{row.label}</div>
                {row.sublabel&&<div style={{ fontSize:9, color:"#9ca3af", fontWeight:400, textTransform:"none", letterSpacing:0 }}>{row.sublabel}</div>}
              </td>
              {items.map((it,idx)=>(
                <td key={it.id} style={{ ...S.td, ...(row.key==="comb"&&it.combineWith!=="None"?{background:"#fffbeb"}:{}) }}>
                  {specRO ? row.view(it) : row.edit(it,idx)}
                </td>
              ))}
              {!specRO&&items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
            </tr>
          ))}

          {/* Qty rows */}
          {Array.from({length:showExtra?8:3},(_,qi)=>(
            <tr key={`qty${qi}`}>
              <td style={S.tdQtyH}>Qty {qi+1}</td>
              {items.map((it,idx)=>(
                <td key={it.id} style={S.tdQty}>
                  {readOnly
                    ? <div style={{ padding:"3px 8px", fontFamily:"monospace", fontSize:11, textAlign:"right", color:it.qtys[qi]?"#1a1a2e":"#d1d5db" }}>{it.qtys[qi]?fmtQty(it.qtys[qi]):"—"}</div>
                    : <QtyInput value={it.qtys[qi]} onChange={v=>setQty(idx,qi,v)}/>
                  }
                </td>
              ))}
              {!specRO&&items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
            </tr>
          ))}

          {/* Separator before pricing */}
          <tr>
            <td colSpan={items.length+2} style={{ padding:"4px 0", background:"#f4f5f7", borderTop:"2px solid #dde1e7", borderBottom:"1px solid #dde1e7" }}>
              <div style={{ paddingLeft:14, fontSize:10, textTransform:"uppercase", letterSpacing:".09em", color:"#166534", fontWeight:600 }}>Pricing per item</div>
            </td>
          </tr>

          {/* Base price row — estimator editable */}
          <tr>
            <td style={{ ...S.tdPriH }}>
              <div>Base price</div>
              <div style={{ fontSize:9, color:"#9ca3af", fontWeight:400, textTransform:"none", letterSpacing:0 }}>set by estimator</div>
            </td>
            {items.map((it,idx)=>{
              const p=it.pricing||{};
              return (
                <td key={it.id} style={S.tdPri}>
                  {readOnly||!canEst
                    ? <ROCell v={p.basePrice?fmtCad(p.basePrice):""} mono/>
                    : <div style={{ display:"flex", alignItems:"center", gap:2 }}>
                        <span style={{ color:"#9ca3af", fontSize:11 }}>$</span>
                        <input type="number" min={0} step="0.01" tabIndex={-1}
                          value={p.basePrice||""} onChange={e=>setPricing(idx,{...p,basePrice:e.target.value})}
                          placeholder="0.00"
                          style={{ ...S.inp, fontFamily:"monospace", textAlign:"right" }}/>
                      </div>
                  }
                </td>
              );
            })}
            {!specRO&&items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Additional amount row — salesperson editable */}
          <tr>
            <td style={{ ...S.tdPriH }}>
              <div>Additional</div>
              <div style={{ fontSize:9, color:"#9ca3af", fontWeight:400, textTransform:"none", letterSpacing:0 }}>salesperson, ≥ 0</div>
            </td>
            {items.map((it,idx)=>{
              const p=it.pricing||{};
              return (
                <td key={it.id} style={S.tdPri}>
                  {readOnly||!canSal
                    ? <ROCell v={p.additionalAmt?fmtCad(p.additionalAmt):""} mono/>
                    : <div style={{ display:"flex", alignItems:"center", gap:2 }}>
                        <span style={{ color:"#9ca3af", fontSize:11 }}>$</span>
                        <input type="number" min={0} step="0.01" tabIndex={-1}
                          value={p.additionalAmt||""}
                          onChange={e=>{ const n=parseFloat(e.target.value); if(isNaN(n)||n>=0) setPricing(idx,{...p,additionalAmt:e.target.value}); }}
                          placeholder="0.00"
                          style={{ ...S.inp, fontFamily:"monospace", textAlign:"right" }}/>
                      </div>
                  }
                </td>
              );
            })}
            {!specRO&&items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Total row — computed */}
          <tr>
            <td style={{ ...S.tdPriH, fontWeight:700 }}>Total</td>
            {items.map((it)=>{
              const p=it.pricing||{};
              const total=(parseFloat(p.basePrice)||0)+(parseFloat(p.additionalAmt)||0);
              return (
                <td key={it.id} style={{ ...S.tdPri, background:"#f0fdf4" }}>
                  <div style={{ fontFamily:"monospace", fontSize:12, fontWeight:700, color:total?"#166534":"#d1d5db", padding:"2px 4px", textAlign:"right" }}>
                    {total?fmtCad(total):"—"}
                  </div>
                </td>
              );
            })}
            {!specRO&&items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>

          {/* Estimator notes row */}
          <tr>
            <td style={{ ...S.tdPriH }}>
              <div>Est. notes</div>
              <div style={{ fontSize:9, color:"#9ca3af", fontWeight:400, textTransform:"none", letterSpacing:0 }}>estimator only</div>
            </td>
            {items.map((it,idx)=>{
              const p=it.pricing||{};
              return (
                <td key={it.id} style={{ ...S.tdPri, verticalAlign:"top" }}>
                  {readOnly||!canEst
                    ? <ROCell v={p.estimatorNotes}/>
                    : <textarea tabIndex={-1} value={p.estimatorNotes||""} rows={2}
                        onChange={e=>setPricing(idx,{...p,estimatorNotes:e.target.value})}
                        placeholder="Costing notes…"
                        style={{ ...S.inp, resize:"vertical", lineHeight:1.4, fontSize:10, minHeight:40 }}/>
                  }
                </td>
              );
            })}
            {!specRO&&items.length<8&&<td style={{ border:"1px dashed #d1d5db", background:"#fafafa" }}/>}
          </tr>
        </tbody>
      </table>

      <button onClick={()=>setShowExtra(p=>!p)} style={{ background:"none", border:"none", fontSize:11, color:"#9ca3af", cursor:"pointer", padding:"5px 0 8px", display:"block" }}>
        {showExtra?"− hide Qty 4–8":"+ show Qty 4–8"}
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────
// QUOTE FORM
// ─────────────────────────────────────────────
function QuoteForm({ d, setD, onNavigateBack, onSubmitForEstimating, role, lists }) {
  const [confirmSub,  setConfirmSub]  = useState(false);
  const [notesOpen,   setNotesOpen]   = useState(!!d.notes);
  const [limitToast,  setLimitToast]  = useState(false);

  const set        = (f,v) => setD(p=>({...p,[f]:v}));
  const addItem    = () => {
    if (d.items.length >= 8) { setLimitToast(true); setTimeout(()=>setLimitToast(false), 3000); return; }
    setD(p=>({...p,items:[...p.items,blankItem()]}));
  };
  const deleteItem = (idx) => setD(p=>({...p,items:p.items.filter((_,i)=>i!==idx).map(it=>it.combineWith===p.items[idx].id?{...it,combineWith:"None"}:it)}));

  return (
    <div style={{ padding:"14px 20px", maxWidth:1200 }}>
      {confirmSub&&<Confirm msg="Submit for estimating? Status will change to 'Pending Estimate'."
        onOk={()=>{setConfirmSub(false);onSubmitForEstimating();}} onCancel={()=>setConfirmSub(false)}/>}
      {limitToast&&<div style={{ position:"fixed", bottom:24, left:"50%", transform:"translateX(-50%)", background:"#1e3a5f", color:"#fff", padding:"8px 18px", borderRadius:6, fontSize:12, fontWeight:500, zIndex:3000, boxShadow:"0 2px 10px rgba(0,0,0,.2)" }}>Maximum 8 items per quote</div>}

      <div style={S.card}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1.6fr 1fr 132px", borderBottom:"1px solid #e5e7eb" }}>
          {[{l:"Client",f:"client",ph:"Client name"},{l:"Job description",f:"desc",ph:"e.g. Spring DM Package…"},{l:"Salesperson",f:"sales",ph:"Your name"}].map(({l,f,ph})=>(
            <div key={f} style={{ padding:"7px 12px", borderRight:"1px solid #e5e7eb" }}>
              <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#9ca3af", fontWeight:500, marginBottom:2 }}>{l}</div>
              <input style={S.hInp} value={d[f]} onChange={e=>set(f,e.target.value)} placeholder={ph}/>
            </div>
          ))}
          <div style={{ padding:"7px 12px" }}>
            <div style={{ fontSize:10, textTransform:"uppercase", letterSpacing:".08em", color:"#9ca3af", fontWeight:500, marginBottom:2 }}>Due date</div>
            <input style={S.hInp} type="date" value={d.dueDate} min={d.date} onChange={e=>set("dueDate",e.target.value)}/>
          </div>
        </div>
        <div>
          <button onClick={()=>setNotesOpen(p=>!p)} style={{ background:"none", border:"none", cursor:"pointer", fontSize:11, color:"#9ca3af", padding:"4px 12px", width:"100%", textAlign:"left", display:"flex", alignItems:"center", gap:4 }}>
            {notesOpen?"▾":"▸"} Notes
            {!notesOpen&&d.notes&&<span style={{ color:"#6b7280", marginLeft:4 }}>{d.notes.slice(0,100)}{d.notes.length>100?"…":""}</span>}
          </button>
          {notesOpen&&<div style={{ padding:"0 12px 8px" }}>
            <textarea value={d.notes} onChange={e=>set("notes",e.target.value)} rows={2}
              placeholder="Budget ceiling, special requests, context…"
              style={{ ...S.hInp, fontSize:12, lineHeight:1.5, resize:"vertical", width:"100%" }}/>
          </div>}
        </div>
      </div>

      <div style={S.card}>
        <ItemGrid items={d.items}
          onChange={items=>setD(p=>({...p,items}))}
          onAddItem={addItem} onDeleteItem={deleteItem} role={role} lists={lists}/>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// QUOTE DETAIL
// ─────────────────────────────────────────────
function VersionNav({ q, quotes, onSwitch, onVersion, role }) {
  const family = getVersionFamily(quotes, q);
  if (family.length <= 1 && !((role==="Salesperson"||role==="Admin") && !["Approved","Declined"].includes(q.status))) return null;
  const curIdx = family.findIndex(x=>x.id===q.id);
  const prev   = curIdx > 0 ? family[curIdx-1] : null;
  const next   = curIdx < family.length-1 ? family[curIdx+1] : null;
  return (
    <div style={{ background:"#fffbeb", border:"1px solid #fcd34d", borderRadius:6, padding:"7px 14px", marginBottom:10, display:"flex", alignItems:"center", justifyContent:"space-between", flexWrap:"wrap", gap:8 }}>
      <div style={{ display:"flex", alignItems:"center", gap:6, flexWrap:"wrap" }}>
        <span style={{ fontSize:11, color:"#92400e", fontWeight:600 }}>Version history</span>
        {family.map((fq,fi)=>(
          <button key={fq.id} onClick={()=>fq.id!==q.id&&onSwitch(fq)}
            style={{ padding:"2px 9px", borderRadius:3, fontSize:11, fontWeight:600, cursor:fq.id===q.id?"default":"pointer",
              background:fq.id===q.id?"#f59e0b":"#fff", color:fq.id===q.id?"#fff":"#92400e",
              border:`1px solid ${fq.id===q.id?"#f59e0b":"#fcd34d"}` }}>
            v{fq.version||1}
            <span style={{ fontWeight:400, marginLeft:4, opacity:.7 }}>{fq.status==="Draft"?"draft":fq.status==="Pending Estimate"?"pending":fq.status.toLowerCase()}</span>
          </button>
        ))}
      </div>
      {(role==="Salesperson"||role==="Admin")&&!["Approved","Declined"].includes(q.status)&&(
        <button onClick={onVersion}
          style={{ padding:"3px 10px", borderRadius:4, fontSize:11, fontWeight:600, cursor:"pointer", background:"#1e3a5f", color:"#fff", border:"none" }}>
          + New version
        </button>
      )}
    </div>
  );
}

function QuoteDetail({ q, quotes, onBack, onEdit, onAdv, role, onItemsChange, onVersionQuote, onSwitchVersion, lists }) {
  const idx    = QS_FLOW.indexOf(q.status);
  const canFwd = !["Approved","Declined"].includes(q.status)&&idx<QS_FLOW.length-1;
  const canBck = idx>0;
  const locked = !["Draft","Declined"].includes(q.status)&&role==="Salesperson";

  return (
    <div style={{ padding:"14px 20px", maxWidth:1200 }}>
      <Breadcrumb onBack={onBack} label={q.id}/>

      <VersionNav q={q} quotes={quotes} onSwitch={onSwitchVersion} onVersion={onVersionQuote} role={role}/>

      <div style={S.card}>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1.6fr 1fr 132px", borderBottom:"1px solid #e5e7eb" }}>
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
        {q.notes&&<div style={{ padding:"6px 12px", borderBottom:"1px solid #e5e7eb", fontSize:12, color:"#6b7280" }}>
          <span style={{ fontSize:10, color:"#9ca3af", textTransform:"uppercase", letterSpacing:".07em", marginRight:6 }}>Notes</span>{q.notes}
        </div>}
        <div style={{ padding:"5px 12px", background:"#f8f9fb", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <Btn onClick={()=>onAdv(-1)} disabled={!canBck} small>◀ Back</Btn>
            <Badge s={q.status}/>
            {q.version>1 && <span style={{ fontSize:10, fontWeight:700, background:"#fef3c7", color:"#92400e", border:"1px solid #fcd34d", padding:"1px 6px", borderRadius:3 }}>v{q.version}</span>}
            <Btn onClick={()=>onAdv(1)} disabled={!canFwd} bg="#d1fae5" col="#065f46" small>Fwd ▶</Btn>
            <span style={{ fontSize:11, color:"#9ca3af" }}>Created {q.date}</span>
          </div>
          <div style={{ display:"flex", gap:7, alignItems:"center" }}>
            <Btn onClick={()=>exportQuoteXLSX(q)}>↓ Export Excel</Btn>
            {!locked&&(role==="Salesperson"||role==="Admin")&&<Btn onClick={onEdit}>Edit quote</Btn>}
            {locked&&<span style={{ fontSize:11, color:"#9ca3af", fontStyle:"italic" }}>With estimator — read only</span>}
          </div>
        </div>
      </div>

      <div style={S.card}>
        <span style={S.slbl}>Items — {q.items.length}{q.version>1&&<span style={{ fontSize:10, fontWeight:400, color:"#9ca3af", marginLeft:8 }}>version {q.version}</span>}</span>
        <ItemGrid items={q.items} pricingOnly={true}
          onChange={onItemsChange}
          onAddItem={()=>{}} onDeleteItem={()=>{}} role={role} lists={lists}/>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// DROPDOWN SETTINGS (Admin only)
// ─────────────────────────────────────────────
const LIST_LABELS = {
  envFlat:    "Envelope flat sizes",
  nonEnvFlat: "Non-envelope flat sizes",
  envFin:     "Envelope finish sizes",
  nonEnvFin:  "Non-envelope finish sizes",
  stocks:     "Stock / Paper",
  inks:       "Ink options",
  coatings:   "Coatings",
  envFins:    "Envelope finishes",
  nonEnvFins: "Non-envelope finishes",
};

function DropdownSettings({ lists, setLists, onBack }) {
  const [active, setActive] = useState("stocks");
  const [newVal, setNewVal] = useState("");
  const newRef = useRef(null);

  const current = lists[active] || [];

  const addItem = () => {
    const v = newVal.trim();
    if (!v || current.includes(v)) return;
    setLists(p=>({...p,[active]:[...p[active],v]}));
    setNewVal("");
    newRef.current?.focus();
  };
  const removeItem = (idx) => setLists(p=>({...p,[active]:p[active].filter((_,i)=>i!==idx)}));
  const moveItem   = (idx, dir) => {
    const arr = [...current];
    const to  = idx+dir;
    if (to<0||to>=arr.length) return;
    [arr[idx],arr[to]] = [arr[to],arr[idx]];
    setLists(p=>({...p,[active]:arr}));
  };

  return (
    <div style={{ padding:"16px 20px", maxWidth:900 }}>
      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:14 }}>
        <button onClick={onBack} style={{ background:"none", border:"none", padding:0, cursor:"pointer", color:"#2563eb", fontSize:13, fontWeight:500 }}>← Quotes</button>
        <span style={{ color:"#d1d5db" }}>/</span>
        <span style={{ color:"#1e3a5f", fontWeight:700, fontSize:13 }}>Dropdown Settings</span>
        <span style={{ fontSize:11, color:"#9ca3af" }}>— Admin only</span>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"200px 1fr", gap:14 }}>
        {/* Left: list selector */}
        <div style={{ background:"#fff", border:"1px solid #dde1e7", borderRadius:6, overflow:"hidden" }}>
          {Object.entries(LIST_LABELS).map(([key,label])=>(
            <button key={key} onClick={()=>{ setActive(key); setNewVal(""); }}
              style={{ display:"block", width:"100%", textAlign:"left", padding:"9px 14px", fontSize:12, fontWeight:active===key?600:400,
                background:active===key?"#eff6ff":"transparent", color:active===key?"#1d4ed8":"#374151",
                border:"none", borderBottom:"1px solid #f0f2f5", cursor:"pointer",
                borderLeft:active===key?"3px solid #1d4ed8":"3px solid transparent" }}>
              {label}
              <span style={{ float:"right", color:"#9ca3af", fontWeight:400 }}>{lists[key]?.length}</span>
            </button>
          ))}
        </div>

        {/* Right: edit panel */}
        <div style={{ background:"#fff", border:"1px solid #dde1e7", borderRadius:6, overflow:"hidden" }}>
          <div style={{ padding:"10px 14px", borderBottom:"1px solid #e5e7eb", background:"#f8f9fb", display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <span style={{ fontSize:13, fontWeight:600, color:"#1e3a5f" }}>{LIST_LABELS[active]}</span>
            <span style={{ fontSize:11, color:"#9ca3af" }}>{current.length} items</span>
          </div>

          {/* Add new */}
          <div style={{ padding:"10px 14px", borderBottom:"1px solid #e5e7eb", display:"flex", gap:8 }}>
            <input ref={newRef} value={newVal} onChange={e=>setNewVal(e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&addItem()}
              placeholder="Add new option…"
              style={{ flex:1, border:"1px solid #dde1e7", borderRadius:4, padding:"5px 10px", fontSize:12, outline:"none", color:"#1a1a2e" }}/>
            <Btn onClick={addItem} bg="#1e3a5f" col="#fff">Add</Btn>
          </div>

          {/* List items */}
          <div style={{ maxHeight:460, overflowY:"auto" }}>
            {current.length===0&&<div style={{ padding:"20px 14px", color:"#9ca3af", fontSize:12, textAlign:"center" }}>No items — add one above</div>}
            {current.map((item,idx)=>(
              <div key={idx} style={{ display:"flex", alignItems:"center", gap:8, padding:"6px 14px", borderBottom:"1px solid #f0f2f5" }}
                onMouseEnter={e=>e.currentTarget.style.background="#fafafa"}
                onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
                <div style={{ display:"flex", flexDirection:"column", gap:1 }}>
                  <button onClick={()=>moveItem(idx,-1)} disabled={idx===0}
                    style={{ background:"none", border:"none", cursor:idx===0?"not-allowed":"pointer", color:idx===0?"#e5e7eb":"#9ca3af", fontSize:10, padding:0, lineHeight:1 }}>▲</button>
                  <button onClick={()=>moveItem(idx,1)} disabled={idx===current.length-1}
                    style={{ background:"none", border:"none", cursor:idx===current.length-1?"not-allowed":"pointer", color:idx===current.length-1?"#e5e7eb":"#9ca3af", fontSize:10, padding:0, lineHeight:1 }}>▼</button>
                </div>
                <span style={{ flex:1, fontSize:12, color:"#1a1a2e" }}>{item}</span>
                <button onClick={()=>removeItem(idx)}
                  style={{ background:"none", border:"none", cursor:"pointer", color:"#d1d5db", fontSize:14, padding:"0 4px", lineHeight:1 }}
                  onMouseEnter={e=>e.target.style.color="#dc2626"} onMouseLeave={e=>e.target.style.color="#d1d5db"}>✕</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// REGISTER
// ─────────────────────────────────────────────
// ── RegisterGrid: ONE grid container — header + all data rows are direct children.
// Column tracks computed ONCE, no per-row drift, perfect alignment guaranteed.
const REG_COLS = "120px 88px 88px minmax(0,15%) minmax(0,1fr) 76px 132px minmax(0,196px)";
const REG_HDRS = ["Quote #","Date","Due date","Client","Description","Items","Status",""];

function RegisterGrid({ quotes, role, CP, onView, onEdit, onDupe, onVersion, onAdv, setCDel }) {
  const [hov, setHov] = useState(null);

  // Base cell style — identical for header and data.
  // alignSelf omitted → grid default "stretch" so borderBottom is always at row bottom.
  // display:flex + alignItems:center centres content vertically inside the stretched cell.
  const cell = (extra={}) => ({
    padding: CP,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    display: "flex",
    alignItems: "center",
    minWidth: 0,
    ...extra,
  });

  const hdrCell = (extra={}) => cell({
    fontSize: 10,
    textTransform: "uppercase",
    letterSpacing: ".08em",
    color: "#6b7280",
    fontWeight: 600,
    background: "#f8f9fb",
    borderBottom: "2px solid #dde1e7",
    ...extra,
  });

  return (
    <div style={{ display:"grid", gridTemplateColumns:REG_COLS }}>

      {/* ── HEADER ROW — 8 cells, direct children of the grid ── */}
      {REG_HDRS.map(h => (
        <div key={h} style={hdrCell()}>{h}</div>
      ))}

      {/* ── EMPTY STATE — spans all 8 columns ── */}
      {quotes.length === 0 && (
        <div style={{ gridColumn:"1/-1", padding:"28px 16px", textAlign:"center", color:"#9ca3af", fontSize:12, borderBottom:"1px solid #f0f2f5" }}>
          No quotes found
        </div>
      )}

      {/* ── DATA ROWS — each cell is a direct grid child ── */}
      {quotes.map(qt => {
        const rowBg  = hov===qt.id ? "#fafafa" : "transparent";
        const border = { borderBottom:"1px solid #f0f2f5" };
        const enter  = () => setHov(qt.id);
        const leave  = () => setHov(null);

        return [
          /* Quote # */
          <div key={qt.id+"id"} style={cell({ ...border, background:rowBg, fontFamily:"monospace", fontWeight:700, color:"#1e3a5f" })} onMouseEnter={enter} onMouseLeave={leave}>
            {qt.id}
            {qt.version>1 && <span style={{ fontSize:9, fontWeight:700, background:"#fef3c7", color:"#92400e", border:"1px solid #fcd34d", padding:"0 4px", borderRadius:2, marginLeft:5, fontFamily:"system-ui" }}>v{qt.version}</span>}
          </div>,
          /* Date */
          <div key={qt.id+"dt"} style={cell({ ...border, background:rowBg, color:"#9ca3af", fontSize:12 })} onMouseEnter={enter} onMouseLeave={leave}>{qt.date}</div>,
          /* Due date */
          <div key={qt.id+"due"} style={cell({ ...border, background:rowBg, color:qt.dueDate?"#374151":"#d1d5db", fontSize:12 })} onMouseEnter={enter} onMouseLeave={leave}>{qt.dueDate||"—"}</div>,
          /* Client */
          <div key={qt.id+"cl"} style={cell({ ...border, background:rowBg, fontWeight:500, color:"#111" })} onMouseEnter={enter} onMouseLeave={leave}>{qt.client}</div>,
          /* Description */
          <div key={qt.id+"desc"} style={cell({ ...border, background:rowBg, color:"#6b7280", fontSize:12 })} onMouseEnter={enter} onMouseLeave={leave}>{qt.desc}</div>,
          /* Items */
          <div key={qt.id+"it"} style={cell({ ...border, background:rowBg, fontSize:12, color:"#374151" })} onMouseEnter={enter} onMouseLeave={leave}>
            {qt.items.length} item{qt.items.length!==1?"s":""}
            {qt.items.some(x=>x.combineWith!=="None") && <span style={{ fontSize:10, fontWeight:600, color:"#92400e", background:"#fef3c7", border:"1px solid #fcd34d", padding:"0 3px", borderRadius:2, marginLeft:4 }}>bundle</span>}
          </div>,
          /* Status */
          <div key={qt.id+"st"} style={cell({ ...border, background:rowBg })} onMouseEnter={enter} onMouseLeave={leave}>
            <Badge s={qt.status}/>
          </div>,
          /* Actions */
          <div key={qt.id+"ac"} style={{ padding:"5px 8px", borderBottom:"1px solid #f0f2f5", background:rowBg, display:"flex", gap:3, flexWrap:"nowrap", alignItems:"center", minWidth:0, overflow:"hidden" }} onMouseEnter={enter} onMouseLeave={leave}>
            <Btn onClick={()=>onView(qt)} bg="#eff6ff" col="#1d4ed8" small>View</Btn>
            {(role==="Salesperson"||role==="Admin")&&qt.status==="Draft"&&<Btn onClick={()=>onEdit(qt)} small>Edit</Btn>}
            {(role==="Salesperson"||role==="Admin")&&<Btn onClick={()=>onDupe(qt)} small title="Copy specs+qtys into a new unlinked quote">Dupe</Btn>}
            {(role==="Salesperson"||role==="Admin")&&!["Approved","Declined"].includes(qt.status)&&<Btn onClick={()=>onVersion(qt)} bg="#fef3c7" col="#92400e" small title="New revision — copies specs, clears pricing, links for comparison">Rev.</Btn>}
            {!["Approved","Declined"].includes(qt.status)&&<Btn onClick={()=>onAdv(qt.id,1)} bg="#d1fae5" col="#065f46" small>▶</Btn>}
            {role==="Admin"&&<Btn onClick={()=>setCDel(qt)} danger small>✕</Btn>}
          </div>,
        ];
      })}
    </div>
  );
}

function Register({ quotes, role, onNew, onView, onEdit, onAdv, onDelete, onDupe, onVersion, onExportAll, onClearData }) {
  const [filt, setFilt] = useState("All");
  const [q,    setQ]    = useState("");
  const [cDel, setCDel] = useState(null);

  const visible = useMemo(()=>quotes.filter(qt=>{
    if(filt!=="All"&&qt.status!==filt) return false;
    if(q&&![qt.id,qt.client,qt.desc].some(s=>s.toLowerCase().includes(q.toLowerCase()))) return false;
    return true;
  }),[quotes,filt,q]);

  const pending  = quotes.filter(x=>x.status==="Pending Estimate");
  const inProg   = quotes.filter(x=>x.status==="In Progress");
  const approved = quotes.filter(x=>x.status==="Approved");
  const active   = quotes.filter(x=>!["Approved","Declined"].includes(x.status));

  const CP = "8px 10px"; // cell padding — used by both header and data rows

  return (
    <div style={{ padding:"16px 20px" }}>
      {cDel&&<Confirm msg={`Delete ${cDel.id} for ${cDel.client}? Cannot be undone.`}
        onOk={()=>{onDelete(cDel.id);setCDel(null);}} onCancel={()=>setCDel(null)}/>}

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
          <Btn onClick={onExportAll}>↓ Export all Excel</Btn>
          {role==="Admin"&&<Btn onClick={onClearData} danger>Clear all data</Btn>}
          {(role==="Salesperson"||role==="Admin")&&<Btn onClick={onNew} bg="#1e3a5f" col="#fff">+ New quote</Btn>}
        </div>
      </div>

      {/* ── REGISTER TABLE — single grid, header+data share one track definition ── */}
      <div style={{ background:"#fff", border:"1px solid #dde1e7", borderRadius:6, overflow:"hidden" }}>
        <RegisterGrid quotes={visible} role={role} CP={CP}
          onView={onView} onEdit={onEdit} onDupe={onDupe} onVersion={onVersion}
          onAdv={onAdv} setCDel={setCDel}/>
      </div>
      <div style={{ marginTop:6, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
        <div style={{ fontSize:11, color:"#9ca3af" }}>💾 Quotes are saved automatically in this browser</div>
        {role!=="Admin"&&<div style={{ fontSize:11, color:"#c4c9d4" }}>Switch to Admin role to delete quotes or clear all data.</div>}
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// ROOT APP
// ─────────────────────────────────────────────
export default function App() {
  const [view,   setView]   = useState("reg");
  // Load quotes from localStorage on startup; fall back to DEMO if nothing saved
  const [quotes, setQuotes] = useState(() => {
    try {
      const saved = localStorage.getItem('cp_quotes');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch(e) { /* ignore parse errors */ }
    return DEMO;
  });
  const [ed,     setEd]     = useState(blankQuote());
  const [cur,    setCur]    = useState(null);
  const [role,   setRole]   = useState("Salesperson");
  const [lists,  setLists]  = useState(INIT_LISTS);

  const upsert = (q) => setQuotes(p=>{ const i=p.findIndex(x=>x.id===q.id); if(i>=0){const n=[...p];n[i]=q;return n;} return [q,...p]; });

  // Persist every quotes change to localStorage (debounced 500ms)
  useEffect(() => {
    const t = setTimeout(() => {
      try { localStorage.setItem('cp_quotes', JSON.stringify(quotes)); } catch(e) {}
    }, 500);
    return () => clearTimeout(t);
  }, [quotes]);

  // Admin: wipe localStorage and reset to empty
  const [confirmClear, setConfirmClear] = useState(false);
  const clearAllData = () => {
    try { localStorage.removeItem('cp_quotes'); } catch(e) {}
    setQuotes([]); setView('reg'); setCur(null);
    setConfirmClear(false);
  };

  const openNew  = ()  => { const b=blankQuote(); setEd(b); setView("form"); };
  const openEdit = q   => { setEd({...q}); setView("form"); };
  const openView = q   => { setCur(q); setView("detail"); };
  const openDupe    = q => { const d=dupeQuote(q); upsert(d); setEd(d); setView("form"); };
  const openVersion = q => { const v=versionQuote(q); upsert(v); setEd(v); setView("form"); };
  const switchVersion = q => { setCur(q); setView("detail"); };
  const backFromForm = () => { upsert(ed); setView("reg"); };

  const submitForEstimating = () => {
    const next={...ed,status:"Pending Estimate"};
    setEd(next); upsert(next); setView("reg");
  };

  // Auto-save while editing
  useEffect(()=>{
    if(view!=="form") return;
    const t=setTimeout(()=>upsert(ed),800);
    return()=>clearTimeout(t);
  },[ed,view]);

  const adv = (id,dir) => {
    setQuotes(p=>p.map(q=>{ if(q.id!==id)return q; const ni=Math.max(0,Math.min(QS_FLOW.length-1,QS_FLOW.indexOf(q.status)+dir)); return{...q,status:QS_FLOW[ni]}; }));
    if(cur?.id===id) setCur(p=>({...p,status:QS_FLOW[Math.max(0,Math.min(QS_FLOW.length-1,QS_FLOW.indexOf(p.status)+dir))]}));
  };

  const delQ = (id) => { setQuotes(p=>p.filter(q=>q.id!==id)); if(cur?.id===id) setView("reg"); };

  const updateItems = (id, items) => {
    setQuotes(p=>p.map(q=>q.id===id?{...q,items}:q));
    if(cur?.id===id) setCur(p=>({...p,items}));
  };

  return (
    <div style={S.page}>
      <style>{`
        *{box-sizing:border-box}
        ::-webkit-scrollbar{width:4px;height:4px}::-webkit-scrollbar-thumb{background:#d1d5db;border-radius:2px}
        input[type=number]::-webkit-inner-spin-button{opacity:.4}
        input[type=date]::-webkit-calendar-picker-indicator{opacity:.4;cursor:pointer}
        textarea,input{font-family:inherit}
        @media print{nav,button{display:none!important}}
      `}</style>

      {confirmClear && (
        <Confirm
          msg="Delete ALL quotes and clear saved data? This cannot be undone."
          onOk={clearAllData}
          onCancel={()=>setConfirmClear(false)}
        />
      )}
      <nav style={S.nav}>
        <div style={{ display:"flex", alignItems:"center", gap:10 }}>
          {view!=="reg"
            ? <button onClick={()=>{ if(view==="form") backFromForm(); else setView("reg"); }} style={{ background:"none", border:"none", padding:0, cursor:"pointer", color:"#93c5fd", fontSize:13, fontWeight:500 }}>← Quotes</button>
            : <>
                <div style={{ background:"#fff", color:"#1e3a5f", fontWeight:700, fontSize:11, width:26, height:26, borderRadius:4, display:"flex", alignItems:"center", justifyContent:"center" }}>CP</div>
                <span style={{ color:"#fff", fontWeight:600, fontSize:14, letterSpacing:".03em" }}>Commerce Press</span>
                <span style={{ color:"rgba(255,255,255,.3)", margin:"0 3px" }}>/</span>
                <span style={{ color:"#93c5fd", fontSize:13 }}>Estimating</span>
              </>
          }
          {view==="form"&&<span style={{ color:"rgba(255,255,255,.45)", fontFamily:"monospace", fontSize:12, marginLeft:4 }}>{ed.id}{ed.version>1?` · v${ed.version}`:""}</span>}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          {view==="form"&&<>
            <Btn onClick={()=>exportQuoteXLSX(ed)} bg="rgba(255,255,255,.12)" col="#93c5fd">↓ Excel</Btn>
            {ed.status==="Draft"&&(role==="Salesperson"||role==="Admin")&&<Btn onClick={()=>{ const next={...ed,status:"Pending Estimate"}; setEd(next); setQuotes(p=>{const i=p.findIndex(x=>x.id===next.id);if(i>=0){const n=[...p];n[i]=next;return n;}return[next,...p];});setView("reg"); }} bg="#fff" col="#1e3a5f">Submit →</Btn>}
          </>}
          <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:12, color:"rgba(255,255,255,.6)" }}>
            <span>Role:</span>
            <select value={role} onChange={e=>setRole(e.target.value)} style={{ background:"#2d5380", border:"1px solid rgba(255,255,255,.2)", color:"#e2e8f0", borderRadius:4, padding:"3px 7px", fontSize:12 }}>
              {ROLES.map(r=><option key={r}>{r}</option>)}
            </select>
          </div>
          {role==="Admin"&&<button onClick={()=>setView("settings")} title="Admin settings" style={{ background:"rgba(255,255,255,.1)", border:"1px solid rgba(255,255,255,.2)", color:"#93c5fd", borderRadius:4, padding:"3px 8px", cursor:"pointer", fontSize:14 }}>⚙</button>}
          {view==="reg"&&(role==="Salesperson"||role==="Admin")&&<Btn onClick={openNew} bg="#fff" col="#1e3a5f">+ New quote</Btn>}
        </div>
      </nav>

      {view==="reg"      && <Register quotes={quotes} role={role} onNew={openNew} onView={openView} onEdit={openEdit} onAdv={adv} onDelete={delQ} onDupe={openDupe} onVersion={openVersion} onExportAll={()=>exportAllXLSX(quotes)} onClearData={()=>setConfirmClear(true)}/>}
      {view==="form"     && <QuoteForm d={ed} setD={setEd} onNavigateBack={backFromForm} onSubmitForEstimating={submitForEstimating} role={role} lists={lists}/>}
      {view==="detail"   && cur && <QuoteDetail q={cur} quotes={quotes} role={role} onBack={()=>setView("reg")} onEdit={()=>openEdit(cur)} onAdv={dir=>adv(cur.id,dir)} onItemsChange={items=>updateItems(cur.id,items)} onVersionQuote={()=>openVersion(cur)} onSwitchVersion={switchVersion} lists={lists}/>}
      {view==="settings" && <DropdownSettings lists={lists} setLists={setLists} onBack={()=>setView("reg")}/>}
    </div>
  );
}
