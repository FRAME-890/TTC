// ==========================================================
//  profile.js — รูปโปรไฟล์ + ทางลัดเข้าหน้าแอดมิน
// ==========================================================
function paintAvatar(photo) {
    const av = document.getElementById('nav-avatar');
    av.style.backgroundImage = photo ? `url("${photo}")` : '';
    av.innerText = photo ? '' : (userData.name || '?').trim().charAt(0);
}

async function showProfile() {
    const id = String(userData.student_id);
    document.getElementById('nav-info').classList.toggle('admin', userData.role === 'admin');
    paintAvatar(null);
    const { data } = await _supabase.from('profile_photos').select('photo').eq('student_id', id).maybeSingle();
    // กันรูปคนเก่าโผล่ ถ้าออกจากระบบ/สลับบัญชีระหว่างโหลด
    if (data && userData && String(userData.student_id) === id) paintAvatar(data.photo);
}

function pickAvatar() {
    document.getElementById('avatar-file').click();
}

// ตัดเป็นสี่เหลี่ยมจัตุรัสตรงกลาง ย่อเหลือ 240px ก่อนบันทึก
async function saveAvatar(input) {
    const file = input.files[0];
    input.value = '';
    if (!file || !userData) return;
    let photo;
    try {
        const img = await createImageBitmap(file);
        const side = Math.min(img.width, img.height), canvas = document.createElement('canvas');
        canvas.width = canvas.height = 240;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, 240, 240);
        ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 240, 240);
        photo = canvas.toDataURL('image/jpeg', 0.85);
    } catch (e) {
        return showAlert('เปิดรูปไม่ได้', 'กรุณาเลือกไฟล์รูปภาพ เช่น JPG หรือ PNG', 'warning');
    }
    const { error } = await _supabase.from('profile_photos').upsert({ student_id: String(userData.student_id), photo });
    if (error) return showAlert('บันทึกรูปไม่สำเร็จ', dbErrorText(error), 'error');
    paintAvatar(photo);
}

function openAdminFromPill() {
    if (!userData || userData.role !== 'admin') return;
    sessionStorage.setItem('thaiticket_admin_code', userData.student_id);
    location.href = 'admin/';
}
