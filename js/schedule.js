// ตารางเรียน + สถานะคาบปัจจุบัน
let classes = [], classTimer = null;
const hm = t => String(t).slice(0, 5);

async function openSchedule() {
    const [res] = await Promise.all([_supabase.from('class_schedule').select('*').order('day').order('start_time'), loadCalendar()]);
    if (res.error) showAlert('โหลดตารางเรียนไม่สำเร็จ', dbErrorText(res.error), 'error');
    classes = res.data || [];
    renderSchedule();
    clearInterval(classTimer);
    if (!IS_ADMIN_PAGE) classTimer = setInterval(renderSchedule, 15000);
}

function classStatus(now) {
    const off = holidayName(ymd(now));
    if (off) return ['วันนี้เป็นวันหยุด', off];
    const list = classes.filter(c => c.day === now.getDay());
    if (!list.length) return ['ยังไม่มีตารางของวันนี้', ''];
    const t = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const cur = list.find(c => hm(c.start_time) <= t && t < hm(c.end_time));
    if (cur) return [`กำลังเรียน: ${cur.subject}`, `${hm(cur.start_time)}–${hm(cur.end_time)} ${cur.teacher || ''} ${cur.room || ''}`];
    const next = list.find(c => hm(c.start_time) > t);
    if (!next) return ['เลิกเรียนแล้ว', ''];
    return [t < hm(list[0].start_time) ? 'ยังไม่เริ่มเรียน' : 'ตอนนี้เป็นคาบว่าง', `ต่อไป ${next.subject} เวลา ${hm(next.start_time)}`];
}

function renderSchedule() {
    if ($id('class-now')) {
        const [head, sub] = classStatus(new Date());
        $id('class-now').innerHTML = `<p class="text-xs muted">${esc(thaiDate(ymd(new Date())))}</p><h3>${esc(head)}</h3><p class="text-xs">${esc(sub)}</p>`;
    }
    $id('class-table').innerHTML = ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'].map((name, i) => `
        <div class="inset p-3"><span class="day-chip">วัน${name}</span>${classes.filter(c => c.day === i + 1).map(c => `
            <div class="row-item mt-2"><p class="text-xs"><b>${hm(c.start_time)}–${hm(c.end_time)}</b> ${esc(c.subject)}<br><span class="muted">${esc(c.teacher || '')} ${esc(c.room || '')}</span></p>
            ${IS_ADMIN_PAGE ? `<button class="btn btn-danger btn-sm" onclick="deleteClass(${Number(c.id)})">ลบ</button>` : ''}</div>`).join('') || '<p class="text-xs faint mt-2">ยังไม่มีข้อมูล</p>'}</div>`).join('');
}

async function addClass() {
    const v = id => $id(id).value.trim();
    const row = { day: Number(v('cl-day')), start_time: v('cl-start'), end_time: v('cl-end'), subject: v('cl-subject'), teacher: v('cl-teacher'), room: v('cl-room') };
    if (!row.subject || !row.start_time || !(row.end_time > row.start_time)) return showAlert('ข้อมูลไม่ถูกต้อง', 'ใส่ชื่อวิชา และเวลาเลิกต้องหลังเวลาเริ่ม', 'warning');
    const { error } = await _supabase.from('class_schedule').insert([row]);
    if (error) return showAlert('บันทึกไม่สำเร็จ', dbErrorText(error), 'error');
    $id('cl-subject').value = '';
    openSchedule();
}

function deleteClass(id) {
    showAlert('ยืนยันการลบ', 'ลบคาบนี้ใช่หรือไม่?', 'confirm', async () => {
        const { error } = await _supabase.from('class_schedule').delete().eq('id', id);
        if (error) return showAlert('ลบไม่สำเร็จ', dbErrorText(error), 'error');
        openSchedule();
    });
}

mountSystem({
    key: 'schedule', title: 'ตารางเรียน', icon: 'fa-clock', desc: 'ตอนนี้เรียนวิชาอะไร', open: openSchedule, openAdmin: openSchedule,
    userHTML: '<div id="class-now" class="inset p-4 text-center"></div><div id="class-table" class="space-y-3"></div>',
    adminHTML: `<div class="grid grid-cols-2 md:grid-cols-3 gap-3">
        <select id="cl-day" class="input">${['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์'].map((n, i) => `<option value="${i + 1}">${n}</option>`).join('')}</select>
        
        <label class="text-xs font-semibold">เวลาเริ่ม<input id="cl-start" type="time" class="input mt-2"></label><label class="text-xs font-semibold">เวลาเลิก<input id="cl-end" type="time" class="input mt-2"></label>
        <input id="cl-subject" class="input" placeholder="วิชา"><input id="cl-teacher" class="input" placeholder="ครูผู้สอน"><input id="cl-room" class="input" placeholder="ห้อง"></div>
        <button class="btn btn-gold btn-sm" onclick="addClass()">เพิ่มคาบ</button><div id="class-table" class="space-y-3"></div>`
});
