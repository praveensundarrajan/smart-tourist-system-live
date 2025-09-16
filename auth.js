// auth.js - stores users in localStorage (simple demo auth)

let users = JSON.parse(localStorage.getItem("users")) || [];

// On DOM
document.addEventListener("DOMContentLoaded", function() {
  const loginForm = document.getElementById("loginForm");
  const signupForm = document.getElementById("signupForm");

  if (loginForm) {
    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const role = document.getElementById("role").value;
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;
      const user = users.find(u => u.email === email && u.password === password && u.role === role);
      if (user) {
        localStorage.setItem("currentUser", JSON.stringify(user));
        window.location.href = "dashboard.html";
      } else {
        alert("❌ Invalid credentials or role mismatch.");
      }
    });
  }

  if (signupForm) {
    signupForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const role = document.getElementById("role").value;
      const name = document.getElementById("name").value.trim();
      const email = document.getElementById("email").value.trim();
      const password = document.getElementById("password").value;

      if (users.some(u => u.email === email)) {
        alert("⚠️ Email already registered!");
        return;
      }

      const newUser = { role, name, email, password };
      users.push(newUser);
      localStorage.setItem("users", JSON.stringify(users));
      alert("✅ Signup successful! Please login.");
      window.location.href = "index.html";
    });
  }
});
