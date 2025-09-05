// Frontend logic for Life Project Lite
// Handles tabs, API calls, rendering plan + report + wellness

const api = {
  async getProjects() {
    const r = await fetch('/api/projects');
    return r.json();
  },
  async createProject(p) {
    const r = await fetch('/api/projects', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify(p)
    });
    return r.json();
  },
  async savePlan(plan) {
    const r = await fetch('/api/plan', {
      method: 'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify(plan)
    });
    return r.json();
  },
  async saveReport(rep) {
    const r = await fetch('/api/report', {
      method: 'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify(rep)
    });
    return r.json();
  },
  async saveWellness(w) {
    const r = await fetch('/api/wellness', {
      method: 'POST', headers:{'Content-Type':'application/json'},
      body: JSON.stringify(w)
    });
    return r.json();
  },
  async getDay(project,date) {
    const r = await fetch(`/api/day?project=${encodeURIComponent(project)}&date=${date}`);
    return r.json();
  },
  async exportAll() {
    const r = await fetch('/api/export');
    return r.json();
  }
};

// === Tab handling ===
function showTab(tabId) {
  document.querySelectorAll('.view').forEach(v => v.classList.add('hide'));
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  document.getElementById(`view${tabId}`).classList.remove('hide');
  document.getElementById(`tab${tabId}`).classList.add('active');
}

document.getElementById('tabDashboard').onclick = ()=> showTab('Dashboard');
document.getElementById('tabPlan').onclick = ()=> showTab('Plan');
document.getElementById('tabWellness').onclick = ()=> showTab('Wellness');
document.getElementById('tabAdmin').onclick = ()=> showTab('Admin');
document.getElementById('tabHelp').onclick = ()=> showTab('Help');
document.getElementById('tabProgress').onclick = ()=> showTab('Progress');

// === Populate projects ===
async function refreshProjects() {
  const projects = await api.getProjects();
  const sel = document.getElementById('selProject');
  sel.innerHTML='';
  projects.forEach(p=>{
    const o=document.createElement('option');
    o.value=p.name; o.textContent=p.name;
    sel.appendChild(o);
  });
  // progress selector too
  const selp = document.getElementById('selProjectProg');
  if (selp){
    selp.innerHTML='';
    projects.forEach(p=>{
      const o=document.createElement('option'); o.value=p.name; o.textContent=p.name; selp.appendChild(o);
    });
  }
}
refreshProjects();

// === Create project ===
document.getElementById('btnCreateProject').onclick = async ()=>{
  const name=document.getElementById('prjName').value.trim();
  const start=document.getElementById('prjStart').value;
  const weeks=Number(document.getElementById('prjWeeks').value||7);
  const metrics=JSON.parse(document.getElementById('prjMetrics').value||'[]');
  const res=await api.createProject({name,start_date:start,weeks,metrics});
  document.getElementById('statusProject').textContent=res.id? 'OK':'Error';
  await refreshProjects();
};
// Utilities
function todayISO(){
  const d=new Date();
  return d.toISOString().slice(0,10);
}

// Init defaults
document.getElementById('inpDate').value = todayISO();

// === Save plan (Plan tab) ===
document.getElementById('btnSavePlan').onclick = async ()=>{
  const el = document.getElementById('txtPlan');
  let plan;
  try{
    plan = JSON.parse(el.value.trim());
  }catch(e){
    document.getElementById('statusPlan').textContent='Invalid JSON';
    return;
  }
  try{
    await api.savePlan(plan);
    document.getElementById('statusPlan').textContent='Saved ✓';
    renderPlanPreview(plan);
  }catch(e){
    document.getElementById('statusPlan').textContent='Save failed';
  }
};

// === Load day (Dashboard) ===
document.getElementById('btnLoadDay').onclick = async ()=>{
  const project=document.getElementById('selProject').value;
  const date=document.getElementById('inpDate').value;
  try{
    const res=await api.getDay(project,date);
    document.getElementById('statusLoad').textContent =
      (res.plan?'Plan ✓':'No plan')+' • '+
      (res.report?'Report ✓':'No report')+' • '+
      (res.wellness?'Wellness ✓':'No wellness');
    renderPlanPreview(res.plan);
    hydrateTodayUI(res.plan,res.report);
    hydrateWellnessUI(res.wellness);
  }catch(e){
    document.getElementById('statusLoad').textContent='Load failed';
  }
};

// === Plan preview (Plan tab) ===
function renderPlanPreview(plan){
  const el=document.getElementById('planPreview');
  if(!plan){ el.textContent='No plan yet.'; return; }
  let html='';
  html += `<div class="label">Project: ${plan.project} • Date: ${plan.date}</div>`;
  html += `<div class="stack">`;
  html += `<div class="label">Top-3</div>`;
  (plan.top3||[]).forEach(t=>{
    html += `<div class="task"><b>${t.title}</b> <span class="badge">${(t.tags||[]).join(', ')}</span></div>`;
  });
  html += `<div class="label">Other tasks</div>`;
  (plan.tasks||[]).forEach(t=>{
    html += `<div class="task">${t.title}</div>`;
  });
  html += `</div>`;
  el.innerHTML = html;
}

// === Hydrate Today UI from plan/report ===
function hydrateTodayUI(plan, report){
  const wrap = document.getElementById('todayPlanWrap'); 
  wrap.innerHTML='';
  if(!plan){ wrap.innerHTML='<div class="notice">Paste or load a plan first (Plan tab).</div>'; return; }
  const section=document.createElement('div'); section.className='stack';

  const makeTask = (t, group)=>{
    const status = report?.[group]?.find(x=>x.id===t.id)?.status || 'todo';
    const percent = report?.[group]?.find(x=>x.id===t.id)?.percent_done ?? (status==='done'?100:0);
    const conf = report?.[group]?.find(x=>x.id===t.id)?.rating_confidence ?? 7;
    const notes = report?.[group]?.find(x=>x.id===t.id)?.notes ?? '';
    return `
      <div class="task">
        <div><b>${t.title}</b> ${t.required?'<span class="badge">required</span>':''}</div>
        <div class="grid-3">
          <div>
            <div class="label">Status</div>
            <select data-group="${group}" data-id="${t.id}" class="selStatus">
              <option ${status==='todo'?'selected':''}>todo</option>
              <option ${status==='partial'?'selected':''}>partial</option>
              <option ${status==='done'?'selected':''}>done</option>
              <option ${status==='skipped'?'selected':''}>skipped</option>
            </select>
          </div>
          <div>
            <div class="label">% Done</div>
            <input type="number" class="inpPercent" data-group="${group}" data-id="${t.id}" value="${percent}" min="0" max="100">
          </div>
          <div>
            <div class="label">Confidence (1–10)</div>
            <input type="number" class="inpConf" data-group="${group}" data-id="${t.id}" value="${conf}" min="1" max="10">
          </div>
        </div>
        <div class="label">Notes</div>
        <textarea class="inpNotes" data-group="${group}" data-id="${t.id}" placeholder="What went well / blockers">${notes}</textarea>
      </div>
    `;
  };

  let html='';
  html += '<div class="label">Top-3</div>';
  (plan.top3||[]).forEach(t=> html += makeTask(t,'top3'));
  html += '<div class="label">Other tasks</div>';
  (plan.tasks||[]).forEach(t=> html += makeTask(t,'tasks'));

  section.innerHTML = html;
  wrap.appendChild(section);

  // meta from prior report (if any)
  document.getElementById('selDeep').value = String(report?.blocks?.deep ?? 0);
  document.getElementById('chkMvd').checked = !!report?.mvd;
  document.getElementById('chkAnki').checked = !!report?.anki;
  document.getElementById('chkSun').checked = !!report?.sunlight;
  document.getElementById('chkLights').checked = !!report?.lights_out_on_time;
  document.getElementById('txtReflection').value = report?.reflection ?? '';
}

// === Wellness UI hydrate ===
function hydrateWellnessUI(wel){
  if(!wel) { // clear UI
    document.getElementById('wSleep').value='';
    document.getElementById('wPhone').value='';
    document.getElementById('wPorn').value='false';
    document.getElementById('wGym').value='false';
    document.getElementById('wRunMin').value='';
    document.getElementById('wRunKm').value='';
    document.getElementById('wRpe').value='';
    document.getElementById('wMed').value='';
    document.getElementById('wFood').value='false';
    return;
  }
  document.getElementById('wSleep').value = wel.sleep_hours ?? '';
  document.getElementById('wPhone').value = wel.phone_minutes ?? '';
  document.getElementById('wPorn').value = String(!!wel.porn);
  document.getElementById('wGym').value = String(!!wel.gym?.done);
  document.getElementById('wRunMin').value = wel.run?.duration_min ?? '';
  document.getElementById('wRunKm').value = wel.run?.distance_km ?? '';
  document.getElementById('wRpe').value = wel.run?.rpe ?? '';
  document.getElementById('wMed').value = wel.meditation?.minutes ?? '';
  document.getElementById('wFood').value = String(!!wel.food_order?.done);
}

// === Save wellness (Wellness tab) ===
document.getElementById('btnSaveWellness').onclick = async ()=>{
  const project=document.getElementById('selProject').value;
  const date=document.getElementById('inpDate').value;
  const data={
    sleep_hours: Number(document.getElementById('wSleep').value||0),
    phone_minutes: Number(document.getElementById('wPhone').value||0),
    porn: document.getElementById('wPorn').value==='true',
    gym: { done: document.getElementById('wGym').value==='true' },
    run: {
      done: (Number(document.getElementById('wRunMin').value||0)>0)||(Number(document.getElementById('wRunKm').value||0)>0),
      duration_min: Number(document.getElementById('wRunMin').value||0),
      distance_km: Number(document.getElementById('wRunKm').value||0),
      rpe: Number(document.getElementById('wRpe').value||0)||undefined
    },
    meditation: { minutes: Number(document.getElementById('wMed').value||0) },
    food_order: { done: document.getElementById('wFood').value==='true' }
  };
  try{
    await api.saveWellness({ project, date, data });
    document.getElementById('statusWellness').textContent='Saved ✓';
  }catch(e){
    document.getElementById('statusWellness').textContent='Save failed';
  }
};

// === Save daily report (Dashboard) ===
document.getElementById('btnSaveReport').onclick = async ()=>{
  const project=document.getElementById('selProject').value;
  const date=document.getElementById('inpDate').value;
  const day=await api.getDay(project,date);
  const plan=day.plan;
  if(!plan){ document.getElementById('statusReport').textContent='No plan loaded'; return; }

  const collect=(group)=> (plan[group]||[]).map(t=>{
    const sel=document.querySelector(`.selStatus[data-group="${group}"][data-id="${t.id}"]`);
    const p=document.querySelector(`.inpPercent[data-group="${group}"][data-id="${t.id}"]`);
    const c=document.querySelector(`.inpConf[data-group="${group}"][data-id="${t.id}"]`);
    const n=document.querySelector(`.inpNotes[data-group="${group}"][data-id="${t.id}"]`);
    return {
      id: t.id,
      status: sel?sel.value:'todo',
      percent_done: p? Number(p.value||0):0,
      rating_confidence: c? Number(c.value||0):0,
      notes: n? n.value.trim():''
    };
  });

  const wellnessPayload = {
    sleep_hours: Number(document.getElementById('wSleep').value||0),
    phone_minutes: Number(document.getElementById('wPhone').value||0),
    porn: document.getElementById('wPorn').value==='true',
    gym: { done: document.getElementById('wGym').value==='true' },
    run: {
      done: (Number(document.getElementById('wRunMin').value||0)>0)||(Number(document.getElementById('wRunKm').value||0)>0),
      duration_min: Number(document.getElementById('wRunMin').value||0),
      distance_km: Number(document.getElementById('wRunKm').value||0),
      rpe: Number(document.getElementById('wRpe').value||0)||undefined
    },
    meditation: { minutes: Number(document.getElementById('wMed').value||0) },
    food_order: { done: document.getElementById('wFood').value==='true' }
  };

  const report={
    schema:'daily_report.v1',
    project,
    date,
    top3: collect('top3'),
    tasks: collect('tasks'),
    wellness: wellnessPayload,
    blocks: { deep: Number(document.getElementById('selDeep').value||0) },
    mvd: document.getElementById('chkMvd').checked,
    anki: document.getElementById('chkAnki').checked,
    sunlight: document.getElementById('chkSun').checked,
    lights_out_on_time: document.getElementById('chkLights').checked,
    reflection: document.getElementById('txtReflection').value.trim()
  };

  try{
    await api.saveReport(report);
    document.getElementById('statusReport').textContent='Saved ✓';
    window._lastReport = report; // for download
  }catch(e){
    document.getElementById('statusReport').textContent='Save failed';
  }
};

// === Download last report JSON ===
document.getElementById('btnDownloadReport').onclick = ()=>{
  if(!window._lastReport){
    document.getElementById('statusReport').textContent='Save a report first';
    return;
  }
  const blob=new Blob([JSON.stringify(window._lastReport,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=`daily_report_${window._lastReport.date}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
};

// === Export all data (Admin) ===
document.getElementById('btnExportAll').onclick = async ()=>{
  try{
    const data=await api.exportAll();
    const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download='life_project_export.json';
    a.click();
    URL.revokeObjectURL(a.href);
    document.getElementById('statusExport').textContent='Exported ✓';
  }catch(e){
    document.getElementById('statusExport').textContent='Export failed';
  }
};

// Default view
showTab('Dashboard');

// === Progress view ===
document.getElementById('progDate').value = todayISO();

document.getElementById('btnLoadProgress').onclick = async ()=>{
  const project = document.getElementById('selProjectProg').value;
  const asof = document.getElementById('progDate').value;
  const data = await api.exportAll();
  renderProgress(project, asof, data);
};

function pct(n){ return Math.max(0, Math.min(100, Math.round(n))); }

function renderProgress(project, asof, data){
  const wrap = document.getElementById('progWrap'); wrap.innerHTML='';
  const plans = data.days.filter(d=>d.project===project).reduce((m,d)=>{m[d.date]=d.data; return m;}, {});
  const reps  = data.reports.filter(r=>r.project===project).reduce((m,r)=>{m[r.date]=r.data; return m;}, {});

  // today completion %
  const plan = plans[asof]; const rep = reps[asof];
  let todayPct = 0;
  if (plan && rep){
    const all = [...(plan.top3||[]), ... (plan.tasks||[])];
    const byId = {};
    (rep.top3||[]).forEach(x=>byId[x.id]=x);
    (rep.tasks||[]).forEach(x=>byId[x.id]=x);
    const scores = all.map(t=>{
      const r = byId[t.id];
      if (!r) return 0;
      if (r.status==='done') return 100;
      if (r.status==='partial') return Number(r.percent_done||0);
      return 0;
    });
    todayPct = scores.length? scores.reduce((a,b)=>a+b,0)/scores.length : 0;
  }

  // streaks (MVD true on consecutive recent days)
  const dates = Object.keys(reps).sort();
  let best=0, cur=0;
  const isoToNum = s => new Date(s).getTime();
  for (let i=0;i<dates.length;i++){
    const d = dates[i];
    if (reps[d]?.mvd){
      // consecutive days only if date difference ≤ 2 days (allow one gap day)
      if (i>0 && (isoToNum(d)-isoToNum(dates[i-1])) <= 2*86400000){ cur+=1; } else { cur=1; }
      if (cur>best) best=cur;
    } else { cur=0; }
  }

  // simple totals by tag (DSA / Video) + runs
  let dsaDone=0, videoDone=0, runs=0;
  dates.forEach(d=>{
    const p = plans[d]; const r = reps[d];
    if (!p || !r) return;
    const tagDone = (tag)=>{
      const idSet = new Set((p.top3||[]).filter(t=>t.tags?.includes(tag)).map(t=>t.id)
                        .concat((p.tasks||[]).filter(t=>t.tags?.includes(tag)).map(t=>t.id)));
      const doneIds = new Set([...(r.top3||[]),...(r.tasks||[])]
                        .filter(x=>x.status==='done').map(x=>x.id));
      return [...idSet].filter(id=>doneIds.has(id)).length;
    };
    dsaDone += tagDone('DSA');
    videoDone += tagDone('Video');
    if (r.wellness?.run?.done) runs += 1;
  });

  // Render
  wrap.innerHTML = `
    <div class="stack">
      <div><b>Today’s completion</b> (${pct(todayPct)}%)</div>
      <div class="progress"><div class="bar" style="width:${pct(todayPct)}%"></div></div>

      <div class="grid-3">
        <div class="notice"><b>MVD streak</b><br>${cur} days</div>
        <div class="notice"><b>Best streak</b><br>${best} days</div>
        <div class="notice"><b>Totals</b><br>DSA done: ${dsaDone} • Runs: ${runs} • Videos: ${videoDone}</div>
      </div>
    </div>
  `;
}
