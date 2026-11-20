/*==========================================
 CLASS 11 BOYS
 dashboard.js
==========================================*/

const API = "";

/* --------------------------
 Authentication
-------------------------- */

const token = localStorage.getItem("token");

if (!token) {
    window.location.href = "login.html";
}

/* --------------------------
 Student Info
-------------------------- */

const student = JSON.parse(localStorage.getItem("student") || "{}");

const studentName = document.getElementById("studentName");

if (studentName) {
    studentName.innerText = student.name || "Student";
}

/* --------------------------
 Logout
-------------------------- */

const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {

    logoutBtn.onclick = () => {

        if (confirm("Logout?")) {

            localStorage.clear();

            window.location.href = "login.html";

        }

    };

}

/* --------------------------
 Dashboard Fetch
-------------------------- */

async function loadDashboard() {

    try {

        const res = await fetch(API + "/dashboard", {

            headers: {

                Authorization: "Bearer " + token

            }

        });

        if (!res.ok) return;

        const data = await res.json();

        if (document.getElementById("homeworkCount"))
            document.getElementById("homeworkCount").innerText =
                data.homework || 0;

        if (document.getElementById("notesCount"))
            document.getElementById("notesCount").innerText =
                data.notes || 0;

        if (document.getElementById("attendancePercent"))
            document.getElementById("attendancePercent").innerText =
                data.attendance + "%";

        if (document.getElementById("noticeCount"))
            document.getElementById("noticeCount").innerText =
                data.notices || 0;

    } catch (e) {

        console.log(e);

    }

}

loadDashboard();

/* --------------------------
 Buttons
-------------------------- */

const pages = {

    openHomework: "homework.html",

    openNotes: "notes.html",

    openAttendance: "attendance.html",

    openTimetable: "timetable.html"

};

Object.keys(pages).forEach(id => {

    const btn = document.getElementById(id);

    if (btn) {

        btn.onclick = () => {

            window.location.href = pages[id];

        };

    }

});

/* --------------------------
 Fade Animation
-------------------------- */

const panels = document.querySelectorAll(".card,.panel");

const observer = new IntersectionObserver(entries => {

    entries.forEach(entry => {

        if (entry.isIntersecting) {

            entry.target.style.opacity = "1";

            entry.target.style.transform = "translateY(0)";

        }

    });

}, {

    threshold: .15

});

panels.forEach(el => {

    el.style.opacity = "0";

    el.style.transform = "translateY(35px)";

    el.style.transition = ".7s";

    observer.observe(el);

});

/* --------------------------
 Clock
-------------------------- */

function updateClock() {

    const now = new Date();

    const t = now.toLocaleTimeString();

    const clock = document.getElementById("clock");

    if (clock)

        clock.innerText = t;

}

setInterval(updateClock,1000);

/* --------------------------
 Notification
-------------------------- */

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

    },3500);

}

console.log("Dashboard Loaded");
