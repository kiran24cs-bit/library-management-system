
let pendingRejectId=null, pendingDeleteId=null;
let borrowChartI=null,popularChartI=null,topBorrowersChartI=null,fineChartI=null;
let currentBookTab='all', currentFineTab='all', allFines=[];
let calYear=new Date().getFullYear(), calMonth=new Date().getMonth();
let holidays={};

function toast(msg,type='success'){const t=document.getElementById('toast');t.textContent=msg;t.className=`toast ${type} show`;setTimeout(()=>t.classList.remove('show'),3000);}
function logout(){window.location.href='login.html';}

function showSection(sec,btn){
  document.querySelectorAll('.section').forEach(s=>s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById(sec).classList.add('active');
  if(btn) btn.classList.add('active');
  if(sec==='allbooks')  loadBookTab(currentBookTab);
  if(sec==='requests')  fetchRequests();
  if(sec==='borrowed')  fetchBorrowed();
  if(sec==='history')   fetchHistory();
  if(sec==='fines')     fetchFines();
  if(sec==='students')  fetchStudents();
  if(sec==='calendar')  { fetchHolidays().then(renderCalendar); }
  if(sec==='insights')  fetchStats();
}

/* BOOK TABS */
function switchBookTab(tab,btn){
  currentBookTab=tab;
  document.querySelectorAll('.book-tabs .tab-btn').forEach(b=>b.classList.remove('active'));
  if(btn) btn.classList.add('active');
  ['all','subject','author','shelf','premium'].forEach(t=>document.getElementById(`tab-${t}`).style.display=t===tab?'block':'none');
  document.getElementById('bookSearch').value='';
  loadBookTab(tab);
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

/* ALL BOOKS */
function fetchAllBooks(){
  fetch('/books').then(r=>r.json()).then(data=>{
    if(!data.length){document.getElementById('allBooksTable').innerHTML='<tr class="empty-row"><td colspan="8">No books.</td></tr>';return;}
    document.getElementById('allBooksTable').innerHTML=data.map(b=>{
      const stockBadge=b.no_of_books>0?`<span class="badge badge-success">${b.no_of_books}</span>`:`<span class="badge badge-danger">0</span>`;
      const accessBadge=b.access==='yes'?`<span class="badge badge-success">Yes</span>`:`<span class="badge badge-warn">No</span>`;
      return `<tr><td>${b.book_id}</td><td>${b.book_name}</td><td>${b.book_author}</td><td>${b.subject||'—'}</td><td>${b.library_place||'—'}</td><td>${stockBadge}</td><td>${accessBadge}</td>
        <td><button class="btn-sm btn-toggle" onclick="toggleAccess('${b.book_id}')">Toggle</button><button class="btn-sm btn-delete" onclick="openDeleteModal('${b.book_id}','${b.book_name.replace(/'/g,"\\'")}')">Delete</button></td></tr>`;
    }).join('');
  });
}

/* SUBJECT CARDS */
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
    renderBooksTable('subjectBooksTable',data,['id','name','author','stock','access','action']);
  });
}
function closeSubjectDrill(){document.getElementById('subjectBooksWrap').style.display='none';document.getElementById('subjectCards').style.display='';}

/* AUTHOR CARDS */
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
    renderBooksTable('authorBooksTable',data,['id','name','subject','stock','access','action']);
  });
}
function closeAuthorDrill(){document.getElementById('authorBooksWrap').style.display='none';document.getElementById('authorCards').style.display='';}

/* SHELF CARDS */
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
    renderBooksTable('shelfBooksTable',data,['id','name','author','subject','stock','access','action']);
  });
}
function closeShelfDrill(){document.getElementById('shelfBooksWrap').style.display='none';document.getElementById('shelfCards').style.display='';}

/* PREMIUM */
function fetchPremiumBooks(){
  fetch('/books/premium').then(r=>r.json()).then(data=>{
    if(!data.length){document.getElementById('premiumTable').innerHTML='<tr class="empty-row"><td colspan="5">No premium books.</td></tr>';return;}
    renderBooksTable('premiumTable',data,['id','name','author','subject','stock','action']);
  });
}

function renderBooksTable(tbodyId,data,cols){
  if(!data.length){document.getElementById(tbodyId).innerHTML=`<tr class="empty-row"><td colspan="${cols.length}">No books.</td></tr>`;return;}
  document.getElementById(tbodyId).innerHTML=data.map(b=>{
    const stockBadge=b.no_of_books>0?`<span class="badge badge-success">${b.no_of_books}</span>`:`<span class="badge badge-danger">0</span>`;
    const accessBadge=b.access==='yes'?`<span class="badge badge-success">Yes</span>`:`<span class="badge badge-warn">No</span>`;
    let row='<tr>';
    if(cols.includes('id'))      row+=`<td>${b.book_id}</td>`;
    if(cols.includes('name'))    row+=`<td>${b.book_name}</td>`;
    if(cols.includes('author'))  row+=`<td>${b.book_author}</td>`;
    if(cols.includes('subject')) row+=`<td>${b.subject||'—'}</td>`;
    if(cols.includes('stock'))   row+=`<td>${stockBadge}</td>`;
    if(cols.includes('access'))  row+=`<td>${accessBadge}</td>`;
    if(cols.includes('action'))  row+=`<td><button class="btn-sm btn-toggle" onclick="toggleAccess('${b.book_id}')">Toggle</button><button class="btn-sm btn-delete" onclick="openDeleteModal('${b.book_id}','${b.book_name.replace(/'/g,"\\'")}')">Delete</button></td>`;
    return row+'</tr>';
  }).join('');
}

/* ADD BOOK */
function toggleAddForm(){const c=document.getElementById('addBookCard');c.style.display=c.style.display==='none'?'block':'none';}
function addBook(){
  const book_name=document.getElementById('nb_name').value.trim();
  const book_author=document.getElementById('nb_author').value.trim();
  const book_subject=document.getElementById('nb_subject').value.trim();
  const no_of_books=document.getElementById('nb_qty').value.trim();
  const access=document.getElementById('nb_access').value;
  if(!book_name||!book_author||!book_subject||!no_of_books){toast('Fill all fields','error');return;}
  fetch('/books/add',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({book_name,book_author,book_subject,no_of_books,access})})
    .then(r=>r.json()).then(d=>{
      if(d.success){
        toast(`Added! ID:${d.book_id} | ${d.library_place}`);
        ['nb_name','nb_author','nb_subject','nb_qty'].forEach(id=>document.getElementById(id).value='');
        document.getElementById('nb_access').value='yes';
        document.getElementById('addBookCard').style.display='none';
        loadBookTab(currentBookTab);
      } else if(d.duplicate){
        if(confirm(`"${book_name}" already exists! ID:${d.book_id} | Qty:${d.current_qty}\nIncrease by ${no_of_books}?`)){
          fetch('/books/increase-qty',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({book_id:d.book_id,qty:parseInt(no_of_books)})})
            .then(r=>r.json()).then(d2=>{if(d2.success){toast('Qty updated!');loadBookTab(currentBookTab);}else toast(d2.message,'error');});
        }
      } else toast(d.message,'error');
    });
}
function toggleAccess(book_id){
  fetch('/books/toggle-access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({book_id})})
    .then(r=>r.json()).then(d=>{if(d.success){toast('Access toggled');loadBookTab(currentBookTab);}else toast(d.message,'error');});
}

/* DELETE MODAL */
function openDeleteModal(id,name){
  pendingDeleteId=id;
  document.getElementById('deleteModalMsg').innerHTML=`Are you sure you want to delete <strong>"${name}"</strong>?<br><span style="color:var(--muted);font-size:.8rem">Borrow history will be preserved. This cannot be undone.</span>`;
  document.getElementById('deleteModal').classList.add('show');
}
function closeDeleteModal(){pendingDeleteId=null;document.getElementById('deleteModal').classList.remove('show');}
function confirmDelete(){
  fetch(`/books/delete/${pendingDeleteId}`,{method:'DELETE'}).then(r=>r.json()).then(d=>{
    closeDeleteModal();
    if(d.success){toast('Book deleted');loadBookTab(currentBookTab);}
    else toast(d.message,'error');
  });
}

/* REQUESTS */
function fetchRequests(){
  fetch('/requests').then(r=>r.json()).then(data=>{
    if(!data.length){document.getElementById('requestTable').innerHTML='<tr class="empty-row"><td colspan="6">No pending requests.</td></tr>';return;}
    document.getElementById('requestTable').innerHTML=data.map(r=>`
      <tr id="req-row-${r.request_id}">
        <td>${r.usn}</td>
        <td>${r.book_name} <span style="color:var(--muted);font-size:.73rem">(${r.book_id})</span></td>
        <td>${r.request_type==='borrow'?'<span class="badge badge-warn">Borrow</span>':'<span class="badge badge-success">Return</span>'}</td>
        <td>${r.days||'—'}</td>
        <td>${new Date(r.request_date).toLocaleDateString()}</td>
        <td><button class="btn-sm btn-approve" onclick="approve(${r.request_id})">✓ Approve</button>
            <button class="btn-sm btn-reject" onclick="openRejectModal(${r.request_id})">✗ Reject</button></td>
      </tr>`).join('');
  });
}
function approve(id){
  fetch('/approve',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})})
    .then(r=>r.json()).then(d=>{
      if(d.success){toast('Approved!');const row=document.getElementById(`req-row-${id}`);if(row)row.remove();checkEmpty('requestTable',6);}
      else toast(d.message||'Error','error');
    });
}
function openRejectModal(id){pendingRejectId=id;document.getElementById('rejectReason').value='';document.getElementById('rejectModal').classList.add('show');}
function closeRejectModal(){pendingRejectId=null;document.getElementById('rejectModal').classList.remove('show');}
function confirmReject(){
  const reason=document.getElementById('rejectReason').value.trim();
  if(!reason){toast('Enter a reason','error');return;}
  fetch('/reject',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:pendingRejectId,reason})})
    .then(r=>r.json()).then(d=>{
      if(d.success){toast('Rejected');closeRejectModal();const row=document.getElementById(`req-row-${pendingRejectId}`);if(row)row.remove();checkEmpty('requestTable',6);}
      else toast(d.message||'Error','error');
    });
}
function checkEmpty(id,cols){const tb=document.getElementById(id);if(tb&&tb.children.length===0)tb.innerHTML=`<tr class="empty-row"><td colspan="${cols}">No records.</td></tr>`;}

/* BORROWED */
function fetchBorrowed(){
  fetch('/borrowed').then(r=>r.json()).then(data=>{
    const active=data.filter(b=>!b.return_date);
    if(!active.length){document.getElementById('borrowedTable').innerHTML='<tr class="empty-row"><td colspan="6">No books borrowed.</td></tr>';return;}
    document.getElementById('borrowedTable').innerHTML=active.map(b=>{
      const due=new Date(b.due_date),now=new Date(),overdue=due<now;
      const daysOverdue=overdue?Math.ceil((now-due)/(1000*60*60*24)):0;
      const liveFine=b.live_fine||0;
      const status=overdue
        ?`<span class="badge badge-danger">⚠ ${daysOverdue}d overdue</span>`
        :`<span class="badge badge-success">On time</span>`;
      const fineDisplay=liveFine>0
        ?`<span style="color:var(--danger);font-weight:600">₹${liveFine}</span>`
        :`<span style="color:var(--muted)">₹0</span>`;
      return `<tr><td>${b.usn}</td><td>${b.book_name}</td><td>${new Date(b.borrow_date).toLocaleDateString()}</td><td>${due.toLocaleDateString()}</td><td>${status}</td><td>${fineDisplay}</td></tr>`;
    }).join('');
  });
}

/* HISTORY */
function fetchHistory(){
  fetch('/borrowed').then(r=>r.json()).then(data=>{
    const ret=data.filter(b=>b.return_date);
    if(!ret.length){document.getElementById('historyTable').innerHTML='<tr class="empty-row"><td colspan="5">No history.</td></tr>';return;}
    document.getElementById('historyTable').innerHTML=ret.map(b=>`
      <tr><td>${b.usn}</td><td>${b.book_name}</td><td>${new Date(b.borrow_date).toLocaleDateString()}</td>
          <td>${new Date(b.return_date).toLocaleDateString()}</td>
          <td>${b.fine>0?`<span style="color:var(--danger)">₹${b.fine}</span>`:'<span style="color:var(--success)">₹0</span>'}</td></tr>`).join('');
  });
}

/* FINES */
function fetchFines(){
  fetch('/fines').then(r=>r.json()).then(data=>{
    allFines=data;
    const collected=data.filter(f=>f.status==='paid').reduce((s,f)=>s+f.fine_amount,0);
    const unpaid=data.filter(f=>f.status==='unpaid').reduce((s,f)=>s+f.fine_amount,0);
    document.getElementById('totalCollected').textContent=`₹${collected}`;
    document.getElementById('totalUnpaid').textContent=`₹${unpaid}`;
    document.getElementById('totalFineCount').textContent=data.length;
    renderFinesTable(data);
  });
}
function switchFineTab(tab,btn){
  currentFineTab=tab;
  document.querySelectorAll('#fines .book-tabs .tab-btn').forEach(b=>b.classList.remove('active'));
  if(btn) btn.classList.add('active');
  renderFinesTable(tab==='all'?allFines:allFines.filter(f=>f.status===tab));
}
function renderFinesTable(data){
  if(!data.length){document.getElementById('finesTable').innerHTML='<tr class="empty-row"><td colspan="7">No fines.</td></tr>';return;}
  document.getElementById('finesTable').innerHTML=data.map(f=>`
    <tr><td>${f.usn}</td><td>${f.book_name||'—'}</td>
        <td style="color:var(--danger);font-weight:600">₹${f.fine_amount}</td>
        <td>${f.status==='paid'?'<span class="badge badge-success">Paid</span>':'<span class="badge badge-danger">Unpaid</span>'}</td>
        <td>${new Date(f.created_at).toLocaleDateString()}</td>
        <td>${f.paid_at?new Date(f.paid_at).toLocaleDateString():'—'}</td>
        <td>${f.status==='unpaid'?`<button class="btn-sm btn-paid" onclick="markPaid(${f.fine_id})">✓ Mark Paid</button>`:'<span style="color:var(--muted);font-size:.78rem">✓ Cleared</span>'}</td>
    </tr>`).join('');
}
function markPaid(fine_id){
  fetch('/fines/mark-paid',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fine_id})})
    .then(r=>r.json()).then(d=>{if(d.success){toast('Marked as paid!');fetchFines();}else toast(d.message,'error');});
}

/* STUDENTS */
function fetchStudents(){
  fetch('/students').then(r=>r.json()).then(data=>{
    if(!data.length){document.getElementById('studentsTable').innerHTML='<tr class="empty-row"><td colspan="8">No students.</td></tr>';return;}
    document.getElementById('studentsTable').innerHTML=data.map(s=>`
      <tr>
        <td><strong>${s.usn}</strong></td>
        <td>${s.email||'<span style="color:var(--muted)">—</span>'}</td>
        <td>${s.address||'—'}</td>
        <td>${s.dob?new Date(s.dob).toLocaleDateString():'—'}</td>
        <td>${s.total_borrows}</td>
        <td>${s.active_borrows>0?`<span class="badge badge-warn">${s.active_borrows}</span>`:'0'}</td>
        <td>${s.total_fines>0?`₹${s.total_fines}`:'₹0'}</td>
        <td>${s.unpaid_fines>0?`<span style="color:var(--danger);font-weight:600">₹${s.unpaid_fines}</span>`:'<span style="color:var(--success)">₹0</span>'}</td>
      </tr>`).join('');
  });
}

/* CALENDAR */
function fetchHolidays(){
  return fetch('/holidays').then(r=>r.json()).then(data=>{
    holidays = {};

    data.forEach(h => {
      // ✅ FORCE local date (NO timezone shift)
      const d = new Date(h.holiday_date);
      const dateStr = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
      
      holidays[dateStr] = {
        id: h.holiday_id,
        reason: h.reason
      };
    });

    renderHolidayList(data);
  });
}
function renderHolidayList(data){
  if(!data.length){document.getElementById('holidayList').innerHTML='<tr class="empty-row"><td colspan="3">No holidays marked.</td></tr>';return;}
  document.getElementById('holidayList').innerHTML=data.map(h=>`
    <tr><td>${new Date(h.holiday_date).toLocaleDateString('en-IN',{weekday:'short',year:'numeric',month:'short',day:'numeric'})}</td>
        <td>${h.reason}</td>
        <td><button class="btn-sm btn-delete" onclick="deleteHoliday(${h.holiday_id})">Remove</button></td></tr>`).join('');
}
function addHoliday(){
  const holiday_date=document.getElementById('hol_date').value;
  const reason=document.getElementById('hol_reason').value.trim();
  if(!holiday_date||!reason){toast('Date and reason required','error');return;}
  fetch('/holidays/add',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({holiday_date,reason})})
    .then(r=>r.json()).then(d=>{
      if(d.success){toast('Holiday marked!');document.getElementById('hol_date').value='';document.getElementById('hol_reason').value='';fetchHolidays().then(renderCalendar);}
      else toast(d.message,'error');
    });
}
function deleteHoliday(id){
  fetch(`/holidays/delete/${id}`,{method:'DELETE'}).then(r=>r.json()).then(d=>{
    if(d.success){toast('Holiday removed');fetchHolidays().then(renderCalendar);}
    else toast(d.message,'error');
  });
}
function changeMonth(dir){
  calMonth+=dir;
  if(calMonth>11){calMonth=0;calYear++;}
  if(calMonth<0){calMonth=11;calYear--;}
  renderCalendar();
}
function renderCalendar(){
  const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
  document.getElementById('calTitle').textContent=`${months[calMonth]} ${calYear}`;

  const grid=document.getElementById('calGrid');

  const today=new Date();
  const todayStr=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;

  const firstDay=new Date(calYear,calMonth,1).getDay();
  const daysInMonth=new Date(calYear,calMonth+1,0).getDate();

  const dayNames=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  let html = dayNames.map(d=>`<div class="cal-day-name">${d}</div>`).join('');

  // empty spaces
  for(let i=0;i<firstDay;i++){
    html += `<div class="cal-day empty"></div>`;
  }

  // days
  for(let d=1; d<=daysInMonth; d++){

    const dateStr = `${calYear}-${String(calMonth+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;

    const isToday = dateStr === todayStr;

    // ✅ EXACT MATCH with holidays object
    const hol = holidays[dateStr];

    let cls = 'cal-day';
    if(isToday) cls += ' today';
    if(hol) cls += ' holiday';

    html += `
      <div class="${cls}">
        <div class="day-num">${d}</div>
        ${hol ? `<div class="holiday-label">🏖️ ${hol.reason}</div>` : ''}
      </div>
    `;
  }

  grid.innerHTML = html;
}

/* INSIGHTS */
function fetchStats(){
  fetch('/stats').then(r=>r.json()).then(data=>{
    [borrowChartI,popularChartI,topBorrowersChartI,fineChartI].forEach(c=>{if(c)c.destroy();});
    borrowChartI=new Chart(document.getElementById('borrowChart'),{type:'line',data:{labels:data.borrowPerDay.map(d=>d.date),datasets:[{label:'Borrowed',data:data.borrowPerDay.map(d=>d.count),borderColor:'#4f8ef7',backgroundColor:'rgba(79,142,247,.15)',tension:.4,fill:true}]},options:{plugins:{legend:{labels:{color:'#e8ecf5'}}},scales:{x:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}},y:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}}}}});
    popularChartI=new Chart(document.getElementById('popularChart'),{type:'bar',data:{labels:data.mostBorrowed.map(d=>d.book_name),datasets:[{label:'Times',data:data.mostBorrowed.map(d=>d.count),backgroundColor:'rgba(247,201,79,.7)',borderRadius:6}]},options:{plugins:{legend:{labels:{color:'#e8ecf5'}}},scales:{x:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}},y:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}}}}});
    topBorrowersChartI=new Chart(document.getElementById('topBorrowersChart'),{type:'bar',data:{labels:data.topBorrowers.map(d=>d.usn),datasets:[{label:'Borrows',data:data.topBorrowers.map(d=>d.borrow_count),backgroundColor:'rgba(79,247,160,.6)',borderRadius:6}]},options:{indexAxis:'y',plugins:{legend:{labels:{color:'#e8ecf5'}}},scales:{x:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}},y:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}}}}});
    fineChartI=new Chart(document.getElementById('fineChart'),{type:'bar',data:{labels:data.finesByMonth.map(d=>d.month),datasets:[{label:'₹ Collected',data:data.finesByMonth.map(d=>d.total),backgroundColor:'rgba(247,79,106,.6)',borderRadius:6}]},options:{plugins:{legend:{labels:{color:'#e8ecf5'}}},scales:{x:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}},y:{ticks:{color:'#6b7699'},grid:{color:'#252a3a'}}}}});
  });
}

/* INIT */
fetchAllBooks();
