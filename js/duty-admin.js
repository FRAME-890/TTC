// ==========================================================
//  duty-admin.js — แอดมินเช็กชื่อเวรได้ทุกวัน + สถิติสะสม
// ==========================================================
let adminDutyDate = ymd(new Date());
const DUTY_STATUS = [['ทำเวร', 'ทำแล้ว', 'p-ok'], ['ไม่ทำเวร', 'ไม่ทำ', 'p-no'], ['ลา', 'ลา', 'p-leave']];

function renderAdminDutyCheck() {
    const $ = id => document.getElementById(id);
    $('adm-duty-date').value = adminDutyDate;
    $('adm-duty-title').innerText = `${thaiDate(adminDutyDate)} · ${weekLabel(adminDutyDate)}${holidayName(adminDutyDate) ? ` · วันหยุด: ${holidayName(adminDutyDate)}` : ''}`;
    $('adm-duty-thisweek').innerText = weekLabel(ymd(new Date()));

    const monday = mondayOf(adminDutyDate);
    $('adm-duty-days').innerHTML = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสฯ', 'ศุกร์'].map((n, i) => {
        const d = addDays(monday, i);
        return `<button onclick="setAdminDutyDate('${d}')" class="tab ${d === adminDutyDate ? 'on' : ''}">${n}</button>`;
    }).join('');

    const members = dutyMembers(adminDutyDate);
    $('adm-duty-members').innerHTML = members.length === 0
        ? '<div class="empty">ไม่มีสมาชิกเวรในวันนี้</div>'
        : members.map((m, i) => `
            <div class="inset p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p class="text-xs font-semibold">${i + 1}. ${esc(m.name)}</p>
                <div class="pill3 w-full sm:w-52">${DUTY_STATUS.map(([v, label, cls]) =>
                    `<button type="button" class="${m.status === v ? cls : ''}" onclick="markDuty(${i},'${v}')">${label}</button>`).join('')}</div>
            </div>`).join('');

    const stats = new Map();
    const month = adminDutyDate.slice(0, 7);
    const rows = dutyHistory.filter(r => statsMode === 'week'
        ? mondayOf(r.duty_date) === monday : r.duty_date.slice(0, 7) === month);
    $('adm-stats-title').innerText = statsMode === 'week'
        ? `${weekLabel(adminDutyDate)} (เริ่ม ${thaiDate(monday)})`
        : 'เดือน' + toDate(adminDutyDate).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
    ['week', 'month'].forEach(m => $('adm-stats-' + m).classList.toggle('on', m === statsMode));
    rows.forEach(r => {
        const s = stats.get(String(r.student_id)) || { name: r.student_name, 'ทำเวร': 0, 'ไม่ทำเวร': 0, 'ลา': 0 };
        s.name = r.student_name;
        s[r.status]++;
        stats.set(String(r.student_id), s);
    });
    $('adm-duty-stats').innerHTML = stats.size === 0
        ? '<tr><td colspan="4"><div class="empty">ไม่มีข้อมูลในช่วงนี้</div></td></tr>'
        : [...stats].sort((a, b) => a[0].localeCompare(b[0], 'th', { numeric: true })).map(([, s]) =>
            `<tr><td>${esc(s.name)}</td><td>${s['ทำเวร']}</td><td>${s['ไม่ทำเวร']}</td><td>${s['ลา']}</td></tr>`).join('');
}

function setAdminDutyDate(date) {
    if (!date) return;
    adminDutyDate = date;
    renderAdminDutyCheck();
}

async function refreshAdminDuty() {
    await Promise.all([loadDutyHistory(), loadCalendar()]);
    renderAdminDutyCheck();
    renderAdminDutyList();
    calculateWeeklyReportDashboard();
}

async function markDuty(i, status) {
    const member = dutyMembers(adminDutyDate)[i];
    if (member && await saveDutyStatus(adminDutyDate, [member], status)) await refreshAdminDuty();
}

// เติมเฉพาะคนที่ยังไม่ได้เช็ก ไม่ทับ "ลา" หรือ "ไม่ทำ" ที่บันทึกไว้แล้ว
async function markAllDuty() {
    const rest = dutyMembers(adminDutyDate).filter(m => !m.status);
    if (rest.length && await saveDutyStatus(adminDutyDate, rest, 'ทำเวร')) await refreshAdminDuty();
}

// ---------------- สรุปสถิติ ----------------
let statsMode = 'week';

function toggleDutyStats() {
    document.getElementById('adm-stats-card').classList.toggle('hidden');
}

function setStatsMode(mode) {
    statsMode = mode;
    renderAdminDutyCheck();
}
