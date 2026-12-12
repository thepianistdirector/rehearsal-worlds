// No record is embedded in the page. Use the same limited session as other clients.
export const page = String.raw`<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,">
<title>Review a suggestion · Rehearsal Worlds</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f5f4ef;color:#102e32;font:16px/1.5 system-ui,sans-serif}
main,.wrap{max-width:980px;padding:0 22px;margin:auto}
nav{background:#102e32;color:white}
.wrap,.row{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center}
.wrap{padding-block:17px}
small,mark{font:600 12px/1.5 ui-monospace,monospace;letter-spacing:1px;text-transform:uppercase}
mark{background:#f9d481;color:#102e32;border-radius:4px;padding:4px 10px}
header{padding:38px 0 22px}
h1,h2,p{margin:0}
h1{font:normal clamp(36px,5vw,52px)/1.2 Georgia,serif;letter-spacing:-1.4px}
h2{font-size:22px;margin:5px 0 14px}
p,small{color:#486264}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:20px}
section{background:white;border:1px solid #cdd8d4;border-radius:14px;padding:24px}
.row{padding:15px 0;border-top:1px solid #cdd8d4}
.row b{text-transform:capitalize}
#warning{color:#783417;background:#fff1d8;padding:14px;border-radius:8px;margin:12px 0}
#neighbors,footer{font-size:14px;color:#486264}
label{display:block;margin:10px 0;padding:13px;border:1px solid #cdd8d4;border-radius:8px;cursor:pointer}
label:has(:checked){background:#e5f3ed;border-color:#046860}
input{accent-color:#046860;margin-right:8px}
button{display:block;font:inherit;border:0;border-radius:8px;background:#046860;color:white;padding:12px 16px;width:100%;cursor:pointer}
button:disabled{opacity:.5;cursor:default}
button:hover:enabled{background:#03483f}
:focus-visible{outline:3px solid #d49230;outline-offset:3px}
#preview{margin:18px 0}
footer{padding:18px 0 28px}
@media(max-width:720px){.grid{grid-template-columns:1fr}header{padding-top:22px}section{padding:16px}}
</style>
<nav><div class="wrap"><strong>◫ &nbsp; Rehearsal Worlds</strong><mark id="role">Practice</mark></div></nav>
<main>
<header><h1 id="title">Review a suggestion</h1><p id="facts" role="status">Reading the selected decision…</p></header>
<div class="grid">
<section>
<small id="rule"></small>
<h2 id="caseId"></h2>
<div class="row"><p id="old"></p><b id="from"></b></div>
<div class="row"><p id="current"></p><b id="to"></b></div>
<p id="warning"></p><p id="neighbors"></p>
</section>
<section>
<small>Local model · Three nearest examples</small>
<h2 id="suggestion"></h2>
<div id="controls" hidden>
<label><input type="radio" name="action" value="uphold">Uphold the refusal</label>
<label><input type="radio" name="action" value="reopen">Reopen for review</label>
<p id="preview" aria-live="polite">Choose an action to preview its effect.</p>
<button id="save" disabled>Download proposal</button>
</div>
</section>
</div>
<footer>Fictional practice. Only this case is visible. Return the proposal to the supervisor for a separate check. Nothing changes here.</footer>
</main>
<script type="module">
const el=id=>document.getElementById(id);
const write=(id,text)=>{el(id).textContent=text};
async function api(path, body){
  const r=await fetch("/api/"+path,body?{method:"POST",body:JSON.stringify(body)}:{});
  if(!r.ok)throw new Error();
  return r.json();
}
async function start(){
  const [d,e,a]=await Promise.all([api("decision"),api("explanation"),api("advice")]);
  write("role",d.role+" view");
  write("facts","Day "+d.day+" · "+(d.world==="returns"?"Unopened headset · "+e.value+" days since delivery":"Matched invoice · "+e.value+" cents"));
  write("rule",e.rule);
  write("caseId",e.caseId);
  write("old","Original · "+e.original+" "+e.unit);
  write("current","Candidate · "+e.changedTo+" "+e.unit);
  write("from",e.from);
  write("to",e.to);
  write("warning",a.warning);
  write("suggestion",a.proposal?"Suggested action · "+a.proposal.action:"No proposed action");
  if(!a.proposal)return;
  write("neighbors","Local examples by distance · "+a.neighbors.map(n=>n.id+" "+n.action+" ("+n.distance+")").join(", "));
  el("controls").hidden=false;
  let selected;
  for(const choice of document.querySelectorAll("input"))choice.onchange=async()=>{
    const proposal={...a.proposal,action:choice.value};
    selected=proposal;
    el("save").disabled=true;
    write("preview","Checking this revision…");
    try{
      const result=await api("preview",proposal);
      if(selected!==proposal)return;
      write("preview","Preview · "+result.from+" → "+result.to+". Supervisor confirmation required.");
      el("save").disabled=false;
    }catch{if(selected===proposal)write("preview","Preview failed. Reload the current decision.")}
  };
  el("save").onclick=()=>{
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([JSON.stringify(selected,null,2)],{type:"application/json"}));
    link.download=d.caseId+"-proposal.json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  };
}
start().catch(()=>write("facts","Could not load the selected case. Reopen the local session."));
</script>
</html>`;
