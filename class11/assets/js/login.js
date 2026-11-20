/*====================================
 CLASS 11 BOYS - FIREBASE LOGIN
 login.js
====================================*/

// Import Firebase directly from Google's CDN
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";

// Your exact Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyDNLu0kcWe9UzKOatW3unof6-mIW-HSOqk",
  authDomain: "studyparcham.firebaseapp.com",
  projectId: "studyparcham",
  storageBucket: "studyparcham.firebasestorage.app",
  messagingSenderId: "582317619464",
  appId: "1:582317619464:web:cd16333e32b9a8954214bd",
  measurementId: "G-MLY6JYHWY1"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// DOM Elements
const form = document.getElementById("loginForm");
const password = document.getElementById("password");
const username = document.getElementById("username");
const toggle = document.querySelector(".toggle-password");
const toggleSignup = document.getElementById("toggleSignup");
const authBtn = document.getElementById("authBtn");
const portalTitle = document.querySelector(".logo p");

let isLoginMode = true; // Tracks Login vs Sign Up mode

/* ==========================
   Toggle Login / Sign Up UI
========================== */
if (toggleSignup) {
    toggleSignup.addEventListener("click", (e) => {
        e.preventDefault();
        isLoginMode = !isLoginMode;

        if (isLoginMode) {
            toggleSignup.innerText = "Create Account";
            authBtn.innerText = "Login";
            portalTitle.innerText = "Student Portal";
        } else {
            toggleSignup.innerText = "Back to Login";
            authBtn.innerText = "Sign Up";
            portalTitle.innerText = "Create New Account";
        }
    });
}

/* ==========================
   Show / Hide Password
========================== */
if (toggle) {
    toggle.addEventListener("click", () => {
        if (password.type === "password") {
            password.type = "text";
            toggle.classList.remove("fa-eye");
            toggle.classList.add("fa-eye-slash");
        } else {
            password.type = "password";
            toggle.classList.remove("fa-eye-slash");
            toggle.classList.add("fa-eye");
        }
    });
}

/* ==========================
   Submit Form (Firebase Auth)
========================== */
if (form) {
    form.addEventListener("submit", async (e) => {
        e.preventDefault();

        const user = username.value.trim();
        const pass = password.value;

        // Firebase strictly requires passwords to be at least 6 characters
        if (user.length < 3) {
            alert("Username must be at least 3 characters.");
            return;
        }
        if (pass.length < 6) {
            alert("Password must be at least 6 characters.");
            return;
        }

        // Convert the username into a dummy email for Firebase
        const firebaseEmail = user + "@studyparcham.com";

        // Button Loading State
        authBtn.disabled = true;
        authBtn.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Processing...";

        try {
            if (isLoginMode) {
                // Log In Existing User
                const userCredential = await signInWithEmailAndPassword(auth, firebaseEmail, pass);
                
                localStorage.setItem("token", userCredential.user.accessToken);
                localStorage.setItem("student", JSON.stringify({ name: user, role: "student" }));
                localStorage.setItem("rememberUsername", user);
                
                window.location.href = "dashboard.html";

            } else {
                // Create New User
                const userCredential = await createUserWithEmailAndPassword(auth, firebaseEmail, pass);
                
                localStorage.setItem("token", userCredential.user.accessToken);
                localStorage.setItem("student", JSON.stringify({ name: user, role: "student" }));
                localStorage.setItem("rememberUsername", user);
                
                alert("Account created successfully!");
                window.location.href = "dashboard.html";
            }
        } catch (error) {
            console.error("Firebase Error:", error.code);
            let errorMessage = "Authentication Failed.";
            
            if (error.code === 'auth/email-already-in-use') {
                errorMessage = "Username is already taken. Please choose another.";
            } else if (error.code === 'auth/invalid-credential') {
                errorMessage = "Invalid username or password.";
            }
            
            alert(errorMessage);
        }

        // Reset Button State
        authBtn.disabled = false;
        authBtn.innerHTML = isLoginMode ? "Login" : "Sign Up";
    });
}

/* ==========================
   Auto Fill Saved Username
========================== */
window.addEventListener("load", () => {
    const saved = localStorage.getItem("rememberUsername");
    if (saved) {
        username.value = saved;
    }
});
