// ปฏิทินวันสำคัญ/วันหยุด (ใช้ทั้งหน้าหลักและแอดมิน)
let calEvents = [], calHomework = [], calMonth = ymd(new Date()).slice(0, 7), calPicked = ymd(new Date());
const IS_ADMIN_PAGE = !!document.getElementById('admtab-random');
const $id = id => document.getElementById(id);

// สร้างหน้าใหม่ + ปุ่มเมนู หรือแท็บแอดมิน โดยไม่ต้องแก้ HTML เดิม
function mountSystem({ key, title, icon, desc, userHTML, adminHTML, open, openAdmin }) {
    if (IS_ADMIN_PAGE) {
        ADMIN_TABS.push(key);
        const btn = document.createElement('button');
        btn.id = `admtab-btn-${key}`;
        btn.className = 'tab';
        btn.innerHTML = `<i class="fa-solid ${icon}"></i> ${title}`;
        btn.onclick = () => { switchAdminMainTab(key); openAdmin(); };
        document.querySelector('.admin-tabs').appendChild(btn);
        $id('admtab-random').insertAdjacentHTML('afterend', `<div id="admtab-${key}" class="hidden"><div class="card card-pad space-y-4">${adminHTML}</div></div>`);
        return;
    }
    ALL_PAGES.push(`${key}-page`);
    $id('duty-page').insertAdjacentHTML('beforebegin', `<div id="${key}-page" class="hidden page animate-pop">
        <div class="page-head"><button onclick="goToPage('landing-page')" class="back"><i class="fa-solid fa-arrow-left"></i> กลับหน้าหลัก</button><h2>${title}</h2></div>
        <div class="card card-pad max-w-4xl mx-auto space-y-4">${userHTML}</div></div>`);
    const card = document.createElement('div');
    card.className = 'menu-card card';
    const grid = document.querySelector('.menu-grid');
    card.innerHTML = `<span class="no">${String(grid.children.length + 1).padStart(2, '0')}</span><div class="ring"><i class="fa-solid ${icon}"></i></div><h3>${title}</h3><p>${desc}</p>`;
    card.onclick = () => { goToPage(`${key}-page`); open(); };
    grid.appendChild(card);
}

async function loadCalendar() {
    const { data, error } = await _supabase.from('calendar_events').select('*').order('event_date');
    if (!error) calEvents = data || [];
    return error;
}

const holidayEvent = date => calEvents.find(e => e.event_date === date && e.is_holiday);
// คืนชื่อวันหยุด (รวมเสาร์-อาทิตย์) หรือ null ถ้าเป็นวันเรียน
const holidayName = date => holidayEvent(date)?.title || ([0, 6].includes(toDate(date).getDay()) ? 'วันเสาร์-อาทิตย์' : null);

async function openCalendar() {
    const [error, hw] = await Promise.all([loadCalendar(), _supabase.from('homework').select('*')]);
    if (error) showAlert('โหลดปฏิทินไม่สำเร็จ', dbErrorText(error), 'error');
    calHomework = hw.data || [];
    renderCalendar();
}

function renderCalendar() {
    const first = calMonth + '-01', d = toDate(first);
    const days = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const hwOn = date => calHomework.filter(h => String(h.deadline).slice(0, 10) === date);
    let cells = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'].map(n => `<b class="muted">${n}</b>`).join('') + '<i></i>'.repeat(d.getDay());
    for (let n = 1; n <= days; n++) {
        const date = `${calMonth}-${String(n).padStart(2, '0')}`;
        const events = calEvents.filter(e => e.event_date === date);
        const cls = [holidayName(date) ? 'off' : '', events.length ? 'has' : '', date === calPicked ? 'pick' : '', date === ymd(new Date()) ? 'today' : ''].join(' ');
        cells += `<button class="${cls}" onclick="pickDate('${date}')">${n}${events.length || hwOn(date).length ? '<em></em>' : ''}</button>`;
    }
    $id('cal-title').innerText = d.toLocaleDateString('th-TH', { month: 'long', year: 'numeric' });
    $id('cal-grid').innerHTML = cells;
    const items = [
        ...calEvents.filter(e => e.event_date.startsWith(calMonth)).map(e => ({ date: e.event_date, id: e.id, text: `${e.is_holiday ? '🔴 หยุด: ' : '⭐ '}${e.title}` })),
        ...calHomework.filter(h => String(h.deadline).startsWith(calMonth)).map(h => ({ date: String(h.deadline).slice(0, 10), text: `📚 ส่งการบ้าน: ${h.title}` }))
    ].sort((a, b) => a.date.localeCompare(b.date));
    $id('cal-list').innerHTML = items.map(i => `<div class="row-item"><p class="text-xs">${esc(thaiDate(i.date))}<br>${esc(i.text)}</p>${IS_ADMIN_PAGE && i.id ? `<button class="btn btn-danger btn-sm" onclick="deleteEvent(${Number(i.id)})">ลบ</button>` : ''}</div>`).join('') || '<div class="empty">เดือนนี้ยังไม่มีวันสำคัญ</div>';
    if ($id('cal-date')) $id('cal-date').value = calPicked;
}

function pickDate(date) { calPicked = date; renderCalendar(); }

function moveMonth(step) {
    const d = toDate(calMonth + '-01');
    d.setMonth(d.getMonth() + step);
    calMonth = ymd(d).slice(0, 7);
    renderCalendar();
}

async function addEvent() {
    const date = $id('cal-date').value, title = $id('cal-name').value.trim();
    if (!date || !title) return showAlert('ข้อมูลไม่ครบ', 'กรุณาใส่วันที่และชื่อ', 'warning');
    const { error } = await _supabase.from('calendar_events').insert([{ event_date: date, title, is_holiday: $id('cal-off').checked }]);
    if (error) return showAlert('บันทึกไม่สำเร็จ', dbErrorText(error), 'error');
    $id('cal-name').value = '';
    calMonth = date.slice(0, 7);
    openCalendar();
}

function deleteEvent(id) {
    showAlert('ยืนยันการลบ', 'ลบรายการนี้ใช่หรือไม่?', 'confirm', async () => {
        const { error } = await _supabase.from('calendar_events').delete().eq('id', id);
        if (error) return showAlert('ลบไม่สำเร็จ', dbErrorText(error), 'error');
        openCalendar();
    });
}

const CAL_HTML = `<div class="flex justify-between items-center"><button class="btn btn-ghost btn-sm" onclick="moveMonth(-1)">‹</button><b id="cal-title"></b><button class="btn btn-ghost btn-sm" onclick="moveMonth(1)">›</button></div>
    <div id="cal-grid" class="cal-grid"></div><div id="cal-list" class="space-y-2"></div>`;
mountSystem({
    key: 'calendar', title: 'ปฏิทิน', icon: 'fa-calendar', desc: 'วันหยุดและวันสำคัญ', userHTML: CAL_HTML, open: openCalendar, openAdmin: openCalendar,
    adminHTML: `<div class="grid grid-cols-1 md:grid-cols-2 gap-3"><input id="cal-date" type="date" class="input"><input id="cal-name" class="input" placeholder="ชื่อวันหยุด / วันสำคัญ"></div>
        <label class="text-xs flex gap-2"><input id="cal-off" type="checkbox"> เป็นวันหยุด</label>
        <button class="btn btn-gold btn-sm" onclick="addEvent()">เพิ่มลงปฏิทิน</button>${CAL_HTML}`
});
