import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { collection, addDoc, getDocs, deleteDoc, doc, getDoc, updateDoc, query, orderBy } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

// 1. KIỂM TRA QUYỀN ADMIN (ROUTE GUARD)
onAuthStateChanged(auth, async (user) => {
  if (!user) {
    window.location.href = "login.html";
    return;
  }
  const userDoc = await getDoc(doc(db, "users", user.uid));
  if (!userDoc.exists() || userDoc.data().role !== "admin") {
    alert("Bạn không có quyền truy cập trang Quản trị!");
    window.location.href = "index.html";
    return;
  }
  // Đúng là Admin thì tải dữ liệu
  loadProducts();
  loadOrders();
});

// Đăng xuất
document.getElementById("btn-logout").addEventListener("click", async () => {
  await signOut(auth);
  localStorage.removeItem("currentUser");
  window.location.href = "login.html";
});

// 2. THÊM SẢN PHẨM MỚI
document.getElementById("add-product-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const productData = {
    name: document.getElementById("prod-name").value,
    brand: document.getElementById("prod-brand").value,
    category: document.getElementById("prod-category").value,
    price: Number(document.getElementById("prod-price").value),
    stock: Number(document.getElementById("prod-stock").value),
    imageUrl: document.getElementById("prod-image").value,
    specs: document.getElementById("prod-specs").value,
    createdAt: new Date().toISOString()
  };

  try {
    await addDoc(collection(db, "products"), productData);
    alert("Thêm sản phẩm thành công!");
    e.target.reset();
    loadProducts();
  } catch (error) {
    alert("Lỗi thêm sản phẩm: " + error.message);
  }
});

// 3. HIỂN THỊ & XÓA SẢN PHẨM
async function loadProducts() {
  const listEl = document.getElementById("admin-product-list");
  listEl.innerHTML = `<tr><td colspan="5" class="py-4 text-center text-slate-500">Đang tải dữ liệu...</td></tr>`;

  const snapshot = await getDocs(collection(db, "products"));
  document.getElementById("stat-products").textContent = snapshot.size;

  if (snapshot.empty) {
    listEl.innerHTML = `<tr><td colspan="5" class="py-4 text-center text-slate-500">Chưa có sản phẩm nào. Hãy thêm ở form bên trái!</td></tr>`;
    return;
  }

  let html = "";
  snapshot.forEach((docSnap) => {
    const p = docSnap.data();
    html += `
      <tr class="hover:bg-slate-800/40">
        <td class="py-3 px-2 flex items-center gap-3">
          <img src="${p.imageUrl}" class="w-12 h-12 object-cover rounded bg-slate-800" onerror="this.src='https://placehold.co/100x100?text=Camera'">
          <div>
            <p class="font-semibold text-white">${p.name}</p>
            <p class="text-xs text-slate-400 line-clamp-1">${p.specs}</p>
          </div>
        </td>
        <td class="py-3 px-2">
          <span class="text-xs bg-slate-800 px-2 py-1 rounded text-slate-300">${p.brand}</span>
          <p class="text-xs text-slate-500 mt-1">${p.category}</p>
        </td>
        <td class="py-3 px-2 font-semibold text-red-400">${p.price.toLocaleString("vi-VN")} ₫</td>
        <td class="py-3 px-2">${p.stock}</td>
        <td class="py-3 px-2 text-right">
          <button onclick="deleteProduct('${docSnap.id}')" class="text-xs bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white px-3 py-1.5 rounded transition">Xóa</button>
        </td>
      </tr>
    `;
  });
  listEl.innerHTML = html;
}

window.deleteProduct = async (id) => {
  if (confirm("Bạn có chắc muốn xóa camera này không?")) {
    await deleteDoc(doc(db, "products", id));
    loadProducts();
  }
};

// 4. HIỂN THỊ & DUYỆT ĐƠN HÀNG
async function loadOrders() {
  const orderListEl = document.getElementById("admin-order-list");
  const q = query(collection(db, "orders"), orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);

  document.getElementById("stat-orders").textContent = snapshot.size;

  if (snapshot.empty) {
    orderListEl.innerHTML = `<tr><td colspan="5" class="py-4 text-center text-slate-500">Chưa có đơn hàng nào.</td></tr>`;
    return;
  }

  let totalRevenue = 0;
  let html = "";

  snapshot.forEach((docSnap) => {
    const o = docSnap.data();
    if (o.status === "Hoàn thành") {
      totalRevenue += o.totalAmount;
    }

    const itemsSummary = o.items.map(item => `${item.name} (x${item.quantity})`).join("<br>");

    // Màu sắc trạng thái
    let badgeColor = "bg-amber-500/20 text-amber-400";
    if (o.status === "Đang giao") badgeColor = "bg-blue-500/20 text-blue-400";
    if (o.status === "Hoàn thành") badgeColor = "bg-emerald-500/20 text-emerald-400";
    if (o.status === "Đã hủy") badgeColor = "bg-red-500/20 text-red-400";

    html += `
      <tr class="hover:bg-slate-800/40">
        <td class="py-3 px-2">
          <p class="font-semibold text-white">${o.customerInfo.fullName}</p>
          <p class="text-xs text-slate-400">${o.customerInfo.phone}</p>
          <p class="text-xs text-slate-500">${o.customerInfo.address}</p>
        </td>
        <td class="py-3 px-2 text-xs text-slate-300">${itemsSummary}</td>
        <td class="py-3 px-2 font-bold text-red-400">${o.totalAmount.toLocaleString("vi-VN")} ₫</td>
        <td class="py-3 px-2">
          <span class="text-xs px-2.5 py-1 rounded-full font-medium ${badgeColor}">${o.status}</span>
        </td>
        <td class="py-3 px-2 text-right">
          <select onchange="updateOrderStatus('${docSnap.id}', this.value)" class="bg-slate-950 border border-slate-700 text-xs rounded px-2 py-1.5 text-white">
            <option value="Chờ xác nhận" ${o.status === "Chờ xác nhận" ? "selected" : ""}>Chờ xác nhận</option>
            <option value="Đang giao" ${o.status === "Đang giao" ? "selected" : ""}>Đang giao</option>
            <option value="Hoàn thành" ${o.status === "Hoàn thành" ? "selected" : ""}>Hoàn thành</option>
            <option value="Đã hủy" ${o.status === "Đã hủy" ? "selected" : ""}>Đã hủy</option>
          </select>
        </td>
      </tr>
    `;
  });

  document.getElementById("stat-revenue").textContent = totalRevenue.toLocaleString("vi-VN") + " ₫";
  orderListEl.innerHTML = html;
}

window.updateOrderStatus = async (orderId, newStatus) => {
  await updateDoc(doc(db, "orders", orderId), { status: newStatus });
  loadOrders();
};