const express = require('express');
const mysql = require('mysql2');
const bodyParser = require('body-parser');
require("dotenv").config()
const app = express();
const port =3000;

app.use(bodyParser.json());
app.use(express.static('public'));

const db = mysql.createConnection(
    { host:process.env.HOST, user:process.env.USER, password:process.env.PASSWORD, database:process.env.DATABASE, port:process.env.PORT}
);
db.connect(err => { if(err) console.error('DB error:',err); else console.log('DB connected'); });

const FINE_PER_DAY = 5;

/* ---- HELPERS ---- */
function subjectToShelf(s) {
    const u = s.trim().toUpperCase();
    const map = { 'PYTHON':'Shelf A','MATHS':'Shelf B','MATH':'Shelf B','PHYSICS':'Shelf C','CHEMISTRY':'Shelf D',
        'BIOLOGY':'Shelf E','COMPUTER':'Shelf F','CS':'Shelf F','ENGLISH':'Shelf G','HISTORY':'Shelf H',
        'GEOGRAPHY':'Shelf I','ECONOMICS':'Shelf J','SCIENCE':'Shelf K','JAVA':'Shelf L','C++':'Shelf M',
        'DATA':'Shelf N','NETWORK':'Shelf O','DATABASE':'Shelf P' };
    for(const k of Object.keys(map)) if(u.startsWith(k)||u.includes(k)) return map[k];
    return 'Shelf '+s.trim()[0].toUpperCase();
}
function subjectToPrefix(s) {
    const w = s.trim().toUpperCase().split(/\s+/);
    return w.length===1 ? w[0].substring(0,3) : w.map(x=>x[0]).join('').substring(0,4);
}

/* ---- REGISTER ---- */
app.post('/register',(req,res)=>{
    const {usn,password,address,dob,email}=req.body;
    if(!usn||!password||!address||!dob) return res.json({success:false,message:'All fields required'});
    db.query('SELECT usn FROM students WHERE usn=?',[usn],(e,r)=>{
        if(e) return res.json({success:false,message:e.message});
        if(r.length>0) return res.json({success:false,message:'Student already exists'});
        db.query('INSERT INTO students(usn,password,address,dob,email) VALUES(?,?,?,?,?)',
            [usn,password,address,dob,email||null],(e2)=>{
                if(e2) return res.json({success:false,message:e2.message});
                res.json({success:true});
            });
    });
});

/* ---- LOGIN ---- */
app.post('/login/manager',(req,res)=>{
    const {id,password}=req.body;
    db.query('SELECT * FROM managers WHERE manager_id=? AND password=?',[id,password],(e,r)=>{
        if(e) return res.json({success:false,message:e.message});
        res.json(r.length>0?{success:true}:{success:false,message:'Invalid credentials'});
    });
});
app.post('/login/student',(req,res)=>{
    const {usn,password}=req.body;
    db.query('SELECT * FROM students WHERE usn=? AND password=?',[usn,password],(e,r)=>{
        if(e) return res.json({success:false,message:e.message});
        res.json(r.length>0?{success:true}:{success:false,message:'Invalid credentials'});
    });
});

/* ---- STUDENTS (manager view) ---- */
app.get('/students',(req,res)=>{
    db.query(`SELECT s.usn, s.address, s.dob, s.email,
        COUNT(DISTINCT bb.id) as total_borrows,
        SUM(CASE WHEN bb.return_date IS NULL THEN 1 ELSE 0 END) as active_borrows,
        COALESCE(SUM(f.fine_amount),0) as total_fines,
        COALESCE(SUM(CASE WHEN f.status='unpaid' THEN f.fine_amount ELSE 0 END),0) as unpaid_fines
        FROM students s
        LEFT JOIN borrowed_books bb ON s.usn=bb.usn
        LEFT JOIN fines f ON s.usn=f.usn
        GROUP BY s.usn`,(e,r)=>{ if(e) return res.json([]); res.json(r); });
});

/* ---- STUDENT PROFILE ---- */
app.get('/student/profile/:usn',(req,res)=>{
    db.query('SELECT usn,address,dob,email FROM students WHERE usn=?',[req.params.usn],(e,r)=>{
        if(e||!r.length) return res.json(null);
        res.json(r[0]);
    });
});

app.post('/student/update-profile',(req,res)=>{
    const {usn,address,email}=req.body;
    db.query('UPDATE students SET address=?,email=? WHERE usn=?',[address,email||null,usn],(e)=>{
        if(e) return res.json({success:false,message:e.message});
        res.json({success:true});
    });
});

app.post('/student/change-password',(req,res)=>{
    const {usn,old_password,new_password}=req.body;
    db.query('SELECT * FROM students WHERE usn=? AND password=?',[usn,old_password],(e,r)=>{
        if(e) return res.json({success:false,message:e.message});
        if(!r.length) return res.json({success:false,message:'Current password is incorrect'});
        db.query('UPDATE students SET password=? WHERE usn=?',[new_password,usn],(e2)=>{
            if(e2) return res.json({success:false,message:e2.message});
            res.json({success:true});
        });
    });
});

/* ---- BOOKS ---- */
app.get('/books',(req,res)=>{
    db.query('SELECT * FROM books',(e,r)=>{ if(e) return res.json([]); res.json(r); });
});
app.get('/books/by-subject',(req,res)=>{
    db.query(`SELECT subject,COUNT(*) as book_count,SUM(no_of_books) as total_copies,
        SUM(CASE WHEN access='no' THEN 1 ELSE 0 END) as premium_count
        FROM books GROUP BY subject ORDER BY subject`,(e,r)=>{ if(e) return res.json([]); res.json(r); });
});
app.get('/books/subject/:sub',(req,res)=>{
    db.query('SELECT * FROM books WHERE subject=?',[decodeURIComponent(req.params.sub)],(e,r)=>{ if(e) return res.json([]); res.json(r); });
});
app.get('/books/by-author',(req,res)=>{
    db.query(`SELECT book_author,COUNT(*) as book_count,SUM(no_of_books) as total_copies
        FROM books GROUP BY book_author ORDER BY book_author`,(e,r)=>{ if(e) return res.json([]); res.json(r); });
});
app.get('/books/author/:author',(req,res)=>{
    db.query('SELECT * FROM books WHERE book_author=?',[decodeURIComponent(req.params.author)],(e,r)=>{ if(e) return res.json([]); res.json(r); });
});
app.get('/books/by-shelf',(req,res)=>{
    db.query(`SELECT library_place,COUNT(*) as book_count,SUM(no_of_books) as total_copies
        FROM books GROUP BY library_place ORDER BY library_place`,(e,r)=>{ if(e) return res.json([]); res.json(r); });
});
app.get('/books/shelf/:shelf',(req,res)=>{
    db.query('SELECT * FROM books WHERE library_place=?',[decodeURIComponent(req.params.shelf)],(e,r)=>{ if(e) return res.json([]); res.json(r); });
});
app.get('/books/premium',(req,res)=>{
    db.query("SELECT * FROM books WHERE access='no'",(e,r)=>{ if(e) return res.json([]); res.json(r); });
});
app.post('/books/add',(req,res)=>{
    const {book_name,book_author,book_subject,no_of_books,access}=req.body;
    if(!book_name||!book_author||!book_subject||!no_of_books) return res.json({success:false,message:'All fields required'});
    const prefix=subjectToPrefix(book_subject), library_place=subjectToShelf(book_subject), bookAccess=access==='no'?'no':'yes';
    db.query('SELECT * FROM books WHERE book_name=? AND book_author=?',[book_name,book_author],(e,ex)=>{
        if(e) return res.json({success:false,message:e.message});
        if(ex.length>0) return res.json({success:false,duplicate:true,book_id:ex[0].book_id,current_qty:ex[0].no_of_books});
        db.query('SELECT book_id FROM books WHERE book_id LIKE ? ORDER BY book_id DESC LIMIT 1',[`${prefix}%`],(e2,r)=>{
            if(e2) return res.json({success:false,message:e2.message});
            let next=1;
            if(r.length>0){ const n=parseInt(r[0].book_id.replace(prefix,'')); if(!isNaN(n)) next=n+1; }
            const book_id=`${prefix}${String(next).padStart(4,'0')}`;
            db.query('INSERT INTO books(book_id,subject,book_name,book_author,no_of_books,library_place,access) VALUES(?,?,?,?,?,?,?)',
                [book_id,book_subject,book_name,book_author,no_of_books,library_place,bookAccess],(e3)=>{
                    if(e3) return res.json({success:false,message:e3.message});
                    res.json({success:true,book_id,library_place});
                });
        });
    });
});
app.post('/books/increase-qty',(req,res)=>{
    const {book_id,qty}=req.body;
    db.query('UPDATE books SET no_of_books=no_of_books+? WHERE book_id=?',[qty,book_id],(e)=>{
        if(e) return res.json({success:false,message:e.message});
        res.json({success:true});
    });
});
app.post('/books/toggle-access',(req,res)=>{
    const {book_id}=req.body;
    db.query("UPDATE books SET access=IF(access='yes','no','yes') WHERE book_id=?",[book_id],(e)=>{
        if(e) return res.json({success:false,message:e.message});
        res.json({success:true});
    });
});
app.delete('/books/delete/:id',(req,res)=>{
    const book_id=req.params.id;
    db.query('SELECT * FROM borrowed_books WHERE book_id=? AND return_date IS NULL',[book_id],(e,r)=>{
        if(e) return res.json({success:false,message:e.message});
        if(r.length>0) return res.json({success:false,message:'Book is currently borrowed by a student!'});
        db.query('DELETE FROM book_requests WHERE book_id=?',[book_id],(e2)=>{
            if(e2) return res.json({success:false,message:e2.message});
            db.query('UPDATE borrowed_books SET book_id=NULL WHERE book_id=? AND return_date IS NOT NULL',[book_id],(e3)=>{
                if(e3) return res.json({success:false,message:e3.message});
                db.query('DELETE FROM books WHERE book_id=?',[book_id],(e4)=>{
                    if(e4) return res.json({success:false,message:e4.message});
                    res.json({success:true});
                });
            });
        });
    });
});

/* ---- HOLIDAYS ---- */
app.get('/holidays',(req,res)=>{
    db.query('SELECT * FROM holidays ORDER BY holiday_date',(e,r)=>{ if(e) return res.json([]); res.json(r); });
});
app.post('/holidays/add',(req,res)=>{
    const {holiday_date,reason}=req.body;
    if(!holiday_date||!reason) return res.json({success:false,message:'Date and reason required'});
    db.query('INSERT INTO holidays(holiday_date,reason) VALUES(?,?) ON DUPLICATE KEY UPDATE reason=?',
        [holiday_date,reason,reason],(e)=>{
            if(e) return res.json({success:false,message:e.message});
            res.json({success:true});
        });
});
app.delete('/holidays/delete/:id',(req,res)=>{
    db.query('DELETE FROM holidays WHERE holiday_id=?',[req.params.id],(e)=>{
        if(e) return res.json({success:false,message:e.message});
        res.json({success:true});
    });
});

/* ---- REQUEST BOOK ---- */
app.post('/request-book',(req,res)=>{
    const {usn,book_id,days}=req.body;
    db.query("SELECT * FROM fines WHERE usn=? AND status='unpaid'",[usn],(ef,rf)=>{
        if(ef) return res.json({success:false,message:ef.message});
        if(rf.length>0) return res.json({success:false,blocked:true,message:'You have unpaid fines. Please pay before borrowing.'});
        db.query('SELECT no_of_books,access FROM books WHERE book_id=?',[book_id],(e,br)=>{
            if(e) return res.json({success:false,message:e.message});
            if(!br.length) return res.json({success:false,message:'Book not found'});
            if(br[0].access==='no') return res.json({success:false,message:'This book is not available for borrowing'});
            if(br[0].no_of_books<=0) return res.json({success:false,message:'No copies available'});
            db.query("SELECT * FROM book_requests WHERE usn=? AND book_id=? AND status='pending' AND request_type='borrow'",[usn,book_id],(e2,r2)=>{
                if(e2) return res.json({success:false,message:e2.message});
                if(r2.length>0) return res.json({success:false,message:'Already have a pending request'});
                db.query('SELECT * FROM borrowed_books WHERE usn=? AND book_id=? AND return_date IS NULL',[usn,book_id],(e3,r3)=>{
                    if(e3) return res.json({success:false,message:e3.message});
                    if(r3.length>0) return res.json({success:false,message:'You already have this book'});
                    db.query("INSERT INTO book_requests(usn,book_id,days,request_type,status) VALUES(?,?,?,'borrow','pending')",
                        [usn,book_id,days],(e4)=>{
                            if(e4) return res.json({success:false,message:e4.message});
                            res.json({success:true,message:'Request sent!'});
                        });
                });
            });
        });
    });
});

/* ---- RETURN REQUEST ---- */
app.post('/return-request',(req,res)=>{
    const {usn,book_id}=req.body;
    db.query(`SELECT bb.*,DATEDIFF(NOW(),bb.due_date) AS overdue_days,
              COALESCE(b.book_name,'(deleted)') as book_name
              FROM borrowed_books bb LEFT JOIN books b ON bb.book_id=b.book_id
              WHERE bb.usn=? AND bb.book_id=? AND bb.return_date IS NULL LIMIT 1`,
        [usn,book_id],(e,r)=>{
            if(e) return res.json({success:false,message:e.message});
            if(!r.length) return res.json({success:false,message:'No active borrow found'});
            const borrow=r[0];
            const overdueDays=Math.max(0,parseInt(borrow.overdue_days)||0);
            const fineAmount=overdueDays*FINE_PER_DAY;
            if(fineAmount>0){
                db.query("SELECT * FROM fines WHERE usn=? AND borrow_id=? AND status='unpaid'",[usn,borrow.id],(ef,rf)=>{
                    if(ef) return res.json({success:false,message:ef.message});
                    if(rf.length>0) return res.json({success:false,fine_blocked:true,fine_amount:fineAmount,fine_id:rf[0].fine_id,message:`Unpaid fine of ₹${fineAmount}. Pay to return.`});
                    db.query('INSERT INTO fines(usn,book_name,book_id,fine_amount,status,borrow_id) VALUES(?,?,?,?,?,?)',
                        [usn,borrow.book_name,book_id,fineAmount,'unpaid',borrow.id],(ef2,rf2)=>{
                            if(ef2) return res.json({success:false,message:ef2.message});
                            return res.json({success:false,fine_blocked:true,fine_amount:fineAmount,fine_id:rf2.insertId,message:`Fine of ₹${fineAmount} recorded. Pay to return.`});
                        });
                });
            } else {
                db.query("SELECT * FROM book_requests WHERE usn=? AND book_id=? AND request_type='return' AND status='pending'",[usn,book_id],(e2,r2)=>{
                    if(e2) return res.json({success:false,message:e2.message});
                    if(r2.length>0) return res.json({success:false,message:'Return already requested'});
                    db.query("INSERT INTO book_requests(usn,book_id,request_type,status) VALUES(?,?,'return','pending')",[usn,book_id],(e3)=>{
                        if(e3) return res.json({success:false,message:e3.message});
                        res.json({success:true,message:'Return request sent!'});
                    });
                });
            }
        });
});

/* ---- FINES ---- */
app.get('/fines',(req,res)=>{
    db.query('SELECT * FROM fines ORDER BY created_at DESC',(e,r)=>{ if(e) return res.json([]); res.json(r); });
});
app.get('/fines/:usn',(req,res)=>{
    db.query('SELECT * FROM fines WHERE usn=? ORDER BY created_at DESC',[req.params.usn],(e,r)=>{ if(e) return res.json([]); res.json(r); });
});
app.post('/fines/mark-paid',(req,res)=>{
    const {fine_id}=req.body;
    db.query("UPDATE fines SET status='paid',paid_at=NOW() WHERE fine_id=?",[fine_id],(e)=>{
        if(e) return res.json({success:false,message:e.message});
        res.json({success:true});
    });
});

/* ---- REQUESTS ---- */
app.get('/requests',(req,res)=>{
    db.query(`SELECT br.*,b.book_name FROM book_requests br JOIN books b ON br.book_id=b.book_id
        WHERE br.status='pending' ORDER BY br.request_date DESC`,(e,r)=>{ if(e) return res.json([]); res.json(r); });
});

/* ---- APPROVE ---- */
app.post('/approve',(req,res)=>{
    const {id}=req.body;
    db.query('SELECT * FROM book_requests WHERE request_id=?',[id],(e,r)=>{
        if(e||!r.length) return res.json({success:false,message:'Not found'});
        const req_=r[0];
        if(req_.request_type==='borrow'){
            db.query('SELECT no_of_books FROM books WHERE book_id=?',[req_.book_id],(e2,br)=>{
                if(e2) return res.json({success:false,message:e2.message});
                if(br[0].no_of_books<=0) return res.json({success:false,message:'No stock'});
                const due=new Date(); due.setDate(due.getDate()+req_.days);
                db.query('INSERT INTO borrowed_books(usn,book_id,borrow_date,due_date) VALUES(?,?,NOW(),?)',
                    [req_.usn,req_.book_id,due],(e3)=>{
                        if(e3) return res.json({success:false,message:e3.message});
                        db.query('UPDATE books SET no_of_books=no_of_books-1 WHERE book_id=?',[req_.book_id]);
                        db.query("UPDATE book_requests SET status='approved',response_date=NOW() WHERE request_id=?",[id],()=>res.json({success:true}));
                    });
            });
        } else {
            db.query(`SELECT bb.*,DATEDIFF(NOW(),bb.due_date) AS overdue_days,
                      COALESCE(b.book_name,'(deleted)') as book_name
                      FROM borrowed_books bb LEFT JOIN books b ON bb.book_id=b.book_id
                      WHERE bb.usn=? AND bb.book_id=? AND bb.return_date IS NULL LIMIT 1`,
                [req_.usn,req_.book_id],(e2,br)=>{
                    if(e2) return res.json({success:false,message:e2.message});
                    if(!br.length) return res.json({success:false,message:'No active borrow'});
                    const borrow=br[0];
                    const overdueDays=Math.max(0,parseInt(borrow.overdue_days)||0);
                    const fineAmount=overdueDays*FINE_PER_DAY;
                    db.query('UPDATE borrowed_books SET return_date=NOW(),fine=? WHERE id=?',[fineAmount,borrow.id],(e3)=>{
                        if(e3) return res.json({success:false,message:e3.message});
                        db.query('UPDATE books SET no_of_books=no_of_books+1 WHERE book_id=?',[req_.book_id]);
                        if(fineAmount>0){
                            db.query("UPDATE fines SET status='paid',paid_at=NOW() WHERE borrow_id=? AND status='unpaid'",[borrow.id]);
                            db.query("SELECT * FROM fines WHERE borrow_id=?",[borrow.id],(ef,rf)=>{
                                if(!ef&&rf.length===0)
                                    db.query('INSERT INTO fines(usn,book_name,book_id,fine_amount,status,borrow_id,paid_at) VALUES(?,?,?,?,?,?,NOW())',
                                        [req_.usn,borrow.book_name,req_.book_id,fineAmount,'paid',borrow.id]);
                            });
                        }
                        db.query("UPDATE book_requests SET status='approved',response_date=NOW() WHERE request_id=?",[id],()=>res.json({success:true}));
                    });
                });
        }
    });
});

/* ---- REJECT ---- */
app.post('/reject',(req,res)=>{
    const {id,reason}=req.body;
    if(!reason||!reason.trim()) return res.json({success:false,message:'Reason required'});
    db.query("UPDATE book_requests SET status='rejected',reject_reason=?,response_date=NOW() WHERE request_id=?",
        [reason.trim(),id],(e)=>{ if(e) return res.json({success:false,message:e.message}); res.json({success:true}); });
});

/* ---- STUDENT REQUESTS ---- */
app.get('/student-requests/:usn',(req,res)=>{
    db.query(`SELECT br.*,COALESCE(b.book_name,'(deleted)') as book_name
        FROM book_requests br LEFT JOIN books b ON br.book_id=b.book_id
        WHERE br.usn=? ORDER BY br.request_date DESC`,[req.params.usn],(e,r)=>{ if(e) return res.json([]); res.json(r); });
});

/* ---- STUDENT BOOKS ---- */
app.get('/student-books/:usn',(req,res)=>{
    db.query(`SELECT COALESCE(b.book_name,'(deleted)') as book_name,bb.*,
        DATEDIFF(bb.due_date,NOW()) AS days_left,
        CASE WHEN bb.return_date IS NULL AND NOW()>bb.due_date
             THEN DATEDIFF(NOW(),bb.due_date)*5 ELSE 0 END as live_fine
        FROM borrowed_books bb LEFT JOIN books b ON bb.book_id=b.book_id
        WHERE bb.usn=? ORDER BY bb.borrow_date DESC`,[req.params.usn],(e,r)=>{ if(e) return res.json([]); res.json(r); });
});

/* ---- BORROWED (manager) ---- */
app.get('/borrowed',(req,res)=>{
    db.query(`SELECT bb.usn,bb.book_id,COALESCE(b.book_name,'(deleted)') as book_name,
        bb.borrow_date,bb.due_date,bb.return_date,bb.fine,
        CASE WHEN bb.return_date IS NULL AND NOW()>bb.due_date 
             THEN DATEDIFF(NOW(),bb.due_date)*5 ELSE 0 END as live_fine
        FROM borrowed_books bb LEFT JOIN books b ON bb.book_id=b.book_id
        ORDER BY bb.borrow_date DESC`,(e,r)=>{ if(e) return res.json([]); res.json(r); });
});

/* ---- STATS ---- */
app.get('/stats',(req,res)=>{
    const q1=`SELECT DATE(borrow_date) AS date,COUNT(*) AS count FROM borrowed_books GROUP BY DATE(borrow_date) ORDER BY DATE(borrow_date)`;
    const q2=`SELECT COALESCE(b.book_name,'(deleted)') as book_name,COUNT(*) AS count FROM borrowed_books bb LEFT JOIN books b ON bb.book_id=b.book_id GROUP BY bb.book_id ORDER BY count DESC LIMIT 10`;
    const q3=`SELECT usn,COUNT(*) as borrow_count FROM borrowed_books GROUP BY usn ORDER BY borrow_count DESC LIMIT 10`;
    const q4=`SELECT DATE_FORMAT(paid_at,'%Y-%m') as month,SUM(fine_amount) as total FROM fines WHERE status='paid' AND paid_at IS NOT NULL GROUP BY month ORDER BY month`;
    db.query(q1,(e,perDay)=>{
        db.query(q2,(e2,most)=>{
            db.query(q3,(e3,topBorrowers)=>{
                db.query(q4,(e4,finesByMonth)=>{
                    res.json({borrowPerDay:perDay||[],mostBorrowed:most||[],topBorrowers:topBorrowers||[],finesByMonth:finesByMonth||[]});
                });
            });
        });
    });
});

app.listen(port,()=>console.log(`Server on http://localhost:${port}`));
