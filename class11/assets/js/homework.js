/*====================================
 CLASS 11 BOYS
 homework.js
====================================*/

const API = "";

const token = localStorage.getItem("token");

if (!token) {
    window.location.href = "login.html";
}

/* ==========================
   Elements
========================== */

const homeworkList = document.getElementById("homeworkList");
const searchInput = document.getElementById("searchHomework");

/* ==========================
   Toast
========================== */

function toast(message){

    const div=document.createElement("div");

    div.className="toast";

    div.innerText=message;

    document.body.appendChild(div);

    setTimeout(()=>{

        div.classList.add("show");

    },100);

    setTimeout(()=>{

        div.remove();

    },3000);

}

/* ==========================
   Load Homework
========================== */

async function loadHomework(){

try{

const res=await fetch(API+"/homework",{

headers:{
Authorization:"Bearer "+token
}

});

const data=await res.json();

renderHomework(data);

}catch(e){

console.log(e);

toast("Unable to load homework.");

}

}

/* ==========================
   Render Homework
========================== */

function renderHomework(list){

homeworkList.innerHTML="";

list.forEach(item=>{

const card=document.createElement("div");

card.className="homework-card";

card.innerHTML=`

<h2>${item.subject}</h2>

<p>${item.description}</p>

<div class="status ${item.status.toLowerCase()}">

${item.status}

</div>

<div class="bottom">

<span>

Due : ${item.dueDate}

</span>

<button onclick="viewHomework(${item.id})">

View

</button>

</div>

`;

homeworkList.appendChild(card);

});

}

/* ==========================
   Search
========================== */

searchInput.addEventListener("keyup",()=>{

const value=searchInput.value.toLowerCase();

const cards=document.querySelectorAll(".homework-card");

cards.forEach(card=>{

const text=card.innerText.toLowerCase();

card.style.display=text.includes(value)

? "block"

: "none";

});

});

/* ==========================
   View Homework
========================== */

function viewHomework(id){

window.location.href="homework-view.html?id="+id;

}

/* ==========================
   Submit Assignment
========================== */

async function submitHomework(id,file){

const form=new FormData();

form.append("file",file);

form.append("homeworkId",id);

try{

const res=await fetch(API+"/submit-homework",{

method:"POST",

headers:{
Authorization:"Bearer "+token
},

body:form

});

const data=await res.json();

toast(data.message);

}catch(e){

toast("Upload failed");

}

}

/* ==========================
   Refresh Every Minute
========================== */

setInterval(loadHomework,60000);

loadHomework();

console.log("Homework Module Loaded");
