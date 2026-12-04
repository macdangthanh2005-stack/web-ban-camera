import { auth, db } from "./firebase-config.js";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// Xử lý chuyển Tab giao diện
const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");

tabLogin.addEventListener("click", () => {
  loginForm.classList.remove("hidden");
  registerForm.classList.add("hidden");
  tabLogin.classList.add("bg-red-600", "text-white");
  tabLogin.classList.remove("text-slate-400");
  tabRegister.classList.remove("bg-red-600", "text-white");
  tabRegister.classList.add("text-slate-400");
});

tabRegister.addEventListener("click", () => {
  registerForm.classList.remove("hidden");
  loginForm.classList.add("hidden");
  tabRegister.classList.add("bg-red-600", "text-white");
  tabRegister.classList.remove("text-slate-400");
  tabLogin.classList.remove("bg-red-600", "text-white");
  tabLogin.classList.add("text-slate-400");
});

// 1. Xử lý Đăng Ký
registerForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const fullName = document.getElementById("reg-name").value;
  const phone = document.getElementById("reg-phone").value;
  const email = document.getElementById("reg-email").value;
  const password = document.getElementById("reg-password").value;

  try {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // Lưu thông tin user vào Firestore với quyền mặc định là "customer"
    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      fullName: fullName,
      phone: phone,
      email: email,
      role: "customer",
      createdAt: new Date().toISOString()
    });

    alert("Đăng ký thành công!");
    window.location.href = "index.html";
  } catch (error) {
    alert("Lỗi đăng ký: " + error.message);
  }
});

// 2. Xử lý Đăng Nhập & Phân quyền
loginForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = document.getElementById("login-email").value;
  const password = document.getElementById("login-password").value;

  try {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;

    // Lấy thông tin quyền (role) từ Firestore
    const userDoc = await getDoc(doc(db, "users", user.uid));
    if (userDoc.exists()) {
      const userData = userDoc.data();
      // Lưu tạm thông tin vào localStorage để hiển thị tên trên thanh menu
      localStorage.setItem("currentUser", JSON.stringify(userData));

      if (userData.role === "admin") {
        window.location.href = "admin.html"; // Chuyển sang trang quản trị
      } else {
        window.location.href = "index.html"; // Chuyển về trang mua sắm
      }
    }
  } catch (error) {
    alert("Sai email hoặc mật khẩu!");
  }
});