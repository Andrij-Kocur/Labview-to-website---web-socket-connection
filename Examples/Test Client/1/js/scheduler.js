// Change to the LabVIEW computer's IP when opened from another PC, e.g. ws://192.168.1.10:6123
const SERVER_URL = "ws://localhost:6123";
const FIELDS = ["orderNo","description","fgCode","created","delivery","orderSize","batchSize","type","recipeVersion","bin"];
const $ = id => document.getElementById(id);
let socket = null, timer = null, delay = 1000, orders = [], runningNo = null, editing = null;

function toast(t){ const e=$("toast"); e.textContent=t; e.classList.add("show"); setTimeout(()=>e.classList.remove("show"),2500); }
function today(){ const d=new Date(); return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10); }
function esc(s){ return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function setStatus(on){ $("dot").className = on ? "on" : ""; $("statusText").textContent = on ? "Connected to LabVIEW" : "Disconnected. Retrying..."; }

function connect(){
  if (socket && socket.readyState <= 1) return;
  const s = new WebSocket(SERVER_URL); socket = s;
  s.onopen = () => { if(socket!==s) return; delay=1000; setStatus(true); send({cmd:"list"}); };
  s.onmessage = e => { if(socket===s) handle(e.data); };
  s.onerror = () => { try{s.close();}catch(_){} };
  s.onclose = () => { if(socket!==s) return; setStatus(false); clearTimeout(timer); timer=setTimeout(connect,delay); delay=Math.min(delay*1.5,5000); };
}
function send(obj){
  if (!socket || socket.readyState !== 1){ toast("Not connected to LabVIEW"); return false; }
  socket.send(JSON.stringify(obj)); return true;
}

// Messages from LabVIEW: {type:"orders",orders:[...],running:"1001"} | {type:"error",msg:"..."} | {type:"info",msg:"..."}
function handle(raw){
  let m; try{ m=JSON.parse(raw); }catch(_){ toast(String(raw).slice(0,80)); return; }
  if (m.type==="orders"){ orders=m.orders||[]; if("running" in m) runningNo=m.running||null; render(); }
  else if (m.type==="error"){ toast("LabVIEW: "+m.msg); }
  else if (m.type==="info"){ toast(m.msg); }
}

function render(){
  const q = $("filter").value.toLowerCase();
  const list = orders.filter(o => JSON.stringify(o).toLowerCase().includes(q));
  $("empty").style.display = list.length ? "none" : "block";
  $("rows").innerHTML = list.map(o => {
    const n = Math.ceil(o.orderSize / o.batchSize) || 0;
    const run = String(o.orderNo)===String(runningNo);
    return `<tr class="${run?"run":""}">
      <td><b>${esc(o.orderNo)}</b><small>${esc(o.created)}</small></td>
      <td>${esc(o.description)}<small>${esc(o.fgCode)}</small></td>
      <td><span class="tag ${esc(String(o.type).toLowerCase())}">${esc(o.type)}</span></td>
      <td>${esc(o.orderSize)} kg</td>
      <td>${n} x ${esc(o.batchSize)} kg</td>
      <td>${esc(o.recipeVersion)}</td><td>${esc(o.bin)}</td><td>${esc(o.delivery)}</td>
      <td class="acts">
        <button class="p" data-a="load" data-n="${esc(o.orderNo)}" ${run?"disabled":""}>${run?"Running":"Load"}</button>
        <button data-a="edit" data-n="${esc(o.orderNo)}">Edit</button>
        <button class="d" data-a="del" data-n="${esc(o.orderNo)}">Delete</button>
      </td></tr>`;
  }).join("");
  const r = orders.find(o => String(o.orderNo)===String(runningNo));
  $("runBody").innerHTML = r
    ? `<div style="display:flex;gap:28px;flex-wrap:wrap"><div><b>${esc(r.orderNo)}</b><span>${esc(r.description)}</span></div>
       <div><b>${esc(r.type)}</b><span>Recipe ${esc(r.recipeVersion)}</span></div>
       <div><b>${esc(r.orderSize)} kg</b><span>${Math.ceil(r.orderSize/r.batchSize)} batches of ${esc(r.batchSize)} kg</span></div>
       <div><b>${esc(r.bin)}</b><span>Finished product bin</span></div></div>`
    : `<span>Nothing loaded</span>`;
}

function resetForm(){ editing=null; $("form").reset(); $("created").value=today(); $("orderNo").readOnly=false;
  $("formTitle").textContent="Create order"; $("saveBtn").textContent="Create order"; $("cancelBtn").hidden=true; }

$("form").addEventListener("submit", e => {
  e.preventDefault();
  const o = {}; FIELDS.forEach(f => o[f] = $(f).value.trim());
  o.orderSize = Number(o.orderSize); o.batchSize = Number(o.batchSize);
  if (o.batchSize > o.orderSize){ toast("Batch size cannot exceed order size"); return; }
  if (!editing && orders.some(x => String(x.orderNo)===o.orderNo)){ toast("Order number already exists"); return; }
  // ONE message carries every parameter
  if (send({cmd: editing ? "update" : "create", order: o})){ toast(editing ? "Changes sent" : "Order sent"); resetForm(); }
});
$("cancelBtn").onclick = resetForm;
$("filter").oninput = render;

$("rows").addEventListener("click", e => {
  const b = e.target.closest("button"); if(!b) return;
  const n = b.dataset.n, o = orders.find(x => String(x.orderNo)===n);
  if (b.dataset.a==="load"){ if(confirm(`Load order ${n} onto the running block?`)) send({cmd:"load", orderNo:n}); }
  if (b.dataset.a==="del"){ if(confirm(`Delete order ${n}?`)) send({cmd:"delete", orderNo:n}); }
  if (b.dataset.a==="edit" && o){
    editing=n; FIELDS.forEach(f => $(f).value = o[f]); $("orderNo").readOnly=true;
    $("formTitle").textContent="Edit order "+n; $("saveBtn").textContent="Save changes"; $("cancelBtn").hidden=false;
    window.scrollTo({top:0,behavior:"smooth"});
  }
});

$("created").value = today();
render(); connect();
