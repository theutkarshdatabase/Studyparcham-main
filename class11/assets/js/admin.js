/*=========================================
 ADMIN PANEL
 admin.js
=========================================*/

const API = "";

/*=========================================
 AUTH
=========================================*/

const token = localStorage.getItem("adminToken");

if (!token) {
    window.location.href = "login.html";
}

/*=========================================
 ELEMENTS
=========================================*/

const homeworkForm = document.getElementById("homeworkForm");
const pdfForm = document.getElementById("pdfForm");
const noticeForm = document.getElementById("noticeForm");
const attendanceForm = document.getElementById("attendanceForm");

const studentTable = document.getElementById("studentTable");

const studentCount = document.getElementById("studentCount");
const homeworkCount = document.getElementById("homeworkCount");
const notesCount = document.getElementById("notesCount");
const attendanceCount = document.getElementById("attendanceCount");

const logoutBtn = document.getElementById("logoutBtn");

/*=========================================
 TOAST
=========================================*/

function toast(message){

const div=document.createElement("div");

div.className="toast";

div.innerText=message;

document.body.appendChild(div);

setTimeout(()=>{

div.classList.add("show");

},100);

setTimeout(()=>{

div.classList.remove("show");

setTimeout(()=>{

div.remove();

},300);

},3000);

}

/*=========================================
 LOGOUT
=========================================*/

if(logoutBtn){

logoutBtn.onclick=()=>{

if(confirm("Logout?")){

localStorage.removeItem("adminToken");

window.location.href="login.html";

}

};

}

/*=========================================
 DASHBOARD STATS
=========================================*/

async function loadDashboard(){

try{

const res=await fetch(API+"/admin/dashboard",{

headers:{

Authorization:"Bearer "+token

}

});

const data=await res.json();

studentCount.innerText=data.students;

homeworkCount.innerText=data.homework;

notesCount.innerText=data.notes;

attendanceCount.innerText=data.attendance+"%";

}catch(err){

console.error(err);

toast("Unable to load dashboard");

}

}

loadDashboard();

/*=========================================
 HOMEWORK UPLOAD
=========================================*/

if(homeworkForm){

homeworkForm.addEventListener("submit",uploadHomework);

}

async function uploadHomework(e){

e.preventDefault();

const body={

subject:document.getElementById("hwSubject").value,

title:document.getElementById("hwTitle").value,

description:document.getElementById("hwDescription").value,

dueDate:document.getElementById("hwDueDate").value

};

try{

const res=await fetch(API+"/admin/homework",{

method:"POST",

headers:{

Authorization:"Bearer "+token,

"Content-Type":"application/json"

},

body:JSON.stringify(body)

});

const data=await res.json();

toast(data.message);

homeworkForm.reset();

loadDashboard();

}catch(err){

toast("Upload failed");

}

}/*=========================================
 PDF UPLOAD
=========================================*/

if(pdfForm){

pdfForm.addEventListener("submit",uploadPDF);

}

async function uploadPDF(e){

e.preventDefault();

const formData=new FormData();

formData.append("title",
document.getElementById("pdfTitle").value);

formData.append("subject",
document.getElementById("pdfSubject").value);

formData.append("file",
document.getElementById("pdfFile").files[0]);

try{

const res=await fetch(API+"/admin/pdf",{

method:"POST",

headers:{

Authorization:"Bearer "+token

},

body:formData

});

const data=await res.json();

toast(data.message);

pdfForm.reset();

loadDashboard();

}catch(err){

console.error(err);

toast("PDF upload failed");

}

}

/*=========================================
 NOTICE UPLOAD
=========================================*/

if(noticeForm){

noticeForm.addEventListener("submit",publishNotice);

}

async function publishNotice(e){

e.preventDefault();

const body={

title:document.getElementById("noticeTitle").value,

message:document.getElementById("noticeMessage").value

};

try{

const res=await fetch(API+"/admin/notice",{

method:"POST",

headers:{

Authorization:"Bearer "+token,

"Content-Type":"application/json"

},

body:JSON.stringify(body)

});

const data=await res.json();

toast(data.message);

noticeForm.reset();

}catch(err){

toast("Notice publish failed");

}

}

/*=========================================
 ATTENDANCE
=========================================*/

if(attendanceForm){

attendanceForm.addEventListener("submit",saveAttendance);

}

async function saveAttendance(e){

e.preventDefault();

const body={

roll:document.getElementById("studentRoll").value,

status:document.getElementById("attendanceStatus").value

};

try{

const res=await fetch(API+"/admin/attendance",{

method:"POST",

headers:{

Authorization:"Bearer "+token,

"Content-Type":"application/json"

},

body:JSON.stringify(body)

});

const data=await res.json();

toast(data.message);

attendanceForm.reset();

}catch(err){

toast("Attendance save failed");

}

}

/*=========================================
 LOAD STUDENTS
=========================================*/

async function loadStudents(){

try{

const res=await fetch(API+"/admin/students",{

headers:{

Authorization:"Bearer "+token

}

});

const students=await res.json();

studentTable.innerHTML="";

students.forEach(student=>{

studentTable.innerHTML+=`

<tr>

<td>${student.roll}</td>

<td>${student.name}</td>

<td>${student.class}</td>

<td>

<span class="badge active">

${student.status}

</span>

</td>

<td>

<button class="edit-btn"

onclick="editStudent('${student.id}')">

<i class="fa-solid fa-pen"></i>

</button>

<button class="delete-btn"

onclick="deleteStudent('${student.id}')">

<i class="fa-solid fa-trash"></i>

</button>

</td>

</tr>

`;

});

}catch(err){

console.error(err);

toast("Unable to load students");

}

}

loadStudents();/*=========================================
 EDIT STUDENT
=========================================*/

async function editStudent(id){

const name=prompt("Enter Student Name");

if(!name) return;

try{

const res=await fetch(API+"/admin/students/"+id,{

method:"PUT",

headers:{

Authorization:"Bearer "+token,

"Content-Type":"application/json"

},

body:JSON.stringify({

name:name

})

});

const data=await res.json();

toast(data.message);

loadStudents();

}catch(err){

console.error(err);

toast("Update failed");

}

}

/*=========================================
 DELETE STUDENT
=========================================*/

async function deleteStudent(id){

if(!confirm("Delete this student?")) return;

try{

const res=await fetch(API+"/admin/students/"+id,{

method:"DELETE",

headers:{

Authorization:"Bearer "+token

}

});

const data=await res.json();

toast(data.message);

loadStudents();

loadDashboard();

}catch(err){

console.error(err);

toast("Delete failed");

}

}

/*=========================================
 RECENT ACTIVITY
=========================================*/

async function loadActivities(){

const activity=document.getElementById("activityList");

if(!activity) return;

try{

const res=await fetch(API+"/admin/activity",{

headers:{

Authorization:"Bearer "+token

}

});

const data=await res.json();

activity.innerHTML="";

data.forEach(item=>{

activity.innerHTML+=`

<div class="activity-item">

<i class="${item.icon}"></i>

<div>

<h4>${item.title}</h4>

<p>${item.message}</p>

</div>

<span>${item.time}</span>

</div>

`;

});

}catch(err){

console.error(err);

}

}

/*=========================================
 AUTO REFRESH
=========================================*/

function refreshData(){

loadDashboard();

loadStudents();

loadActivities();

}

refreshData();

setInterval(refreshData,60000);

/*=========================================
 PAGE ANIMATION
=========================================*/

const cards=document.querySelectorAll(

".stat-card,.admin-section"

);

const observer=new IntersectionObserver(entries=>{

entries.forEach(entry=>{

if(entry.isIntersecting){

entry.target.style.opacity="1";

entry.target.style.transform="translateY(0)";

}

});

});

cards.forEach(card=>{

card.style.opacity="0";

card.style.transform="translateY(30px)";

card.style.transition=".6s";

observer.observe(card);

});

/*=========================================
 PAGE READY
=========================================*/

window.addEventListener("load",()=>{

toast("Admin Panel Loaded");

console.log("Admin Panel Ready");

});
