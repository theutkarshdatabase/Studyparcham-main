/*==========================================
 ATTENDANCE MODULE
 attendance.js
==========================================*/

const API = "";

const token = localStorage.getItem("token");

if (!token) {
    window.location.href = "login.html";
}

/* -------------------------
   Logout
------------------------- */

const logoutBtn = document.getElementById("logoutBtn");

if (logoutBtn) {

    logoutBtn.onclick = () => {

        if (confirm("Are you sure you want to logout?")) {

            localStorage.clear();

            window.location.href = "login.html";

        }

    };

}

/* -------------------------
   Load Attendance
------------------------- */

async function loadAttendance() {

    try {

        const res = await fetch(API + "/attendance", {

            headers: {
                Authorization: "Bearer " + token
            }

        });

        if (!res.ok) throw new Error("Unable to fetch");

        const data = await res.json();

        document.getElementById("attendancePercent").innerText =
            data.percentage + "%";

        document.getElementById("presentDays").innerText =
            data.present;

        document.getElementById("absentDays").innerText =
            data.absent;

        document.getElementById("totalClasses").innerText =
            data.total;

        renderTable(data.months);

    } catch (err) {

        console.error(err);

        toast("Failed to load attendance");

    }

}

/* -------------------------
   Monthly Table
------------------------- */

function renderTable(months) {

    const tbody = document.getElementById("attendanceTable");

    tbody.innerHTML = "";

    months.forEach(month => {

        tbody.innerHTML += `

<tr>

<td>${month.month}</td>

<td>${month.present}</td>

<td>${month.absent}</td>

<td>${month.percentage}%</td>

</tr>

`;

    });

}

/* -------------------------
   Toast
------------------------- */

function toast(message) {

    const toast = document.createElement("div");

    toast.className = "toast";

    toast.innerText = message;

    document.body.appendChild(toast);

    setTimeout(() => {

        toast.classList.add("show");

    }, 100);

    setTimeout(() => {

        toast.classList.remove("show");

        setTimeout(() => {

            toast.remove();

        }, 300);

    }, 3000);

}

/* -------------------------
   Refresh Every Minute
------------------------- */

loadAttendance();

setInterval(loadAttendance, 60000);

console.log("Attendance Module Loaded");
