const STORAGE_KEY = "bloom-expense-tracker-v1";
const categories = {
  expense: ["Food & Drinks", "Transport", "Shopping", "Bills", "Education", "Health", "Entertainment", "Other"],
  income: ["Salary", "Allowance", "Freelance", "Gift", "Other income"]
};
const categoryIcons = {
  "Food & Drinks":"☕","Transport":"🚌","Shopping":"🛍️","Bills":"🧾","Education":"📚",
  "Health":"♡","Entertainment":"♫","Other":"✦","Salary":"💼","Allowance":"💌",
  "Freelance":"💻","Gift":"🎁","Other income":"＋"
};
let transactions = loadTransactions();
let showAll = false;

const $ = id => document.getElementById(id);
const money = value => "Rs. " + Number(value).toLocaleString("en-LK", {minimumFractionDigits:2, maximumFractionDigits:2});
const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
};
function loadTransactions() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveTransactions() { localStorage.setItem(STORAGE_KEY, JSON.stringify(transactions)); }
function formatDate(date) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-GB", {day:"2-digit", month:"short", year:"numeric"});
}
function updateCategoryOptions() {
  const type = document.querySelector('input[name="type"]:checked').value;
  $("category").innerHTML = categories[type].map(c => `<option value="${c}">${c}</option>`).join("");
}
function renderSummary() {
  const income = transactions.filter(t=>t.type==="income").reduce((s,t)=>s+t.amount,0);
  const expense = transactions.filter(t=>t.type==="expense").reduce((s,t)=>s+t.amount,0);
  $("total-income").textContent = money(income);
  $("total-expense").textContent = money(expense);
  $("total-balance").textContent = money(income-expense);
}
function renderTransactions() {
  const filter = $("filter-type").value;
  const sorted = [...transactions].sort((a,b)=>b.date.localeCompare(a.date) || b.createdAt-a.createdAt);
  const filtered = sorted.filter(t=>filter==="all" || t.type===filter);
  const visible = showAll ? filtered : filtered.slice(0,6);
  $("transaction-rows").innerHTML = visible.map(t => `
    <tr>
      <td><div class="transaction-name"><span class="transaction-icon">${categoryIcons[t.category] || "✦"}</span>${escapeHTML(t.title)}</div></td>
      <td><span class="category-pill">${escapeHTML(t.category)}</span></td>
      <td>${formatDate(t.date)}</td>
      <td class="${t.type==="income"?"positive":"negative"}">${t.type==="income"?"+":"−"} ${money(t.amount)}</td>
      <td><button class="delete-btn" data-delete="${t.id}" title="Delete transaction" aria-label="Delete transaction">×</button></td>
    </tr>`).join("");
  $("empty-transactions").classList.toggle("hidden", visible.length>0);
  $("view-all").classList.toggle("hidden", filtered.length<=6);
  $("view-all").innerHTML = showAll ? "Show less ↑" : "View all →";
}
function renderChart() {
  const now = new Date();
  const months = [];
  for(let i=5;i>=0;i--) {
    const d = new Date(now.getFullYear(), now.getMonth()-i, 1);
    months.push({key:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`, label:d.toLocaleDateString("en",{month:"short"}), total:0});
  }
  transactions.filter(t=>t.type==="expense").forEach(t=>{
    const m=months.find(m=>m.key===t.date.slice(0,7)); if(m) m.total+=t.amount;
  });
  const max=Math.max(...months.map(m=>m.total),1);
  $("monthly-chart").innerHTML=months.map(m=>`
    <div class="bar-item" title="${money(m.total)}">
      <div class="bar" style="height:${Math.max(m.total/max*100,m.total?5:2)}%"></div><span>${m.label}</span>
    </div>`).join("");
}
function renderCategories() {
  const totals={};
  transactions.filter(t=>t.type==="expense").forEach(t=>totals[t.category]=(totals[t.category]||0)+t.amount);
  const entries=Object.entries(totals).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const total=entries.reduce((s,e)=>s+e[1],0);
  $("category-breakdown").innerHTML=entries.length ? entries.map(([name,value])=>`
    <div class="category-row">
      <span class="cat-icon">${categoryIcons[name]||"✦"}</span>
      <div><div class="cat-name">${escapeHTML(name)}</div><div class="cat-track"><div class="cat-fill" style="width:${total?value/total*100:0}%"></div></div></div>
      <span class="cat-value">${money(value)}</span>
    </div>`).join("") : '<div class="empty-state small-empty">Add expenses to see your breakdown.</div>';
}
function render() { renderSummary(); renderTransactions(); renderChart(); renderCategories(); }
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function openModal() {
  $("modal-backdrop").classList.add("show");
  $("modal-backdrop").setAttribute("aria-hidden","false");
  $("date").value=todayISO();
  updateCategoryOptions();
  setTimeout(()=>$("title").focus(),50);
}
function closeModal() {
  $("modal-backdrop").classList.remove("show");
  $("modal-backdrop").setAttribute("aria-hidden","true");
  $("transaction-form").reset();
  updateCategoryOptions();
}
$("open-modal").addEventListener("click",openModal);
$("empty-add").addEventListener("click",openModal);
$("close-modal").addEventListener("click",closeModal);
$("modal-backdrop").addEventListener("click",e=>{if(e.target===$("modal-backdrop"))closeModal();});
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeModal();});
document.querySelectorAll('input[name="type"]').forEach(r=>r.addEventListener("change",updateCategoryOptions));
$("transaction-form").addEventListener("submit",e=>{
  e.preventDefault();
  const data=new FormData(e.currentTarget);
  const amount=Number(data.get("amount"));
  if(!Number.isFinite(amount)||amount<=0){alert("Please enter an amount greater than zero.");return;}
  transactions.push({
    id: (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()+Math.random())),
    type:data.get("type"), title:String(data.get("title")).trim(),
    amount, category:data.get("category"), date:data.get("date"), createdAt:Date.now()
  });
  saveTransactions(); render(); closeModal();
});
$("transaction-rows").addEventListener("click",e=>{
  const button=e.target.closest("[data-delete]");
  if(!button)return;
  const item=transactions.find(t=>t.id===button.dataset.delete);
  if(item && confirm(`Delete "${item.title}"?`)) {
    transactions=transactions.filter(t=>t.id!==item.id); saveTransactions(); render();
  }
});
$("filter-type").addEventListener("change",()=>{showAll=false;renderTransactions();});
$("view-all").addEventListener("click",()=>{showAll=!showAll;renderTransactions();});
$("today-label").textContent=new Date().toLocaleDateString("en",{weekday:"long",month:"long",day:"numeric"}).toUpperCase();
updateCategoryOptions();
render();
