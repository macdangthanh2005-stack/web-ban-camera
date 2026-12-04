import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import { collection, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

let allProducts = [];
let selectedCategory = "ALL";
let searchKeyword = "";
let activeModalProduct = null;
let modalQuantity = 1;

// 1. CẬP NHẬT SỐ LƯỢNG GIỎ HÀNG
function updateCartBadge() {
  const cart = JSON.parse(localStorage.getItem("cameraCart")) || [];
  const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0);
  document.getElementById("cart-count").textContent = totalQty;
}

// 2. HIỂN THỊ MENU TÀI KHOẢN THEO TRẠNG THÁI ĐĂNG NHẬP
onAuthStateChanged(auth, async (user) => {
  const userMenu = document.getElementById("user-menu");
  if (!user) {
    localStorage.removeItem("currentUser");
    userMenu.innerHTML = `<a href="login.html" class="bg-red-600 hover:bg-red-700 px-4 py-2 rounded-lg font-semibold transition">Đăng nhập</a>`;
    return;
  }

  const userDoc = await getDoc(doc(db, "users", user.uid));
  const userData = userDoc.exists() ? userDoc.data() : { fullName: user.email, role: "customer" };
  localStorage.setItem("currentUser", JSON.stringify(userData));

  const adminLink = userData.role === "admin"
    ? `<a href="admin.html" class="bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500 hover:text-slate-950 px-3 py-1.5 rounded-lg font-medium transition">Quản trị</a>`
    : `<a href="orders.html" class="bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg font-medium transition">Đơn mua</a>`;

  userMenu.innerHTML = `
    <span class="hidden md:inline text-xs text-slate-300">Xin chào, <strong class="text-white">${userData.fullName}</strong></span>
    ${adminLink}
    <button id="btn-logout-home" class="bg-slate-800 hover:bg-red-600 px-3 py-1.5 rounded-lg text-xs transition">Thoát</button>
  `;

  document.getElementById("btn-logout-home").addEventListener("click", async () => {
    await signOut(auth);
    localStorage.removeItem("currentUser");
    window.location.reload();
  });
});

// 3. LẤY DANH SÁCH SẢN PHẨM TỪ FIRESTORE
async function fetchProducts() {
  const grid = document.getElementById("product-grid");
  try {
    const snapshot = await getDocs(collection(db, "products"));
    allProducts = [];
    snapshot.forEach((docSnap) => {
      allProducts.push({ id: docSnap.id, ...docSnap.data() });
    });
    renderProducts();
  } catch (error) {
    grid.innerHTML = `<p class="col-span-full text-center text-red-400 py-10">Lỗi tải sản phẩm: ${error.message}</p>`;
  }
}

// 4. LỌC & HIỂN THỊ SẢN PHẨM
function renderProducts() {
  const grid = document.getElementById("product-grid");
  const countEl = document.getElementById("product-result-count");

  const filtered = allProducts.filter((p) => {
    const matchCategory = selectedCategory === "ALL" || p.category === selectedCategory;
    const keyword = searchKeyword.trim().toLowerCase();
    const matchSearch =
      !keyword ||
      p.name.toLowerCase().includes(keyword) ||
      p.brand.toLowerCase().includes(keyword) ||
      p.specs.toLowerCase().includes(keyword);
    return matchCategory && matchSearch;
  });

  countEl.textContent = `Hiển thị ${filtered.length} sản phẩm`;

  if (filtered.length === 0) {
    grid.innerHTML = `<p class="col-span-full text-center text-slate-500 py-10">Không tìm thấy sản phẩm phù hợp.</p>`;
    return;
  }

  grid.innerHTML = filtered
    .map((p) => {
      const outOfStock = p.stock <= 0;
      return `
        <div class="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between hover:border-red-500/50 transition">
          <!-- Vùng bấm mở Pop-up chi tiết -->
          <div onclick="openProductModal('${p.id}')" class="cursor-pointer group">
            <div class="aspect-square bg-slate-800 overflow-hidden">
              <img src="${p.imageUrl}" alt="${p.name}" class="w-full h-full object-cover group-hover:scale-105 transition duration-300" onerror="this.src='https://placehold.co/400x400?text=Camera'">
            </div>
            <div class="p-4 pb-2">
              <div class="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                <span class="bg-slate-800 px-2 py-0.5 rounded text-slate-300">${p.brand}</span>
                <span>Kho: ${p.stock}</span>
              </div>
              <h2 class="font-bold text-base text-white line-clamp-1 group-hover:text-red-400 transition">${p.name}</h2>
              <p class="text-xs text-slate-400 mt-1 line-clamp-2">${p.specs}</p>
              <p class="text-[11px] text-red-400/80 mt-2">Bấm để xem chi tiết →</p>
            </div>
          </div>

          <div class="p-4 pt-2 flex items-center justify-between gap-2">
            <span class="text-red-400 font-extrabold text-base">${Number(p.price).toLocaleString("vi-VN")} ₫</span>
            <button
              type="button"
              onclick="addToCart('${p.id}', 1)"
              ${outOfStock ? "disabled" : ""}
              class="px-3.5 py-2 rounded-lg text-xs font-bold transition ${
                outOfStock
                  ? "bg-slate-800 text-slate-500 cursor-not-allowed"
                  : "bg-red-600 hover:bg-red-700 text-white"
              }">
              ${outOfStock ? "Hết hàng" : "+ Giỏ hàng"}
            </button>
          </div>
        </div>
      `;
    })
    .join("");
}

// 5. MỞ & ĐIỀU KHIỂN POP-UP CHI TIẾT SẢN PHẨM
const modal = document.getElementById("product-modal");

window.openProductModal = (productId) => {
  const product = allProducts.find((item) => item.id === productId);
  if (!product) return;

  activeModalProduct = product;
  modalQuantity = 1;

  document.getElementById("modal-img").src = product.imageUrl;
  document.getElementById("modal-img").alt = product.name;
  document.getElementById("modal-brand").textContent = product.brand;
  document.getElementById("modal-category").textContent = product.category;
  document.getElementById("modal-name").textContent = product.name;
  document.getElementById("modal-price").textContent = `${Number(product.price).toLocaleString("vi-VN")} ₫`;
  document.getElementById("modal-stock").textContent = product.stock > 0 ? `Tình trạng: Còn ${product.stock} sản phẩm trong kho` : "Tình trạng: Hết hàng";
  document.getElementById("modal-specs").textContent = product.specs;
  document.getElementById("modal-qty-value").textContent = modalQuantity;

  const modalAddBtn = document.getElementById("modal-add-to-cart");
  if (product.stock <= 0) {
    modalAddBtn.disabled = true;
    modalAddBtn.textContent = "Hết hàng";
  } else {
    modalAddBtn.disabled = false;
    modalAddBtn.textContent = "Thêm vào giỏ hàng";
  }

  modal.classList.remove("hidden");
  modal.classList.add("flex");
};

function closeProductModal() {
  modal.classList.add("hidden");
  modal.classList.remove("flex");
  activeModalProduct = null;
}

document.getElementById("close-modal-btn").addEventListener("click", closeProductModal);

// Bấm ra vùng nền tối bên ngoài Pop-up để đóng
modal.addEventListener("click", (e) => {
  if (e.target === modal) {
    closeProductModal();
  }
});

// Tăng/giảm số lượng trong Pop-up
document.getElementById("modal-qty-minus").addEventListener("click", () => {
  if (modalQuantity > 1) {
    modalQuantity -= 1;
    document.getElementById("modal-qty-value").textContent = modalQuantity;
  }
});

document.getElementById("modal-qty-plus").addEventListener("click", () => {
  if (!activeModalProduct) return;
  if (modalQuantity < activeModalProduct.stock) {
    modalQuantity += 1;
    document.getElementById("modal-qty-value").textContent = modalQuantity;
  } else {
    alert(`Chỉ còn ${activeModalProduct.stock} sản phẩm trong kho!`);
  }
});

// Nút thêm vào giỏ ngay trong Pop-up
document.getElementById("modal-add-to-cart").addEventListener("click", () => {
  if (!activeModalProduct) return;
  window.addToCart(activeModalProduct.id, modalQuantity);
  closeProductModal();
});

// 6. THÊM VÀO GIỎ HÀNG
window.addToCart = (productId, qtyToAdd = 1) => {
  const product = allProducts.find((item) => item.id === productId);
  if (!product) return;

  const cart = JSON.parse(localStorage.getItem("cameraCart")) || [];
  const existing = cart.find((item) => item.id === productId);
  const currentInCart = existing ? existing.quantity : 0;

  if (currentInCart + qtyToAdd > product.stock) {
    alert(`Số lượng vượt quá tồn kho hiện có (${product.stock} sản phẩm)!`);
    return;
  }

  if (existing) {
    existing.quantity += qtyToAdd;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      imageUrl: product.imageUrl,
      stock: Number(product.stock),
      quantity: qtyToAdd
    });
  }

  localStorage.setItem("cameraCart", JSON.stringify(cart));
  updateCartBadge();
  alert(`Đã thêm ${qtyToAdd} "${product.name}" vào giỏ hàng!`);
};

// Sự kiện lọc danh mục
document.querySelectorAll(".cat-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    selectedCategory = btn.dataset.category;
    document.querySelectorAll(".cat-btn").forEach((b) => {
      b.classList.remove("bg-red-600", "text-white");
      b.classList.add("bg-slate-800", "text-slate-300");
    });
    btn.classList.remove("bg-slate-800", "text-slate-300");
    btn.classList.add("bg-red-600", "text-white");
    renderProducts();
  });
});

// Sự kiện tìm kiếm
document.getElementById("search-input").addEventListener("input", (e) => {
  searchKeyword = e.target.value;
  renderProducts();
});

// Khởi chạy
updateCartBadge();
fetchProducts();