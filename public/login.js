

/* ELEMENTS */
const managerForm = document.getElementById("manager-form");
const studentForm = document.getElementById("student-form");
const registerForm = document.getElementById("register-form");
const loader = document.getElementById("loader");
const errorBox = document.getElementById("error");

/* LOADER */
function showLoader(){ loader.classList.add("show"); }
function hideLoader(){ loader.classList.remove("show"); }

/* ERROR */
function showError(msg){
    errorBox.innerText = msg;
    errorBox.classList.add("show");
    setTimeout(()=>errorBox.classList.remove("show"),3000);
}

/* ENTER NAVIGATION */
function handleEnter(event, fields, index, action){
    if(event.key === "Enter"){
        event.preventDefault();
        if(index < fields.length - 1){
            document.getElementById(fields[index+1]).focus();
        }else{
            action();
        }
    }
}

/* ROLE SWITCH */
document.querySelectorAll("input[name='role']").forEach(r=>{
    r.addEventListener("change",()=>{
        if(r.value==="manager"){
            managerForm.style.display="block";
            studentForm.style.display="none";
            registerForm.style.display="none";
        }else{
            managerForm.style.display="none";
            studentForm.style.display="block";
            registerForm.style.display="none";
        }
    });
});

/* MANAGER LOGIN */
function loginManager(){
    const id = managerId.value;
    const password = managerPassword.value;

    if(!id || !password) return showError("Fill all fields ❌");

    showLoader();

    fetch("/login/manager",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({id,password})
    })
    .then(res=>res.json())
    .then(data=>{
        hideLoader();
        data.success ? location.href="/manager.html" : showError("Invalid ❌");
    })
    .catch(()=>{ hideLoader(); showError("Error ❌"); });
}

/* STUDENT LOGIN */
function loginStudent(){
    const usn = studentUsn.value.toUpperCase();
    const password = studentPassword.value;

    if(!usn || !password) return showError("Fill all fields ❌");

    showLoader();

    fetch("/login/student",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({usn,password})
    })
    .then(res=>res.json())
    .then(data=>{
        hideLoader();
        data.success 
          ? location.href=`/student.html?usn=${usn}` 
          : showError("Invalid ❌");
    })
    .catch(()=>{ hideLoader(); showError("Error ❌"); });
}

/* SHOW REGISTER */
function showRegister(){
    studentForm.style.display="none";
    registerForm.style.display="block";
}

/* BACK */
function backToLogin(){
    registerForm.style.display="none";
    studentForm.style.display="block";
}

/* REGISTER */
function registerStudent(){
    const usn = regUsn.value.toUpperCase();
    const password = regPassword.value;
    const address = regAddress.value;
    const dob = regDob.value;

    if(!usn || !password || !address || !dob)
        return showError("Fill all fields ❌");

    showLoader();

    fetch("/register",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body: JSON.stringify({usn,password,address,dob})
    })

    .then(res=>res.json())
    .then(data=>{
        hideLoader();
        if(data.success){
            showError("Registered ✅");
            backToLogin();
        }else{
            showError(data.message);
        }
    })
    .catch(()=>{ hideLoader(); showError("Error ❌"); });
}

