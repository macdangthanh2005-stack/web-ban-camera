// Import các thư viện Firebase từ CDN (không cần cài npm phức tạp)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBFbK2qgQwO0RYibT_22yy0wWGuwYw4_v8",
  authDomain: "camera-shop-17e3f.firebaseapp.com",
  projectId: "camera-shop-17e3f",
  storageBucket: "camera-shop-17e3f.firebasestorage.app",
  messagingSenderId: "243274647681",
  appId: "1:243274647681:web:038a4caca1be48651de580"
};

// Khởi tạo Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);