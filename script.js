const clock = document.getElementById("clock");
const alarmTimeInput = document.getElementById("alarmTime");
const setBtn = document.getElementById("setBtn");
const cancelBtn = document.getElementById("cancelBtn"); 
const snoozeBtn = document.getElementById("snoozeBtn"); 
const alarmList = document.getElementById("alarmList");

const alarmModal = document.getElementById("alarmModal");
const stopAlarmBtn = document.getElementById("stopAlarm");
const modalSnoozeBtn = document.getElementById("modalSnoozeBtn");

const alarmAudio = document.getElementById("alarmAudio");

let alarms = [];
let ringingAlarmId = null;


function pad(n) { return String(n).padStart(2, "0"); }

function nowTimeString24() {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}


function nextTimestampFromHHMM(hhmm) {
  const [h, m] = hhmm.split(":").map(Number);
  const now = new Date();
  const alarm = new Date(now);
  alarm.setHours(h, m, 0, 0);
  if (alarm.getTime() <= now.getTime()) {
    alarm.setDate(alarm.getDate() + 1);
  }
  return alarm.getTime();
}


function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2,7);
}


function saveAlarms() {
  const payload = alarms.map(a => ({ id: a.id, timeStr: a.timeStr }));
  localStorage.setItem("alarms_v1", JSON.stringify(payload));
}
function loadAlarms() {
  const raw = localStorage.getItem("alarms_v1");
  if (!raw) return;
  try {
    const list = JSON.parse(raw);
    list.forEach(item => {
      
      scheduleAlarm(item.timeStr, item.id);
    });
  } catch(e) {
    console.warn("Failed to load alarms:", e);
  }
}


function renderAlarms() {
  alarmList.innerHTML = "";
  if (alarms.length === 0) {
    const placeholder = document.createElement("li");
    placeholder.textContent = "No active alarms";
    placeholder.style.opacity = "0.55";
    alarmList.appendChild(placeholder);
    cancelBtn.disabled = true;
  } else {
    cancelBtn.disabled = false;
  }

  alarms.forEach(a => {
    const li = document.createElement("li");
    li.className = "alarm-item";
    li.dataset.id = a.id;

    const timeSpan = document.createElement("span");
    timeSpan.textContent = ` ${a.timeStr}`;
    timeSpan.style.marginRight = "8px";

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.textContent = "✖";
    removeBtn.title = "Remove this alarm";
    removeBtn.style.marginLeft = "8px";
    removeBtn.addEventListener("click", () => {
      removeAlarm(a.id);
    });

    li.appendChild(timeSpan);
    li.appendChild(removeBtn);
    alarmList.appendChild(li);
  });
}


function scheduleAlarm(timeStr, providedId = null) {

  const id = providedId || genId();
  const ts = nextTimestampFromHHMM(timeStr);
  const delay = ts - Date.now();

  
  const safeDelay = delay > 0 ? delay : delay + 24*60*60*1000;

  
  const existing = alarms.find(a => a.id === id);
  if (existing) {
    if (existing.timeoutId) clearTimeout(existing.timeoutId);
  }

  const timeoutId = setTimeout(() => {
    fireAlarm(id);
  }, safeDelay);

  
  const alarmObj = { id, timeStr, timestamp: Date.now() + safeDelay, timeoutId };
  const idx = alarms.findIndex(a => a.id === id);
  if (idx >= 0) alarms[idx] = alarmObj; else alarms.push(alarmObj);

  saveAlarms();
  renderAlarms();
  
  setBtn.classList.add("btn-success");
  setTimeout(() => setBtn.classList.remove("btn-success"), 700);
}


function removeAlarm(id) {
  const idx = alarms.findIndex(a => a.id === id);
  if (idx === -1) return;
  const a = alarms[idx];
  if (a.timeoutId) clearTimeout(a.timeoutId);
  alarms.splice(idx, 1);
  saveAlarms();
  renderAlarms();
}


function clearAllAlarms() {
  alarms.forEach(a => { if (a.timeoutId) clearTimeout(a.timeoutId); });
  alarms = [];
  saveAlarms();
  renderAlarms();
}


function fireAlarm(id) {
  
  const alarm = alarms.find(a => a.id === id);
  if (!alarm) return;
  ringingAlarmId = id;

  
  alarmModal.classList.remove("hidden");
  alarmModal.setAttribute("aria-hidden", "false");
  stopAlarmBtn.disabled = false;
  modalSnoozeBtn.disabled = false;
  snoozeBtn.disabled = false; 
  stopAlarmBtn.classList.add("btn-danger");

  
  alarmAudio.loop = true;
  alarmAudio.play().catch(err => {
    
    console.warn("Audio play blocked:", err);
  });
}

function stopRinging() {
  
  alarmAudio.pause();
  alarmAudio.currentTime = 0;
  alarmModal.classList.add("hidden");
  alarmModal.setAttribute("aria-hidden", "true");
  stopAlarmBtn.disabled = true;
  modalSnoozeBtn.disabled = true;
  snoozeBtn.disabled = true;

  stopAlarmBtn.classList.remove("btn-danger");
  ringingAlarmId = null;
}


function snoozeMinutes(minutes = 5) {
  if (!ringingAlarmId) return;
  
  stopRinging();

  const d = new Date();
  d.setMinutes(d.getMinutes() + minutes);
  const hhmm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  scheduleAlarm(hhmm);
  alert(`Snoozed for ${minutes} minutes (next at ${hhmm})`);
}


function startClock() {
  function tick() {
    const now = new Date();
    clock.textContent = now.toLocaleTimeString("en-US", { hour12: false });
  }
  tick();
  setInterval(tick, 1000);
}


setBtn.addEventListener("click", () => {
  const val = alarmTimeInput.value;
  if (!val) return alert("Please choose a valid time (HH:MM).");
  
  const hhmm = val.slice(0,5);
  scheduleAlarm(hhmm);
  alarmTimeInput.value = "";
});

cancelBtn.addEventListener("click", () => {
  if (!alarms.length) return;
  if (!confirm("Clear all alarms?")) return;
  clearAllAlarms();
  stopRinging();
});

snoozeBtn.addEventListener("click", () => {
  if (!ringingAlarmId) return alert("No alarm is ringing to snooze.");
  snoozeMinutes(5);
});

stopAlarmBtn.addEventListener("click", () => {
  if (ringingAlarmId) {
    removeAlarm(ringingAlarmId);
  }
  stopRinging();
});

modalSnoozeBtn.addEventListener("click", () => {
  if (!ringingAlarmId) return;
  snoozeMinutes(5);
});


(function init() {
  
  stopAlarmBtn.disabled = true;
  modalSnoozeBtn.disabled = true;
  snoozeBtn.disabled = true;
  cancelBtn.disabled = true;

  renderAlarms();
  loadAlarms(); 
  startClock();
})();
