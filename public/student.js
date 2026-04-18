
const usn=new URLSearchParams(window.location.search).get('usn')||'';
document.getElementById('usnLabel').textContent=`USN: ${usn}`;

let pendingBookId=null, currentBookTab='all';
let requestStatusMap={}, dueDatesMap={}, holidays={};
let borrowChartInst=null, popularChartInst=null;
let calYear=new Date().getFullYear(), calMonth=new Date().getMonth();

function toast(msg,type='success'){const t=document.getElementById('toast');t.textContent=msg;t.className=`toast ${type} show`;setTimeout(()=>t.classList.remove('show'),3200);}
function logout(){window.location.href='login.html';}

function showSection(sec,btn){
  document.querySelectorAll('.section').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById(sec).classList.add('active');
  if(btn) btn.classList.add('active');
  if(sec==='books')       loadRequestStatuses().then(()=>loadBookTab(currentBookTab));
  if(sec==='mybooks')     { fetchMyBooks(); fetchRejected(); fetchUnpaidBanner(); }
  if(sec==='finehistory') fetchFineHistory();
  if(sec==='history')     fetchHistory();
  if(sec==='calendar')    fetchCalendarData();
  if(sec==='profile')     fetchProfile();
  if(sec==='graph')       fetchStats();
}

/* BOOK TABS */
function switchBookTab(tab,btn){
  currentBookTab=tab;
  document.querySelectorAll('.book-tabs .tab-btn').forEach(b=>b.classList.remove('active'));
  if(btn) btn.classList.add('active');
  ['all','subject','author','shelf','premium'].forEach(t=>document.getElementById(`tab-${t}`).style.display=t===tab?'block':'none');
  document.getElementById('bookSearch').value='';
  loadRequestStatuses().then(()=>loadBookTab(tab));
}
function loadBookTab(tab){
  if(tab==='all')     fetchAllBooks();
  if(tab==='subject') fetchSubjectCards();
  if(tab==='author')  fetchAuthorCards();
  if(tab==='shelf')   fetchShelfCards();
  if(tab==='premium') fetchPremiumBooks();
}
function handleBookSearch(){
  const q=document.getElementById('bookSearch').value.trim().toLowerCase();
  if(currentBookTab==='all') filterTable('allBooksTable','bookSearch');
  else if(currentBookTab==='subject') filterCards('subjectCards',q);
  else if(currentBookTab==='author')  filterCards('authorCards',q);
  else if(currentBookTab==='shelf')   filterCards('shelfCards',q);
  else if(currentBookTab==='premium') filterTable('premiumTable','bookSearch');
}
function filterCards(id,q){document.querySelectorAll(`#${id} .subject-card`).forEach(c=>{c.style.display=c.textContent.toLowerCase().includes(q)?'':'none';});}
function filterTable(tbodyId,inputId){const q=document.getElementById(inputId).value.toLowerCase();document.querySelectorAll(`#${tbodyId} tr`).forEach(row=>{row.style.display=row.textContent.toLowerCase().includes(q)?'':'none';});}

/* REQUEST STATUSES */
function loadRequestStatuses(){
  return Promise.all([
    fetch(`/student-requests/${usn}`).then(r=>r.json()),
    fetch(`/student-books/${usn}`).then(r=>r.json())
  ]).then(([requests,borrowed])=>{
    requestStatusMap={};
    const activeSet=new Set(borrowed.filter(b=>!b.return_date).map(b=>b.book_id));
    requests.filter(r=>r.request_type==='borrow').forEach(req=>{
      const ex=requestStatusMap[req.book_id];
      if(req.status==='approved'){ if(activeSet.has(req.book_id)) requestStatusMap[req.book_id]='approved'; }
      else if(req.status==='pending'){ if(!ex||ex==='rejected') requestStatusMap[req.book_id]='pending'; }
      else if(req.status==='rejected'){ if(!ex) requestStatusMap[req.book_id]='rejected'; }
    });
  });
}

function actionCell(b){
  if(b.access==='no') return `<span class="premium-label">⭐ Premium only</span>`;
  const s=requestStatusMap[b.book_id];
  if(s==='pending') return `<span class="sent-label">⏳ Sent</span>`;
  if(s==='approved') return `<span class="badge badge-success">✓ Borrowed</span>`;
  if(b.no_of_books<=0) return `<span class="sent-label">Out of stock</span>`;
  return `<button class="btn-request" onclick="openDaysModal('${b.book_id}','${b.book_name.replace(/'/g,"\\'")}')">Request</button>`;
}

/* ALL BOOKS */
function fetchAllBooks(){
  fetch('/books').then(r=>r.json()).then(data=>{
    if(!data.length){document.getElementById('allBooksTable').innerHTML='<tr class="empty-row"><td colspan="6">No books.</td></tr>';return;}
    document.getElementById('allBooksTable').innerHTML=data.map(b=>{
      const avail=b.no_of_books>0?`<span class="badge badge-success">${b.no_of_books}</span>`:`<span class="badge badge-danger">0</span>`;
      return `<tr><td>${b.book_id}</td><td>${b.book_name}</td><td>${b.book_author}</td><td>${b.subject||'—'}</td><td>${b.library_place||'—'}</td><td>${avail}</td><td>${actionCell(b)}</td></tr>`;
    }).join('');
  });
}

/* SUBJECT */
function fetchSubjectCards(){
  fetch('/books/by-subject').then(r=>r.json()).then(data=>{
    if(!data.length){document.getElementById('subjectCards').innerHTML='<p style="color:var(--muted)">No books.</p>';return;}
    document.getElementById('subjectCards').innerHTML=data.map(s=>`
      <div class="subject-card" onclick="drillSubject('${encodeURIComponent(s.subject)}','${s.subject}')">
        <h3>${s.subject}</h3><p>${s.book_count} titles · ${s.total_copies||0} copies</p>
        ${s.premium_count>0?`<span class="card-badge badge-warn">⭐${s.premium_count}</span>`:''}
      </div>`).join('');
  });
}
function drillSubject(enc,label){
  fetch(`/books/subject/${enc}`).then(r=>r.json()).then(data=>{
    document.getElementById('subjectCards').style.display='none';
    document.getElementById('subjectBooksWrap').style.display='block';
    document.getElementById('subjectBooksTitle').textContent=`📂 ${label}`;
    renderStudentBooksTable('authorBooksTable',data,['id','name','subject','shelf','avail','action']);
  });
}
function closeSubjectDrill(){document.getElementById('subjectBooksWrap').style.display='none';document.getElementById('subjectCards').style.display='';}

/* AUTHOR */
function fetchAuthorCards(){
  fetch('/books/by-author').then(r=>r.json()).then(data=>{
    if(!data.length){document.getElementById('authorCards').innerHTML='<p style="color:var(--muted)">No books.</p>';return;}
    document.getElementById('authorCards').innerHTML=data.map(a=>`
      <div class="subject-card" onclick="drillAuthor('${encodeURIComponent(a.book_author)}','${a.book_author}')">
        <h3>${a.book_author}</h3><p>${a.book_count} titles · ${a.total_copies||0} copies</p>
      </div>`).join('');
  });
}
function drillAuthor(enc,label){
  fetch(`/books/author/${enc}`).then(r=>r.json()).then(data=>{
    document.getElementById('authorCards').style.display='none';
    document.getElementById('authorBooksWrap').style.display='block';
    document.getElementById('authorBooksTitle').textContent=`✍️ ${label}`;
    renderStudentBooksTable('authorBooksTable',data,['id','name','subject','shelf','avail','action']);
  });
}
function closeAuthorDrill(){document.getElementById('authorBooksWrap').style.display='none';document.getElementById('authorCards').style.display='';}

/* SHELF */
function fetchShelfCards(){
  fetch('/books/by-shelf').then(r=>r.json()).then(data=>{
    if(!data.length){document.getElementById('shelfCards').innerHTML='<p style="color:var(--muted)">No books.</p>';return;}
    document.getElementById('shelfCards').innerHTML=data.map(s=>`
      <div class="subject-card" onclick="drillShelf('${encodeURIComponent(s.library_place)}','${s.library_place}')">
        <h3>🗄️ ${s.library_place}</h3><p>${s.book_count} titles · ${s.total_copies||0} copies</p>
      </div>`).join('');
  });
}
function drillShelf(enc,label){
  fetch(`/books/shelf/${enc}`).then(r=>r.json()).then(data=>{
    document.getElementById('shelfCards').style.display='none';
    document.getElementById('shelfBooksWrap').style.display='block';
    document.getElementById('shelfBooksTitle').textContent=`🗄️ ${label}`;
    renderStudentBooksTable('shelfBooksTable',data,['id','name','author','subject','avail','action']);
  });
}
function closeShelfDrill(){document.getElementById('shelfBooksWrap').style.display='none';document.getElementById('shelfCards').style.display='';}

/* PREMIUM */
function fetchPremiumBooks(){
  fetch('/books/premium').then(r=>r.json()).then(data=>{
    if(!data.length){document.getElementById('premiumTable').innerHTML='<tr class="empty-row"><td colspan="5">No premium books.</td></tr>';return;}
    document.getElementById('premiumTable').innerHTML=data.map(b=>`
      <tr><td>${b.book_id}</td><td>${b.book_name}</td><td>${b.book_author}</td><td>${b.subject||'—'}</td><td>${b.library_place||'—'}</td></tr>`).join('');
  });
}

function renderStudentBooksTable(tbodyId,data,cols){
  if(!data.length){document.getElementById(tbodyId).innerHTML=`<tr class="empty-row"><td colspan="${cols.length}">No books.</td></tr>`;return;}
  document.getElementById(tbodyId).innerHTML=data.map(b=>{
    const avail=b.no_of_books>0?`<span class="badge badge-success">${b.no_of_books}</span>`:`<span class="badge badge-danger">0</span>`;
    let row='<tr>';
    if(cols.includes('id'))      row+=`<td>${b.book_id}</td>`;
    if(cols.includes('name'))    row+=`<td>${b.book_name}</td>`;
    if(cols.includes('author'))  row+=`<td>${b.book_author}</td>`;
    if(cols.includes('subject')) row+=`<td>${b.subject||'—'}</td>`;
  if(cols.includes('shelf'))   row+=`<td>${b.library_place||'—'}</td>`;
  if(cols.includes('avail'))   row+=`<td>${avail}</td>`;
    if(cols.includes('action'))  row+=`<td>${actionCell(b)}</td>`;
    return row+'</tr>';
  }).join('');
}

/* DAYS MODAL */
function openDaysModal(book_id,book_name){
  pendingBookId=book_id;
  document.getElementById('daysModalBook').textContent=`How many days do you need "${book_name}"?`;
  document.getElementById('daysInput').value='';
  document.getElementById('daysModal').classList.add('show');
}
function closeDaysModal(){pendingBookId=null;document.getElementById('daysModal').classList.remove('show');}
function confirmRequest(){
  const days=parseInt(document.getElementById('daysInput').value);
  if(!days||days<1){toast('Enter valid days','error');return;}
  fetch('/request-book',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({usn,book_id:pendingBookId,days})})
    .then(r=>r.json()).then(d=>{
      closeDaysModal();
      if(d.success){toast('Request sent!','info');requestStatusMap[pendingBookId]='pending';loadBookTab(currentBookTab);}
      else if(d.blocked){toast(d.message,'error');}
      else toast(d.message||'Error','error');
    });
}

/* UNPAID BANNER */
function fetchUnpaidBanner(){
  fetch(`/fines/${usn}`).then(r=>r.json()).then(data=>{
    const unpaid=data.filter(f=>f.status==='unpaid');
    const total=unpaid.reduce((s,f)=>s+f.fine_amount,0);
    const banner=document.getElementById('myFineBanner');
    if(total>0) banner.innerHTML=`<div class="fine-banner"><span>⚠️ Unpaid fines: <strong>₹${total}</strong> — Pay before borrowing or returning.</span><button class="btn-pay" onclick="showSection('finehistory',null)">View Fines</button></div>`;
    else banner.innerHTML='';
  });
}

/* MY BOOKS */
function fetchMyBooks(){
  fetch(`/student-books/${usn}`).then(r=>r.json()).then(data=>{
    const active=data.filter(b=>!b.return_date);
    if(!active.length){document.getElementById('borrowedTable').innerHTML='<tr class="empty-row"><td colspan="6">No books currently borrowed.</td></tr>';return;}
    document.getElementById('borrowedTable').innerHTML=active.map(b=>{
      const dl=b.days_left!==null?parseInt(b.days_left):null;
      const od=dl!==null&&dl<0?Math.abs(dl):0;
      const fine=b.live_fine||0;
      const dDisplay=dl!==null?(dl<0?`<span style="color:var(--danger)">${od}d overdue</span>`:`<span style="color:var(--success)">${dl}d left</span>`):'—';
      const fineDisplay=fine>0?`<span style="color:var(--danger);font-weight:600">₹${fine}</span>`:'₹0';
      return `<tr><td>${b.book_name}</td><td>${new Date(b.borrow_date).toLocaleDateString()}</td><td>${new Date(b.due_date).toLocaleDateString()}</td><td>${dDisplay}</td><td>${fineDisplay}</td><td><button class="btn-return" onclick="requestReturn('${b.book_id}')">Return</button></td></tr>`;
    }).join('');
  });
  fetchUnpaidBanner();
}

/* RETURN */
function requestReturn(book_id){
  fetch('/return-request',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({usn,book_id})})
    .then(r=>r.json()).then(d=>{
      if(d.success){toast('Return request sent!','info');fetchMyBooks();}
      else if(d.fine_blocked){
        document.getElementById('qrFineAmount').textContent=`₹${d.fine_amount}`;
        document.getElementById('qrModal').classList.add('show');
        toast(`Fine of ₹${d.fine_amount} — scan QR to pay`,'error');
      } else toast(d.message||'Error','error');
    });
}

/* QR MODAL */
function showQrForFine(amount){
  document.getElementById('qrFineAmount').textContent=`₹${amount}`;
  document.getElementById('qrModal').classList.add('show');
}
function closeQrModal(){document.getElementById('qrModal').classList.remove('show');}

/* FINE HISTORY */
function fetchFineHistory(){
  fetch(`/fines/${usn}`).then(r=>r.json()).then(data=>{
    const unpaidTotal=data.filter(f=>f.status==='unpaid').reduce((s,f)=>s+f.fine_amount,0);
    const banner=document.getElementById('fineHistoryBanner');
    if(unpaidTotal>0){
      banner.innerHTML=`<div class="fine-banner"><span>⚠️ Total unpaid: <strong>₹${unpaidTotal}</strong> — Show payment to manager after paying.</span></div>`;
    } else if(data.length>0){
      banner.innerHTML=`<div style="background:rgba(79,247,160,.08);border:1px solid var(--success);border-radius:var(--radius);padding:12px 16px;margin-bottom:16px;font-size:.87rem;color:var(--success)">✅ All fines cleared!</div>`;
    } else banner.innerHTML='';

    if(!data.length){document.getElementById('fineHistoryTable').innerHTML='<tr class="empty-row"><td colspan="6">No fines on record.</td></tr>';return;}
    document.getElementById('fineHistoryTable').innerHTML=data.map(f=>`
      <tr>
        <td>${f.book_name||'—'}</td>
        <td style="font-weight:600;color:var(--danger)">₹${f.fine_amount}</td>
        <td>${f.status==='paid'?'<span class="badge badge-success">✓ Paid</span>':'<span class="badge badge-danger">Unpaid</span>'}</td>
        <td>${new Date(f.created_at).toLocaleDateString()}</td>
        <td>${f.paid_at?`<span style="color:var(--success)">${new Date(f.paid_at).toLocaleDateString()}</span>`:'<span style="color:var(--muted)">—</span>'}</td>
        <td>${f.status==='unpaid'?`<button class="btn-pay" onclick="showQrForFine(${f.fine_amount})">💳 Pay Now</button>`:`<span style="color:var(--muted);font-size:.77rem">Cleared</span>`}</td>
      </tr>`).join('');
  });
}

/* REJECTED */
function fetchRejected(){
  fetch(`/student-requests/${usn}`).then(r=>r.json()).then(data=>{
    const rejected=data.filter(r=>r.status==='rejected');
    if(!rejected.length){document.getElementById('rejectedTable').innerHTML='<tr class="empty-row"><td colspan="5">No rejected requests.</td></tr>';return;}
    document.getElementById('rejectedTable').innerHTML=rejected.map(r=>`
      <tr><td>${r.book_name}</td><td>${r.book_id}</td><td>${new Date(r.request_date).toLocaleDateString()}</td>
          <td>${r.reject_reason?`<div class="reject-reason">❌ ${r.reject_reason}</div>`:'<span style="color:var(--muted)">—</span>'}</td>
          <td><button class="btn-request" onclick="openDaysModal('${r.book_id}','${r.book_name.replace(/'/g,"\\'")}')">Request Again</button></td></tr>`).join('');
  });
}

/* HISTORY */
function fetchHistory(){
  fetch(`/student-books/${usn}`).then(r=>r.json()).then(data=>{
    const ret=data.filter(b=>b.return_date);
    if(!ret.length){document.getElementById('historyTable').innerHTML='<tr class="empty-row"><td colspan="5">No history yet.</td></tr>';return;}
    document.getElementById('historyTable').innerHTML=ret.map(b=>{
      const bd=new Date(b.borrow_date),rd=new Date(b.return_date),dd=new Date(b.due_date);
      const days=Math.ceil((rd-bd)/(1000*60*60*24));
      const od=Math.ceil((rd-dd)/(1000*60*60*24));
      const fine=od>0?od*5:0;
      return `<tr><td>${b.book_name}</td><td>${bd.toLocaleDateString()}</td><td>${rd.toLocaleDateString()}</td><td>${days}d</td><td>${fine>0?`<span style="color:var(--danger)">₹${fine}</span>`:'<span style="color:var(--success)">₹0</span>'}</td></tr>`;
    }).join('');
  });
}

/* CALENDAR */
function fetchCalendarData(){
  Promise.all([
    fetch('/holidays').then(r=>r.json()),
    fetch(`/student-books/${usn}`).then(r=>r.json())
  ]).then(([hols,books])=>{
    holidays={};
    hols.forEach(h=>{
    const d = new Date(h.holiday_date);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    holidays[dateStr] = { reason: h.reason };
});
    dueDatesMap={};
    books.filter(b=>!b.return_date).forEach(b=>{
      const d=new Date(b.due_date);
      const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      if(!dueDatesMap[key]) dueDatesMap[key]=[];
      dueDatesMap[key].push(b.book_name);
    });
    renderCalendar();
  });
}
function changeMonth(dir){
  calMonth+=dir;
  if(calMonth>11){calMonth=0;calYear++;}
  if(calMonth<0){calMonth=11;calYear--;}
  fetchCalendarData();
}
function renderCalendar(){
  const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
  document.getElementById('calTitle').textContent=`${months[calMonth]} ${calYear}`;
  const today=new Date();
  const todayStr=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  const firstDay=new Date(calYear,calMonth,1).getDay();
  const daysInMonth=new Date(calYear,calMonth+1,0).getDate();
  const dayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
  let html=dayNames.map(d=>`<div class="cal-day-name">${d}</div>`).join('');
  for(let i=0;i<firstDay;i++) html+=`<div class="cal-day empty"></div>`;
  for(let d=1;d<=daysInMonth;d++){
    const dateStr=`${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const isToday=dateStr===todayStr;
    const hol=holidays[dateStr];
    const dues=dueDatesMap[dateStr];
    let cls='cal-day'+(isToday?' today':'')+(hol?' holiday':'')+(dues?' has-due':'');
    html+=`<div class="${cls}">
      <div class="day-num">${d}</div>
      ${hol?`<div class="holiday-label">🏖️ ${hol.reason}</div>`:''}
      ${dues?dues.map(n=>`<div class="due-label">📚 Return: ${n.length>12?n.substring(0,12)+'…':n}</div>`).join(''):''}
    </div>`;
  }
  document.getElementById('calGrid').innerHTML=html;
}

/* PROFILE */
function fetchProfile(){
  fetch(`/student/profile/${usn}`).then(r=>r.json()).then(data=>{
    if(!data) return;
    document.getElementById('prof_usn').value=data.usn||'';
    document.getElementById('prof_dob').value=data.dob?new Date(data.dob).toLocaleDateString():'';
    document.getElementById('prof_email').value=data.email||'';
    document.getElementById('prof_address').value=data.address||'';
  });
}
function saveProfile(){
  const address=document.getElementById('prof_address').value.trim();
  const email=document.getElementById('prof_email').value.trim();
  fetch('/student/update-profile',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({usn,address,email})})
    .then(r=>r.json()).then(d=>{
      if(d.success) toast('Profile updated!');
      else toast(d.message||'Error','error');
    });
}
function changePassword(){
  const old_password=document.getElementById('prof_old_pwd').value;
  const new_password=document.getElementById('prof_new_pwd').value;
  if(!old_password||!new_password){toast('Fill both fields','error');return;}
  if(new_password.length<3){toast('Password too short','error');return;}
  fetch('/student/change-password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({usn,old_password,new_password})})
    .then(r=>r.json()).then(d=>{
      if(d.success){toast('Password changed!');document.getElementById('prof_old_pwd').value='';document.getElementById('prof_new_pwd').value='';}
      else toast(d.message||'Error','error');
    });
}

/* CHARTS */
function fetchStats(){
  fetch('/stats').then(r=>r.json()).then(data=>{
    if(borrowChartInst) borrowChartInst.destroy();
    if(popularChartInst) popularChartInst.destroy();
    borrowChartInst=new Chart(document.getElementById('borrowChart'),{type:'line',data:{labels:data.borrowPerDay.map(d=>d.date),datasets:[{label:'Borrowed',data:data.borrowPerDay.map(d=>d.count),borderColor:'#00c6ff',backgroundColor:'rgba(0,198,255,.15)',tension:.4,fill:true}]},options:{plugins:{legend:{labels:{color:'#e8ecf5'}}},scales:{x:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}},y:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}}}}});
    popularChartInst=new Chart(document.getElementById('popularChart'),{type:'bar',data:{labels:data.mostBorrowed.map(d=>d.book_name),datasets:[{label:'Times',data:data.mostBorrowed.map(d=>d.count),backgroundColor:'rgba(0,198,255,.6)',borderRadius:6}]},options:{plugins:{legend:{labels:{color:'#e8ecf5'}}},scales:{x:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}},y:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}}}}});
  });
}

/* INIT */
loadRequestStatuses().then(()=>fetchAllBooks());
