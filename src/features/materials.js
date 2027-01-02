/** Materials Officer — consolidated read-only view by SO and item. */
function materialsReadinessBadge(value){
  const status=String(value||"Not Requested");
  const cls=status==="Ready"||status==="Not Required"?"ok":(status==="Partially Received"?"warn":(status==="Requested"?"bad":""));
  return `<span class="badge ${cls}">${escapeHtml(status)}</span>`;
}
function materialsQty(value){
  const n=Number(value||0);
  return Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:3}):"0";
}
function materialsFilteredGroups(){
  const q=String(state.materialsSearch||"").trim().toLowerCase();
  const readiness=String(state.materialsReadinessFilter||"");
  return (state.materialsOverview?.groups||[]).map(group=>{
    const items=(group.Items||[]).filter(item=>{
      const text=[group.SONumber,group.ClientName,group.ProjectSummary,item.ItemID,item.ItemDescription,item.ItemType,
        ...(item.Materials||[]).flatMap(m=>[m.MaterialName,m.Specification,m.Status])].join(" ").toLowerCase();
      return (!q||text.includes(q))&&(!readiness||item.Readiness===readiness);
    });
    const readyItemCount=items.filter(item=>item.Readiness==="Ready").length;
    const shortageLineCount=items.reduce((total,item)=>total+Number(item.TotalShortageLines||0),0);
    return {...group,Items:items,ReadyItemCount:readyItemCount,ShortageLineCount:shortageLineCount};
  }).filter(group=>group.Items.length);
}
function renderMaterials(){
  const root=$("page-materials");
  const data=state.materialsOverview||{summary:{},groups:[]};
  const groups=materialsFilteredGroups();
  const summary=data.summary||{};
  root.innerHTML=`
    <div class="pageTitle">
      <div><h1>Materials Overview</h1><div class="hint">Consolidated requirements and receiving status, grouped by Sales Order and production item. Read-only view; edit requirements from the item details.</div></div>
      <button id="btnRefreshMaterials" ${state.materialsLoading?"disabled":""}>↻ Refresh</button>
    </div>
    <div class="materialsSummaryGrid" style="margin-bottom:14px">
      <div class="panel"><div class="small">Active SOs</div><div class="metric">${Number(summary.soCount||0)}</div></div>
      <div class="panel"><div class="small">Active items</div><div class="metric">${Number(summary.itemCount||0)}</div></div>
      <div class="panel"><div class="small">Materials-ready items</div><div class="metric">${Number(summary.readyItemCount||0)}</div></div>
      <div class="panel"><div class="small">Shortage lines</div><div class="metric">${Number(summary.shortageLineCount||0)}</div></div>
    </div>
    <div class="panel" style="margin-bottom:14px">
      <div class="line" style="gap:10px;flex-wrap:wrap">
        <input id="materialsSearch" style="flex:1;min-width:220px" placeholder="Search SO, client, item, material..." value="${escapeAttr(state.materialsSearch||"")}" />
        <select id="materialsReadinessFilter" style="min-width:190px">
          <option value="">All readiness statuses</option>
          ${["Not Requested","Requested","Partially Received","Ready","Not Required"].map(s=>`<option value="${s}" ${state.materialsReadinessFilter===s?"selected":""}>${s}</option>`).join("")}
        </select>
      </div>
      <div class="hint" style="margin-top:8px">${state.materialsLoading?"Loading materials overview...":`Showing ${groups.reduce((n,g)=>n+g.Items.length,0)} item(s) across ${groups.length} SO(s).`}</div>
      ${state.materialsError?`<div class="small bad" style="margin-top:8px">${escapeHtml(state.materialsError)}</div>`:""}
    </div>
    ${state.materialsLoading&&!data.groups?.length?'<div class="panel hint">Loading materials data...</div>':""}
    ${groups.map(group=>`
      <details class="panel" open style="margin-bottom:12px">
        <summary style="cursor:pointer;display:flex;gap:12px;align-items:center;flex-wrap:wrap">
          <b>SO ${escapeHtml(group.SONumber)}</b>
          <span class="small">${escapeHtml(group.ClientName||"")}</span>
          <span class="badge">${group.Items.length} item(s)</span>
          <span class="small">${Number(group.ReadyItemCount||0)} ready / ${Number(group.Items.length||0)}</span>
          ${group.ShortageLineCount?'<span class="badge warn">'+group.ShortageLineCount+' shortage line(s)</span>':""}
        </summary>
        ${group.ProjectSummary?`<div class="hint" style="margin:8px 0">${escapeHtml(group.ProjectSummary)}</div>`:""}
        ${group.Items.map(item=>`
          <div class="panel" style="margin:10px 0 0;padding:12px">
            <div class="line" style="justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap">
              <div><b>${escapeHtml(item.ItemID)}</b> — ${escapeHtml(item.ItemDescription||"Unnamed item")}
                <div class="small">${escapeHtml(item.ItemType||"")} ${item.ItemStatus?"• "+escapeHtml(item.ItemStatus):""}</div>
              </div>
              <div>${materialsReadinessBadge(item.Readiness)}</div>
            </div>
            ${(item.Materials||[]).length?`
              <div style="overflow-x:auto;margin-top:10px">
                <table style="width:100%;border-collapse:collapse;min-width:620px">
                  <thead><tr><th align="left">Material</th><th align="left">Specification</th><th align="right">Required</th><th align="right">Received</th><th align="right">Shortage</th><th align="left">Status</th></tr></thead>
                  <tbody>${item.Materials.map(m=>`
                    <tr>
                      <td>${escapeHtml(m.MaterialName||"—")}</td>
                      <td>${escapeHtml(m.Specification||"—")}</td>
                      <td align="right">${m.Status==="Not Required"?"—":materialsQty(m.QuantityRequired)+" "+escapeHtml(m.Unit||"")}</td>
                      <td align="right">${m.Status==="Not Required"?"—":materialsQty(m.QuantityReceived)+" "+escapeHtml(m.Unit||"")}</td>
                      <td align="right">${m.Status==="Not Required"?"—":materialsQty(m.QuantityRemaining)+" "+escapeHtml(m.Unit||"")}</td>
                      <td>${materialsReadinessBadge(m.Status)}</td>
                    </tr>`).join("")}</tbody>
                </table>
              </div>`:'<div class="hint" style="margin-top:10px">No material requirements have been added for this item.</div>'}
          </div>`).join("")}
      </details>`).join("")}
    ${!groups.length&&!state.materialsLoading?'<div class="panel hint">No active items match these filters.</div>':""}
  `;
  const search=$("materialsSearch");
  if(search) search.oninput=()=>{state.materialsSearch=search.value;const pos=search.selectionStart;renderMaterials();const next=$("materialsSearch");next.focus();try{next.setSelectionRange(pos,pos);}catch(_){}};
  const filter=$("materialsReadinessFilter");
  if(filter) filter.onchange=()=>{state.materialsReadinessFilter=filter.value;renderMaterials();};
  const refresh=$("btnRefreshMaterials");
  if(refresh) refresh.onclick=()=>loadMaterialsOverview(true);
}
async function loadMaterialsOverview(force){
  if(state.materialsLoading&&!force)return;
  state.materialsLoading=true;state.materialsError="";
  renderMaterials();
  try{
    const result=await api("getMaterialsOverview",{});
    state.materialsOverview=result;
    state.materialsError="";
  }catch(err){
    state.materialsError=err&&err.message?err.message:String(err);
  }finally{
    state.materialsLoading=false;
    if(state.page==="materials")renderMaterials();
  }
}
