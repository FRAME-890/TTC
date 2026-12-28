// ==========================================================
//  duty-history.js — ประวัติเวรสะสม เลขสัปดาห์ และคัดลอกรายชื่อ
//  เก็บใน duty_history หนึ่งแถวต่อคนต่อวัน ไม่มีการลบ
// ==========================================================
let dutyHistory = [];
let dutyWeek1 = null;

const DUTY_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const toDate = s => new Date(s + 'T12:00:00');
const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
const mondayOf = s => addDays(s, -((toDate(s).getDay() + 6) % 7));
const weekNo = s => Math.round((toDate(mondayOf(s)) - toDate(mondayOf(dutyWeek1))) / 6048e5) + 1;
const weekLabel = s => weekNo(s) > 0 ? `สัปดาห์ที่ ${weekNo(s)}` : 'ก่อนสัปดาห์ที่ 1';
const thaiDate = s => toDate(s).toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' });

async function loadDutyHistory() {
    let all = [];
    // ดึงทีละ 1000 แถว เพราะประวัติจะยาวขึ้นเรื่อยๆ
    for (let from = 0; ; from += 1000) {
        const { data, error } = await _supabase.from('duty_history').select('*')
            .order('duty_date').order('student_id').range(from, from + 999);
        if (error) { showAlert('โหลดประวัติเวรไม่สำเร็จ', dbErrorText(error), 'error'); break; }
        all = all.concat(data || []);
        if (!data || data.length < 1000) break;
    }
    dutyHistory = all;
    const { data } = await _supabase.from('duty_settings').select('week1_date').eq('id', 1).maybeSingle();
    dutyWeek1 = (data && data.week1_date) || (all[0] && all[0].duty_date) || ymd(new Date());
    const monday = mondayOf(ymd(new Date()));
    doneChecklistData = all.filter(r => mondayOf(r.duty_date) === monday);
}

const historyOf = date => new Map(dutyHistory.filter(r => r.duty_date === date).map(r => [String(r.student_id), r]));

// คนในเวรของวันนั้น + คนที่เคยถูกบันทึกไว้ในวันนั้น (แม้จะออกจากเวรไปแล้ว)
function dutyMembers(date) {
    const day = DUTY_DAYS[toDate(date).getDay()];
    const saved = historyOf(date);
    const list = dutyRegistrations.filter(r => r.day_name_en.toLowerCase() === day)
        .map(r => ({ id: String(r.student_id), name: r.student_name }));
    saved.forEach((r, id) => { if (!list.some(m => m.id === id)) list.push({ id, name: r.student_name }); });
    return list.map(m => ({ ...m, status: saved.has(m.id) ? saved.get(m.id).status : null }));
}

function dutyReportText(date) {
    const lines = dutyMembers(date).map((m, i) => `${i + 1}.${m.name}${m.status ? ' ' + m.status : ''}`);
    return [`เวร${thaiDate(date)} (${weekLabel(date)})`, ...lines].join('\n');
}

async function copyDutyList(date) {
    if (!dutyMembers(date).length) return showAlert('ยังไม่มีรายชื่อ', 'วันนี้ยังไม่มีสมาชิกเวร', 'warning');
    const text = dutyReportText(date);
    try {
        await navigator.clipboard.writeText(text);
    } catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        ta.remove();
        if (!ok) return showAlert('คัดลอกไม่ได้', 'เบราว์เซอร์ไม่อนุญาตให้คัดลอก', 'error');
    }
    showAlert('คัดลอกแล้ว', 'คัดลอกรายชื่อเวรเรียบร้อย', 'success');
}

async function saveDutyStatus(date, members, status) {
    const rows = members.map(m => ({
        duty_date: date, student_id: m.id, student_name: m.name,
        day_name_en: DUTY_DAYS[toDate(date).getDay()],
        status: typeof status === 'function' ? status(m) : status,
        updated_at: new Date().toISOString()
    }));
    const { error } = await _supabase.from('duty_history').upsert(rows, { onConflict: 'duty_date,student_id' });
    if (error) showAlert('บันทึกไม่สำเร็จ', dbErrorText(error), 'error');
    return !error;
}
