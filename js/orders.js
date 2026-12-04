import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { collection, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

onAuthStateChanged(auth, async (user) => {
  const container = document.getElementById("orders-container");

  if (!user) {
    container.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center space-y-4">
        <p class="text-slate-400">Bạn cần đăng nhập để xem lịch sử đơn hàng.</p>
        <a href="login.html" class="inline-block bg-red-600 hover:bg-red-700 px-5 py-2.5 rounded-lg text-sm font-semibold">Đăng nhập ngay</a>
      </div>
    `;
    return;
  }

  const q = query(collection(db, "orders"), where("userId", "==", user.uid));
  const snapshot = await getDocs(q);

  if (snapshot.empty) {
    container.innerHTML = `
      <div class="bg-slate-900 border border-slate-800 rounded-xl p-8 text-center space-y-4">
        <p class="text-slate-400">Bạn chưa có đơn hàng nào.</p>
        <a href="index.html" class="inline-block bg-red-600 hover:bg-red-700 px-5 py-2.5 rounded-lg text-sm font-semibold">Mua sắm ngay</a>
      </div>
    `;
    return;
  }

  const orders = [];
  snapshot.forEach((docSnap) => {
    orders.push({ id: docSnap.id, ...docSnap.data() });
  });

  // Sắp xếp đơn mới nhất lên đầu
  orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  container.innerHTML = orders
    .map((o) => {
      let badgeColor = "bg-amber-500/20 text-amber-400";
      if (o.status === "Đang giao") badgeColor = "bg-blue-500/20 text-blue-400";
      if (o.status === "Hoàn thành") badgeColor = "bg-emerald-500/20 text-emerald-400";
      if (o.status === "Đã hủy") badgeColor = "bg-red-500/20 text-red-400";

      const itemsHtml = o.items
        .map(
          (item) => `
          <div class="flex justify-between text-sm text-slate-300 py-1">
            <span>${item.name} × ${item.quantity}</span>
            <span>${(item.price * item.quantity).toLocaleString("vi-VN")} ₫</span>
          </div>
        `
        )
        .join("");

      return `
        <div class="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <span class="text-xs text-slate-400">Mã đơn: <strong class="text-slate-200">${o.id}</strong></span>
              <p class="text-xs text-slate-500 mt-0.5">Ngày đặt: ${new Date(o.createdAt).toLocaleString("vi-VN")}</p>
            </div>
            <span class="text-xs px-3 py-1 rounded-full font-semibold ${badgeColor}">${o.status}</span>
          </div>

          <div class="divide-y divide-slate-800/60">
            ${itemsHtml}
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800 text-sm">
            <span class="text-xs text-slate-400">Thanh toán: ${o.paymentMethod} • Giao tới: ${o.customerInfo.address}</span>
            <span class="text-base font-extrabold text-red-400">Tổng: ${Number(o.totalAmount).toLocaleString("vi-VN")} ₫</span>
          </div>
        </div>
      `;
    })
    .join("");
});