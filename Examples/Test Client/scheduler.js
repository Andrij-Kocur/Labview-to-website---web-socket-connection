// Change to the LabVIEW computer's IP when opened from another PC, e.g. ws://192.168.1.10:6123
const SERVER_URL = "ws://localhost:6123";
const FIELDS = ["orderNo","description","fgCode","created","delivery","orderSize","batchSize","type","recipeVersion","bin"];
const $ = id => document.getElementById(id);
let got = false;  // true once LabVIEW has sent the orders list
let tab = "open", sortKey = "delivery", sortDir = "asc";
let socket = null, timer = null, delay = 1000, orders = [], runningNo = null, editing = null;

function toast(t){ const e=$("toast"); e.textContent=t; e.classList.add("show"); setTimeout(()=>e.classList.remove("show"),2500); }
function today(){ const d=new Date(); return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10); }
function esc(s){ return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function setStatus(on){ $("dot").className = on ? "on" : ""; $("statusText").textContent = on ? "Connected to LabVIEW" : "Disconnected. Retrying..."; }

function connect(){
  if (socket && socket.readyState <= 1) return;
  const s = new WebSocket(SERVER_URL); socket = s;
  s.onopen = () => { if(socket!==s) return; console.log("WebSocket open, requesting list"); delay=1000; setStatus(true); got=false; render(); send({cmd:"list"});
    let tries=0; const t=setInterval(()=>{ if(got||socket!==s||s.readyState!==1||++tries>5){clearInterval(t);return;} send({cmd:"list"}); },2000); };
  s.onmessage = async e => { if(socket!==s) return; let d=e.data; if (d instanceof Blob) d = await d.text(); console.log("RX from LabVIEW:", d); handle(d); };
  s.onerror = () => { try{s.close();}catch(_){} };
  s.onclose = () => { if(socket!==s) return; setStatus(false); clearTimeout(timer); timer=setTimeout(connect,delay); delay=Math.min(delay*1.5,5000); };
}
function send(obj){
  if (!socket || socket.readyState !== 1){ toast("Not connected to LabVIEW"); return false; }
  socket.send(JSON.stringify(obj)); return true;
}

// Messages from LabVIEW: {type:"orders",orders:[...],running:"1001"} | {type:"error",msg:"..."} | {type:"info",msg:"..."}
function handle(raw){
  let m; try{ m=JSON.parse(raw); }catch(err){ console.error("Not valid JSON:", err, raw); toast("Bad message from LabVIEW: "+String(raw).slice(0,60)); return; }
  if (m.type==="orders"){ console.log("orders received:", (m.orders||[]).length); got=true; orders=m.orders||[]; if("running" in m) runningNo=m.running||null; render(); }
  else if (m.type==="error"){ toast("LabVIEW: "+m.msg); }
  else if (m.type==="info"){ toast(m.msg); }
}

function render(){
  const q = $("filter").value.toLowerCase(), done = tab==="done";
  const isDone = o => o.status==="completed";
  $("cntOpen").textContent = orders.filter(o=>!isDone(o)).length;
  $("cntDone").textContent = orders.filter(isDone).length;
  $("sortBy").querySelector('[value="completed"]').disabled = !done;
  const key = (sortKey==="completed" && !done) ? "delivery" : sortKey;
  $("sortBy").value = key;
  $("sortDir").textContent = key==="type" ? (sortDir==="asc" ? "\u2191 A to Z" : "\u2193 Z to A") : (sortDir==="asc" ? "\u2191 Oldest first" : "\u2193 Newest first");
  $("thead").innerHTML = "<tr><th>Order</th><th>Product</th><th>Type</th><th>Size</th><th>Batches</th><th>Recipe</th><th>Bin</th><th>Delivery</th>"+(done?"<th>Completed</th>":"")+"<th></th></tr>";
  const tf = $("typeFilter").value;
  const list = orders.filter(o => isDone(o)===done && (!tf || o.type===tf) && JSON.stringify(o).toLowerCase().includes(q))
    .sort((a,b) => (String(a[key]||"").localeCompare(String(b[key]||"")) || String(a.delivery||"").localeCompare(String(b.delivery||""))) * (sortDir==="asc"?1:-1));
  $("empty").textContent = done ? "No completed orders yet." : (got ? "No orders yet. Create one on the left." : "Waiting for orders from LabVIEW...");
  $("empty").style.display = list.length ? "none" : "block";
  const t0 = today();
  $("rows").innerHTML = list.map(o => {
    const n = Math.ceil(o.orderSize / o.batchSize) || 0;
    const run = !done && String(o.orderNo)===String(runningNo);
    const late = !done && o.delivery && o.delivery < t0;
    const acts = done
      ? `<button class="d" data-a="del" data-n="${esc(o.orderNo)}">Delete</button>`
      : (run ? `<span class="chip run">Running</span><button class="p" data-a="complete" data-n="${esc(o.orderNo)}">Complete</button>`
             : `<button class="p" data-a="load" data-n="${esc(o.orderNo)}">Load</button>`)
        + `<button data-a="edit" data-n="${esc(o.orderNo)}">Edit</button><button class="d" data-a="del" data-n="${esc(o.orderNo)}">Delete</button>`;
    return `<tr class="${run?"run":""} ${done?"done":""}">
      <td><b>${esc(o.orderNo)}</b><small>Created ${esc(o.created)}</small></td>
      <td>${esc(o.description)}<small>${esc(o.fgCode)}</small></td>
      <td><span class="tag ${esc(String(o.type).toLowerCase())}">${esc(o.type)}</span></td>
      <td>${esc(o.orderSize)} kg</td>
      <td>${n} x ${esc(o.batchSize)} kg</td>
      <td>${esc(o.recipeVersion)}</td><td>${esc(o.bin)}</td>
      <td class="${late?"late":""}">${esc(o.delivery)}${late?"<small>Overdue</small>":""}</td>
      ${done?`<td><span class="chip">${esc(o.completed||"")}</span></td>`:""}
      <td class="acts">${acts}</td></tr>`;
  }).join("");
  const r = orders.find(o => String(o.orderNo)===String(runningNo));
  $("runBody").innerHTML = r
    ? `<div style="display:flex;gap:28px;flex-wrap:wrap"><div><b>${esc(r.orderNo)}</b><span>${esc(r.description)}</span></div>
       <div><b>${esc(r.type)}</b><span>Recipe ${esc(r.recipeVersion)}</span></div>
       <div><b>${esc(r.orderSize)} kg</b><span>${Math.ceil(r.orderSize/r.batchSize)} batches of ${esc(r.batchSize)} kg</span></div>
       <div><b>${esc(r.bin)}</b><span>Finished product bin</span></div></div>`
    : `<span>Nothing loaded</span>`;
}

function resetForm(){ editing=null; $("form").reset(); $("created").value=today(); $("orderNo").readOnly=true;
  $("formTitle").textContent="Create order"; $("saveBtn").textContent="Create order"; $("cancelBtn").hidden=true; }

$("form").addEventListener("submit", e => {
  e.preventDefault();
  const o = {}; FIELDS.forEach(f => o[f] = $(f).value.trim());
  o.orderSize = Number(o.orderSize); o.batchSize = Number(o.batchSize);
  if (o.batchSize > o.orderSize){ toast("Batch size cannot exceed order size"); return; }
  // ONE message carries every parameter
  if (send({cmd: editing ? "update" : "create", order: o})){ toast(editing ? "Changes sent" : "Order sent"); resetForm(); }
});
$("cancelBtn").onclick = resetForm;
$("filter").oninput = render;
$("typeFilter").onchange = render;

$("rows").addEventListener("click", e => {
  const b = e.target.closest("button"); if(!b) return;
  const n = b.dataset.n, o = orders.find(x => String(x.orderNo)===n);
  if (b.dataset.a==="load"){ if(confirm(`Load order ${n} onto the running block?`)) send({cmd:"load", orderNo:n}); }
  if (b.dataset.a==="complete"){ if(confirm(`Mark order ${n} as completed?`)) send({cmd:"complete", orderNo:n}); }
  if (b.dataset.a==="del"){ if(confirm(`Delete order ${n}?`)) send({cmd:"delete", orderNo:n}); }
  if (b.dataset.a==="edit" && o){
    editing=n; FIELDS.forEach(f => $(f).value = o[f]); $("orderNo").readOnly=true;
    $("formTitle").textContent="Edit order "+n; $("saveBtn").textContent="Save changes"; $("cancelBtn").hidden=false;
    window.scrollTo({top:0,behavior:"smooth"});
  }
});

document.querySelectorAll(".tab").forEach(b => b.onclick = () => {
  tab = b.dataset.t;
  document.querySelectorAll(".tab").forEach(x => x.classList.toggle("on", x===b));
  sortKey = tab==="done" ? "completed" : "delivery"; sortDir = tab==="done" ? "desc" : "asc";
  render();
});
$("sortBy").onchange = () => { sortKey = $("sortBy").value; render(); };
$("sortDir").onclick = () => { sortDir = sortDir==="asc" ? "desc" : "asc"; render(); };


$("created").value = today();
render(); connect();
