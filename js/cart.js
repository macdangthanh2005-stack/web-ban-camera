import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { collection, addDoc, doc, getDoc, updateDoc, increment } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

let currentUser = null;

// Tự động điền tên & SĐT nếu người dùng đã đăng nhập
onAuthStateChanged(auth, async (user) => {
  if (user) {
    currentUser = user;
    const userDoc = await getDoc(doc(db, "users", user.uid));
    if (userDoc.exists()) {
      const data = userDoc.data();
      if (data.fullName) document.getElementById("cust-name").value = data.fullName;
      if (data.phone) document.getElementById("cust-phone").value = data.phone;
    }
  } else {
    currentUser = null;
  }
});

function getCart() {
  return JSON.parse(localStorage.getItem("cameraCart")) || [];
}

function saveCart(cart) {
  localStorage.setItem("cameraCart", JSON.stringify(cart));
  renderCart();
}

function renderCart() {
  const container = document.getElementById("cart-items-container");
  const cart = getCart();

  if (cart.length === 0) {
    container.innerHTML = `
      <div class="bg-slate-900 rounded-xl border border-slate-800 p-10 text-center space-y-4">
        <p class="text-slate-400">Giỏ hàng của bạn đang trống.</p>
        <a href="index.html" class="inline-block bg-red-600 hover:bg-red-700 px-5 py-2.5 rounded-lg text-sm font-semibold">Khám phá camera ngay</a>
      </div>
    `;
    document.getElementById("subtotal-price").textContent = "0 ₫";
    document.getElementById("total-price").textContent = "0 ₫";
    return;
  }

  let subtotal = 0;

  container.innerHTML = cart
    .map((item, index) => {
      const itemTotal = item.price * item.quantity;
      subtotal += itemTotal;

      return `
        <div class="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div class="flex items-center gap-4 w-full sm:w-auto">
            <img src="${item.imageUrl}" alt="${item.name}" class="w-20 h-20 object-cover rounded-lg bg-slate-800" onerror="this.src='https://placehold.co/150x150?text=Camera'">
            <div>
              <h3 class="font-bold text-white">${item.name}</h3>
              <p class="text-sm text-red-400 font-semibold mt-0.5">${Number(item.price).toLocaleString("vi-VN")} ₫</p>
            </div>
          </div>

          <div class="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
            <div class="flex items-center bg-slate-950 border border-slate-700 rounded-lg">
              <button onclick="changeQty(${index}, -1)" class="px-3 py-1 text-slate-300 hover:text-white">-</button>
              <span class="px-3 py-1 text-sm font-semibold">${item.quantity}</span>
              <button onclick="changeQty(${index}, 1)" class="px-3 py-1 text-slate-300 hover:text-white">+</button>
            </div>

            <p class="text-sm font-bold text-white min-w-[110px] text-right">${itemTotal.toLocaleString("vi-VN")} ₫</p>

            <button onclick="removeItem(${index})" class="text-xs text-red-400 hover:text-red-300 px-2 py-1">Xóa</button>
          </div>
        </div>
      `;
    })
    .join("");

  document.getElementById("subtotal-price").textContent = subtotal.toLocaleString("vi-VN") + " ₫";
  document.getElementById("total-price").textContent = subtotal.toLocaleString("vi-VN") + " ₫";
}

window.changeQty = (index, delta) => {
  const cart = getCart();
  const item = cart[index];
  if (!item) return;

  const newQty = item.quantity + delta;
  if (newQty <= 0) {
    cart.splice(index, 1);
  } else if (item.stock && newQty > item.stock) {
    alert(`Chỉ còn ${item.stock} sản phẩm trong kho!`);
    return;
  } else {
    item.quantity = newQty;
  }
  saveCart(cart);
};

window.removeItem = (index) => {
  const cart = getCart();
  cart.splice(index, 1);
  saveCart(cart);
};

// Xử lý Đặt hàng
document.getElementById("checkout-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const cart = getCart();

  if (cart.length === 0) {
    alert("Giỏ hàng đang trống!");
    return;
  }

  if (!currentUser) {
    alert("Vui lòng đăng nhập tài khoản trước khi đặt hàng để lưu lịch sử đơn hàng!");
    window.location.href = "login.html";
    return;
  }

  const btn = document.getElementById("btn-checkout");
  btn.disabled = true;
  btn.textContent = "Đang xử lý đơn hàng...";

  const totalAmount = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const orderData = {
    userId: currentUser.uid,
    customerInfo: {
      fullName: document.getElementById("cust-name").value.trim(),
      phone: document.getElementById("cust-phone").value.trim(),
      address: document.getElementById("cust-address").value.trim(),
      email: currentUser.email
    },
    paymentMethod: document.getElementById("payment-method").value,
    items: cart.map((item) => ({
      productId: item.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
      imageUrl: item.imageUrl
    })),
    totalAmount: totalAmount,
    status: "Chờ xác nhận",
    createdAt: new Date().toISOString()
  };

  try {
    // 1. Lưu đơn hàng lên Firestore
    await addDoc(collection(db, "orders"), orderData);

    // 2. Trừ số lượng tồn kho tương ứng trên từng sản phẩm
    for (const item of cart) {
      const prodRef = doc(db, "products", item.id);
      await updateDoc(prodRef, {
        stock: increment(-item.quantity)
      });
    }

    // 3. Xóa giỏ hàng localStorage & chuyển sang trang lịch sử đơn hàng
    localStorage.removeItem("cameraCart");
    alert("Đặt hàng thành công! Bạn có thể theo dõi trạng thái đơn hàng tại trang Đơn mua.");
    window.location.href = "orders.html";
  } catch (error) {
    alert("Lỗi khi đặt hàng: " + error.message);
    btn.disabled = false;
    btn.textContent = "Xác nhận đặt hàng";
  }
});

renderCart();