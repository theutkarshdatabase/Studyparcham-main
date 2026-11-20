/*====================================
 CLASS 11 BOYS
 notes.js
====================================*/

const API = "";

const token = localStorage.getItem("token");

if (!token) {
    window.location.href = "login.html";
}

/* ==========================
   Elements
========================== */

const notesGrid = document.getElementById("notesGrid");
const searchInput = document.getElementById("searchNotes");
const subjectButtons = document.querySelectorAll(".subjects button");

/* ==========================
   Toast
========================== */

function toast(message){

    const div=document.createElement("div");

    div.className="toast";

    div.innerText=message;

    document.body.appendChild(div);

    setTimeout(()=>div.classList.add("show"),100);

    setTimeout(()=>{

        div.classList.remove("show");

        setTimeout(()=>div.remove(),300);

    },3000);

}

/* ==========================
   Load Notes
========================== */

async function loadNotes(subject="all"){

try{

const res=await fetch(API+"/notes?subject="+subject,{

headers:{

Authorization:"Bearer "+token

}

});

const data=await res.json();

renderNotes(data);

}catch(err){

console.error(err);

toast("Unable to load notes.");

}

}

/* ==========================
   Render Notes
========================== */

function renderNotes(notes){

notesGrid.innerHTML="";

notes.forEach(note=>{

const card=document.createElement("div");

card.className="note-card";

card.innerHTML=`

<div class="icon">

<i class="fa-solid fa-file-pdf"></i>

</div>

<h3>${note.title}</h3>

<p>${note.subject}</p>

<span class="badge">

${note.size}

</span>

<div class="actions">

<button class="view"

onclick="viewPDF('${note.url}')">

<i class="fa-solid fa-eye"></i>

View

</button>

<button class="download"

onclick="downloadPDF('${note.url}')">

<i class="fa-solid fa-download"></i>

Download

</button>

</div>

`;

notesGrid.appendChild(card);

});

}

/* ==========================
   Search
========================== */

searchInput.addEventListener("keyup",()=>{

const value=searchInput.value.toLowerCase();

document.querySelectorAll(".note-card").forEach(card=>{

const text=card.innerText.toLowerCase();

card.style.display=text.includes(value)

? "block"

: "none";

});

});

/* ==========================
   Subject Filter
========================== */

subjectButtons.forEach(btn=>{

btn.onclick=()=>{

subjectButtons.forEach(x=>x.classList.remove("active"));

btn.classList.add("active");

loadNotes(btn.innerText.toLowerCase());

};

});

/* ==========================
   View PDF
========================== */

function viewPDF(url){

window.open(url,"_blank");

}

/* ==========================
   Download PDF
========================== */

function downloadPDF(url){

const a=document.createElement("a");

a.href=url;

a.download="";

a.click();

toast("Download Started");

}

/* ==========================
   Logout
========================== */

const logout=document.getElementById("logoutBtn");

if(logout){

logout.onclick=()=>{

localStorage.clear();

window.location.href="login.html";

};

}

/* ==========================
   Auto Refresh
========================== */

loadNotes();

setInterval(loadNotes,60000);

console.log("Notes Module Loaded");
