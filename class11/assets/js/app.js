/* ===========================
   CLASS 11 BOYS
   app.js
=========================== */

document.addEventListener("DOMContentLoaded", () => {

    /* Loader */

    const loader = document.querySelector(".loader");

    window.addEventListener("load", () => {
        setTimeout(() => {
            loader.style.opacity = "0";
            loader.style.visibility = "hidden";
        }, 600);
    });

    /* Buttons */

    const explore = document.getElementById("explore");
    const login = document.getElementById("login");

    if (explore) {
        explore.addEventListener("click", () => {
            document.querySelector(".cards").scrollIntoView({
                behavior: "smooth"
            });
        });
    }

    if (login) {
        login.addEventListener("click", () => {
            window.location.href = "login.html";
        });
    }

    /* Navbar Shadow */

    const header = document.querySelector("header");

    window.addEventListener("scroll", () => {

        if (window.scrollY > 40) {

            header.style.background = "rgba(0,0,0,.88)";
            header.style.boxShadow = "0 10px 30px rgba(0,0,0,.5)";

        } else {

            header.style.background = "rgba(0,0,0,.5)";
            header.style.boxShadow = "none";

        }

    });

    /* Reveal Cards */

    const cards = document.querySelectorAll(".card");

    const observer = new IntersectionObserver(entries => {

        entries.forEach(entry => {

            if (entry.isIntersecting) {

                entry.target.style.opacity = "1";
                entry.target.style.transform = "translateY(0)";

            }

        });

    }, {
        threshold: .2
    });

    cards.forEach(card => {

        card.style.opacity = "0";
        card.style.transform = "translateY(40px)";
        card.style.transition = ".8s";

        observer.observe(card);

    });

    /* Mouse Glow */

    document.addEventListener("mousemove", e => {

        document.body.style.background =
            `radial-gradient(circle at ${e.clientX}px ${e.clientY}px,
            rgba(255,215,0,.06),
            #050505 40%)`;

    });

    /* Ripple Buttons */

    document.querySelectorAll("button").forEach(btn => {

        btn.addEventListener("click", function(e) {

            const ripple = document.createElement("span");

            ripple.style.position = "absolute";
            ripple.style.width = "20px";
            ripple.style.height = "20px";
            ripple.style.borderRadius = "50%";
            ripple.style.background = "rgba(255,255,255,.4)";
            ripple.style.pointerEvents = "none";

            ripple.style.left = e.offsetX + "px";
            ripple.style.top = e.offsetY + "px";

            ripple.style.transform = "translate(-50%,-50%) scale(0)";
            ripple.style.transition = ".6s";

            this.appendChild(ripple);

            requestAnimationFrame(() => {

                ripple.style.transform =
                    "translate(-50%,-50%) scale(15)";
                ripple.style.opacity = "0";

            });

            setTimeout(() => ripple.remove(), 600);

        });

    });

});
    /* ===========================
       Mobile Menu Toggle
    =========================== */
    const hamburger = document.querySelector(".hamburger");
    const menu = document.querySelector(".menu");

    if (hamburger && menu) {
        hamburger.addEventListener("click", () => {
            // This toggles an 'active' class to show/hide the menu
            menu.classList.toggle("active");
            
            // Fallback: If your CSS doesn't have an .active class for the menu, 
            // this forces it to appear and disappear on click
            if (menu.style.display === "flex") {
                menu.style.display = "none";
            } else {
                menu.style.display = "flex";
                menu.style.flexDirection = "column";
                menu.style.position = "absolute";
                menu.style.top = "70px";
                menu.style.right = "20px";
                menu.style.background = "rgba(0,0,0,0.9)";
                menu.style.padding = "20px";
                menu.style.borderRadius = "10px";
            }
        });
    }

/* Console */

console.log(
"%cCLASS 11 BOYS",
"color:gold;font-size:22px;font-weight:bold;"
);
