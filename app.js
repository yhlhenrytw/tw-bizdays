const STORAGE_KEY = 'tw-bizdays.v1';
const el = (id)=>document.getElementById(id);

const ui = {
  startDate: el('startDate'),
  startRule: el('startRule'),
  days: el('days'),
  weekend: el('weekend'),
  holidays: el('holidays'),
  btnCalc: el('btnCalc'),
  btnCopy: el('btnCopy'),
  btnShare: el('btnShare'),
  btnReset: el('btnReset'),
  errors: el('errors'),
  result: el('result'),
  ver: el('ver'),
};

let state = {
  startDate: '',
  startRule: 'next',
  days: 3,
  weekend: 'sat-sun',
  holidays: '',
};

function save(){ localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
function load(){
  if (location.hash && location.hash.startsWith('#s=')){
    const payload = location.hash.slice(3);
    try{
      const json = decodeURIComponent(escape(atob(payload)));
      const s = JSON.parse(json);
      if (s && typeof s === 'object') return s;
    } catch {}
  }
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

function parseDate(s){
  if (!s) return null;
  const d = new Date(s + 'T00:00:00');
  return isNaN(d) ? null : d;
}
function iso(d){
  const y=d.getFullYear();
  const m=String(d.getMonth()+1).padStart(2,'0');
  const da=String(d.getDate()).padStart(2,'0');
  return `${y}-${m}-${da}`;
}
function isWeekend(d, mode){
  const day = d.getDay(); // 0 Sun .. 6 Sat
  if (mode === 'sun') return day === 0;
  return day === 0 || day === 6;
}
function parseHolidaySet(text){
  const set = new Set();
  for (const line of (text||'').split(/\r?\n/)){
    const s = line.trim();
    if (!s) continue;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) set.add(s);
  }
  return set;
}

function syncFromUI(){
  state.startDate = ui.startDate.value;
  state.startRule = ui.startRule.value;
  state.days = Number(ui.days.value);
  state.weekend = ui.weekend.value;
  state.holidays = ui.holidays.value;
}
function render(){
  ui.startDate.value = state.startDate || '';
  ui.startRule.value = state.startRule || 'next';
  ui.days.value = String(state.days ?? 3);
  ui.weekend.value = state.weekend || 'sat-sun';
  ui.holidays.value = state.holidays || '';
  save();
}

function addBizDays(startDate, n, weekendMode, holidaySet, startRule){
  // returns endDate (inclusive of counted days)
  let d = new Date(startDate);
  if (startRule === 'next') d.setDate(d.getDate()+1);

  let counted = 0;
  while (counted < n){
    const s = iso(d);
    const holiday = holidaySet.has(s);
    if (!isWeekend(d, weekendMode) && !holiday){
      counted++;
      if (counted >= n) break;
    }
    d.setDate(d.getDate()+1);
  }
  return d;
}

function calc(){
  syncFromUI();
  save();

  const errs = [];
  const sd = parseDate(state.startDate);
  if (!sd) errs.push('請選擇起算日。');
  const n = Math.floor(Number(state.days));
  if (!isFinite(n) || n < 0) errs.push('工作天數必須是 0 以上的整數。');

  const holidaySet = parseHolidaySet(state.holidays);

  ui.errors.innerHTML = errs.map(e=>`<div>• ${e}</div>`).join('');
  if (errs.length){
    ui.result.classList.add('empty');
    ui.result.textContent = '請先修正上方錯誤。';
    ui.btnCopy.disabled = true;
    return;
  }

  if (n === 0){
    ui.result.classList.remove('empty');
    ui.result.innerHTML = `<b>結果日期：</b> ${state.startDate}<br/><span class="muted">（N=0，結果就是起算日本身）</span>`;
    ui.btnCopy.disabled = false;
    ui.btnCopy.onclick = async()=>{
      await navigator.clipboard.writeText(`工作天倒數結果：${state.startDate}`);
    };
    return;
  }

  const end = addBizDays(sd, n, state.weekend, holidaySet, state.startRule);
  const endISO = iso(end);

  // Build explanation
  const ruleText = state.startRule === 'next' ? '從隔天開始算' : '從當天開始算';
  const wkText = state.weekend === 'sun' ? '排除週日' : '排除週六、週日';
  const hCount = holidaySet.size;

  ui.result.classList.remove('empty');
  ui.result.innerHTML = `
    <div style="font-size:14px; line-height:1.7">
      <div><b>結果日期：</b> <span style="font-size:20px">${endISO}</span></div>
      <div style="margin-top:8px; color: rgba(233,247,255,.75)">
        規則：${ruleText} · ${wkText} · 自訂假日 ${hCount} 天
      </div>
    </div>
  `;

  const copyText = `工作天倒數：起算日 ${state.startDate}，${ruleText}，N=${n}，結果 ${endISO}`;
  ui.btnCopy.disabled = false;
  ui.btnCopy.onclick = async()=>{
    await navigator.clipboard.writeText(copyText);
    ui.btnCopy.textContent = '已複製';
    setTimeout(()=>ui.btnCopy.textContent='複製結果文字', 1000);
  };
}

ui.btnCalc.addEventListener('click', calc);
ui.btnShare.addEventListener('click', async ()=>{
  syncFromUI();
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
  const url = `${location.origin}${location.pathname}#s=${payload}`;
  await navigator.clipboard.writeText(url);
  ui.btnShare.textContent = '已複製';
  setTimeout(()=>ui.btnShare.textContent='複製分享連結', 1200);
});
ui.btnReset.addEventListener('click', ()=>{
  if (!confirm('重設這個 App 的所有資料？')) return;
  localStorage.removeItem(STORAGE_KEY);
  location.hash='';
  location.reload();
});

// init
const loaded = load();
if (loaded) state = { ...state, ...loaded };
ui.ver.textContent = `v1 · ${new Date().toISOString().slice(0,10)}`;
render();
