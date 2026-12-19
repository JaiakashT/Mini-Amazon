/**
 * public/app.js
 * Mini Amazon frontend (Vanilla JS + Fetch API)
 *
 * - Guests store cart items in localStorage (`mini_amazon_guest_cart`).
 * - Logged-in users store cart items in MySQL via /api/cart.
 * - On login / register, any guest cart items are merged via POST /api/cart/merge.
 */

const TOKEN_KEY = 'mini_amazon_token';
const GUEST_CART_KEY = 'mini_amazon_guest_cart';

// Application state
const state = {
  user: null,
  token: localStorage.getItem(TOKEN_KEY) || null,
  products: [],
  activeProduct: null,
  cartItems: [],
  cartTotal: 0,
  authMode: 'login',
};

// DOM references
const el = {
  brandLink: document.getElementById('brandLink'),
  searchForm: document.getElementById('searchForm'),
  categorySelect: document.getElementById('categorySelect'),
  searchInput: document.getElementById('searchInput'),
  catalogHeading: document.getElementById('catalogHeading'),
  resultsCount: document.getElementById('resultsCount'),
  sessionBanner: document.getElementById('sessionBanner'),
  productGrid: document.getElementById('productGrid'),
  ordersBtn: document.getElementById('ordersBtn'),
  authBtn: document.getElementById('authBtn'),
  cartBtn: document.getElementById('cartBtn'),
  cartCount: document.getElementById('cartCount'),
  // Product modal
  productModal: document.getElementById('productModal'),
  pmImage: document.getElementById('pmImage'),
  pmCategory: document.getElementById('pmCategory'),
  pmTitle: document.getElementById('pmTitle'),
  pmPrice: document.getElementById('pmPrice'),
  pmStock: document.getElementById('pmStock'),
  pmDescription: document.getElementById('pmDescription'),
  pmQty: document.getElementById('pmQty'),
  pmAddBtn: document.getElementById('pmAddBtn'),
  // Cart modal
  cartModal: document.getElementById('cartModal'),
  cartHint: document.getElementById('cartHint'),
  cartItemsContainer: document.getElementById('cartItemsContainer'),
  cartSummary: document.getElementById('cartSummary'),
  cartTotal: document.getElementById('cartTotal'),
  checkoutBtn: document.getElementById('checkoutBtn'),
  // Auth modal
  authModal: document.getElementById('authModal'),
  authModalTitle: document.getElementById('authModalTitle'),
  authForm: document.getElementById('authForm'),
  nameGroup: document.getElementById('nameGroup'),
  authName: document.getElementById('authName'),
  authEmail: document.getElementById('authEmail'),
  authPassword: document.getElementById('authPassword'),
  authError: document.getElementById('authError'),
  authSubmitBtn: document.getElementById('authSubmitBtn'),
  // Orders modal
  ordersModal: document.getElementById('ordersModal'),
  ordersContainer: document.getElementById('ordersContainer'),
  // Toast
  toast: document.getElementById('toast'),
};

// -------------------- Helpers --------------------

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(amount) {
  return `$${Number(amount).toFixed(2)}`;
}

let toastTimer = null;
function showToast(message, isError = false) {
  el.toast.textContent = message;
  el.toast.classList.toggle('error', isError);
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.hidden = true;
  }, 3000);
}

function openModal(modalEl) {
  modalEl.hidden = false;
}

function closeModal(modalEl) {
  modalEl.hidden = true;
}

async function apiFetch(url, options = {}) {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const error = new Error(data.error || `Request failed (${response.status})`);
    error.status = response.status;
    throw error;
  }

  return data;
}

// -------------------- Guest Cart (localStorage) --------------------

function readGuestCart() {
  try {
    const raw = localStorage.getItem(GUEST_CART_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeGuestCart(items) {
  localStorage.setItem(GUEST_CART_KEY, JSON.stringify(items));
}

function clearGuestCart() {
  localStorage.removeItem(GUEST_CART_KEY);
}

function syncGuestCartToState() {
  const items = readGuestCart();
  state.cartItems = items;
  state.cartTotal = Number(
    items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0).toFixed(2)
  );
  updateCartBadge();
}

function updateCartBadge() {
  const count = state.cartItems.reduce((sum, item) => sum + item.quantity, 0);
  el.cartCount.textContent = String(count);
}

// -------------------- Auth UI & Session --------------------

function updateAuthUI() {
  if (state.user) {
    el.authBtn.textContent = 'Sign Out';
    el.ordersBtn.hidden = false;
    el.sessionBanner.textContent = `Signed in as ${state.user.name}`;
  } else {
    el.authBtn.textContent = 'Sign In';
    el.ordersBtn.hidden = true;
    el.sessionBanner.textContent = 'Browsing as guest (cart saved locally)';
  }
}

function setAuthMode(mode) {
  state.authMode = mode;
  document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.authTab === mode);
  });

  const isRegister = mode === 'register';
  el.authModalTitle.textContent = isRegister ? 'Create Account' : 'Sign In';
  el.nameGroup.hidden = !isRegister;
  el.authName.required = isRegister;
  el.authPassword.autocomplete = isRegister ? 'new-password' : 'current-password';
  el.authSubmitBtn.textContent = isRegister ? 'Create Account' : 'Sign In';
  el.authError.hidden = true;
}

async function restoreSession() {
  if (!state.token) {
    state.user = null;
    updateAuthUI();
    syncGuestCartToState();
    return;
  }

  try {
    const data = await apiFetch('/api/auth/me');
    state.user = data.user;
    updateAuthUI();
    await loadServerCart();
  } catch {
    // Expired or invalid token
    state.token = null;
    state.user = null;
    localStorage.removeItem(TOKEN_KEY);
    updateAuthUI();
    syncGuestCartToState();
  }
}

function logout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem(TOKEN_KEY);
  updateAuthUI();
  syncGuestCartToState();
  showToast('Signed out.');
}

// -------------------- Products --------------------

async function loadCategories() {
  try {
    const { categories } = await apiFetch('/api/products/categories');
    el.categorySelect.innerHTML =
      '<option value="All">All Categories</option>' +
      categories
        .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
        .join('');
  } catch (err) {
    console.error('Failed to load categories:', err.message);
  }
}

async function loadProducts() {
  const q = el.searchInput.value.trim();
  const category = el.categorySelect.value;

  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (category && category !== 'All') params.set('category', category);

  const queryString = params.toString() ? `?${params.toString()}` : '';
  el.resultsCount.textContent = 'Loading products...';

  try {
    const { products } = await apiFetch(`/api/products${queryString}`);
    state.products = products;
    el.catalogHeading.textContent =
      category && category !== 'All' ? category : q ? `Search: "${q}"` : 'All Products';
    el.resultsCount.textContent = `${products.length} product${products.length === 1 ? '' : 's'} found`;
    renderProducts(products);
  } catch (err) {
    el.resultsCount.textContent = 'Could not load products.';
    showToast(err.message, true);
  }
}

function renderProducts(products) {
  if (products.length === 0) {
    el.productGrid.innerHTML = `
      <div class="empty-state">
        <p>No products matched your search. Try another keyword or category.</p>
      </div>
    `;
    return;
  }

  el.productGrid.innerHTML = products
    .map((p) => {
      const inStock = p.stock > 0;
      return `
        <article class="product-card">
          <div class="product-img-wrap" data-view-id="${p.id}">
            <img src="${escapeHtml(p.image_url)}" alt="${escapeHtml(p.name)}" loading="lazy" />
          </div>
          <div class="product-body">
            <span class="badge">${escapeHtml(p.category)}</span>
            <h3 class="product-title" data-view-id="${p.id}">${escapeHtml(p.name)}</h3>
            <p class="product-price">${formatPrice(p.price)}</p>
            <span class="stock-label ${inStock ? '' : 'out'}">
              ${inStock ? `In stock (${p.stock})` : 'Out of stock'}
            </span>
            <div class="card-actions">
              <button type="button" class="btn btn-secondary" data-view-id="${p.id}">
                Details
              </button>
              <button
                type="button"
                class="btn btn-primary"
                data-add-id="${p.id}"
                ${inStock ? '' : 'disabled'}
              >
                Add to Cart
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join('');
}

async function openProductDetail(productId) {
  try {
    const { product } = await apiFetch(`/api/products/${productId}`);
    state.activeProduct = product;

    el.pmImage.src = product.image_url;
    el.pmImage.alt = product.name;
    el.pmCategory.textContent = product.category;
    el.pmTitle.textContent = product.name;
    el.pmPrice.textContent = formatPrice(product.price);
    el.pmDescription.textContent = product.description;

    const inStock = product.stock > 0;
    el.pmStock.textContent = inStock ? `In stock (${product.stock} available)` : 'Out of stock';
    el.pmStock.style.color = inStock ? 'var(--success)' : 'var(--danger)';
    el.pmQty.value = '1';
    el.pmQty.max = String(Math.max(1, product.stock));
    el.pmQty.disabled = !inStock;
    el.pmAddBtn.disabled = !inStock;

    openModal(el.productModal);
  } catch (err) {
    showToast(err.message, true);
  }
}

// -------------------- Cart Operations --------------------

async function loadServerCart() {
  const data = await apiFetch('/api/cart');
  state.cartItems = data.items;
  state.cartTotal = data.total;
  updateCartBadge();
}

async function addToCart(productId, quantity = 1) {
  if (state.user) {
    try {
      const data = await apiFetch('/api/cart', {
        method: 'POST',
        body: JSON.stringify({ productId, quantity }),
      });
      state.cartItems = data.items;
      state.cartTotal = data.total;
      updateCartBadge();
      showToast('Added to cart.');
    } catch (err) {
      showToast(err.message, true);
    }
    return;
  }

  // Guest cart in localStorage
  const product = state.products.find((p) => p.id === productId) || state.activeProduct;
  if (!product) return;

  const items = readGuestCart();
  const existing = items.find((i) => i.product_id === productId);
  const newQty = (existing ? existing.quantity : 0) + quantity;

  if (newQty > product.stock) {
    showToast(`Only ${product.stock} unit(s) available in stock.`, true);
    return;
  }

  if (existing) {
    existing.quantity = newQty;
    existing.subtotal = Number((existing.price * newQty).toFixed(2));
  } else {
    items.push({
      product_id: product.id,
      name: product.name,
      price: Number(product.price),
      image_url: product.image_url,
      stock: product.stock,
      quantity,
      subtotal: Number((Number(product.price) * quantity).toFixed(2)),
    });
  }

  writeGuestCart(items);
  syncGuestCartToState();
  showToast('Added to cart.');
}

async function updateCartQuantity(productId, newQuantity) {
  if (state.user) {
    try {
      const data =
        newQuantity <= 0
          ? await apiFetch(`/api/cart/${productId}`, { method: 'DELETE' })
          : await apiFetch(`/api/cart/${productId}`, {
              method: 'PUT',
              body: JSON.stringify({ quantity: newQuantity }),
            });
      state.cartItems = data.items;
      state.cartTotal = data.total;
      updateCartBadge();
      renderCartModal();
    } catch (err) {
      showToast(err.message, true);
    }
    return;
  }

  let items = readGuestCart();
  if (newQuantity <= 0) {
    items = items.filter((i) => i.product_id !== productId);
  } else {
    const target = items.find((i) => i.product_id === productId);
    if (target) {
      if (newQuantity > target.stock) {
        showToast(`Only ${target.stock} unit(s) available in stock.`, true);
        return;
      }
      target.quantity = newQuantity;
      target.subtotal = Number((target.price * newQuantity).toFixed(2));
    }
  }
  writeGuestCart(items);
  syncGuestCartToState();
  renderCartModal();
}

function renderCartModal() {
  if (state.user) {
    el.cartHint.textContent = 'Synced with your account.';
  } else {
    el.cartHint.textContent =
      'Saved locally as guest. Sign in to merge this cart and place an order.';
  }

  if (state.cartItems.length === 0) {
    el.cartItemsContainer.innerHTML =
      '<div class="empty-state"><p>Your shopping cart is empty.</p></div>';
    el.cartSummary.hidden = true;
    return;
  }

  el.cartItemsContainer.innerHTML = state.cartItems
    .map(
      (item) => `
        <div class="cart-row">
          <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" />
          <div class="cart-row-info">
            <p class="cart-row-title">${escapeHtml(item.name)}</p>
            <span class="cart-row-price">
              ${formatPrice(item.price)} each &middot; Subtotal: ${formatPrice(item.price * item.quantity)}
            </span>
          </div>
          <div class="cart-row-controls">
            <button type="button" class="qty-btn" data-qty-id="${item.product_id}" data-qty-next="${item.quantity - 1}">-</button>
            <span>${item.quantity}</span>
            <button type="button" class="qty-btn" data-qty-id="${item.product_id}" data-qty-next="${item.quantity + 1}">+</button>
            <button type="button" class="btn btn-danger" data-remove-id="${item.product_id}">Remove</button>
          </div>
        </div>
      `
    )
    .join('');

  el.cartTotal.textContent = formatPrice(state.cartTotal);
  el.cartSummary.hidden = false;
  el.checkoutBtn.textContent = state.user ? 'Place Order' : 'Sign In to Checkout';
}

// -------------------- Orders --------------------

async function placeOrder() {
  if (!state.user) {
    closeModal(el.cartModal);
    setAuthMode('login');
    openModal(el.authModal);
    return;
  }

  el.checkoutBtn.disabled = true;
  el.checkoutBtn.textContent = 'Placing order...';

  try {
    const data = await apiFetch('/api/orders', { method: 'POST' });
    state.cartItems = [];
    state.cartTotal = 0;
    updateCartBadge();
    renderCartModal();
    closeModal(el.cartModal);
    showToast(`Order #${data.order.id} placed successfully!`);
    await loadProducts(); // Refresh displayed stock counts
  } catch (err) {
    showToast(err.message, true);
  } finally {
    el.checkoutBtn.disabled = false;
    el.checkoutBtn.textContent = 'Place Order';
  }
}

async function openOrdersModal() {
  openModal(el.ordersModal);
  el.ordersContainer.innerHTML = '<p class="subtitle">Loading orders...</p>';

  try {
    const { orders } = await apiFetch('/api/orders');
    if (orders.length === 0) {
      el.ordersContainer.innerHTML =
        '<div class="empty-state"><p>You have not placed any orders yet.</p></div>';
      return;
    }

    el.ordersContainer.innerHTML = orders
      .map((order) => {
        const date = new Date(order.created_at).toLocaleString();
        const itemsHtml = order.items
          .map(
            (item) => `
              <div class="order-item-row">
                <div class="order-item-left">
                  <img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.name)}" />
                  <span>${escapeHtml(item.name)} &times; ${item.quantity}</span>
                </div>
                <strong>${formatPrice(item.price_at_order * item.quantity)}</strong>
              </div>
            `
          )
          .join('');

        return `
          <div class="order-card">
            <div class="order-header">
              <span><strong>Order #${order.id}</strong> &middot; ${escapeHtml(date)}</span>
              <span>Status: <strong>${escapeHtml(order.status)}</strong> &middot; Total: <strong>${formatPrice(order.total_amount)}</strong></span>
            </div>
            <div class="order-items">${itemsHtml}</div>
          </div>
        `;
      })
      .join('');
  } catch (err) {
    el.ordersContainer.innerHTML = `<p class="form-error">${escapeHtml(err.message)}</p>`;
  }
}

// -------------------- Event Listeners --------------------

el.brandLink.addEventListener('click', (e) => {
  e.preventDefault();
  el.searchInput.value = '';
  el.categorySelect.value = 'All';
  loadProducts();
});

el.searchForm.addEventListener('submit', (e) => {
  e.preventDefault();
  loadProducts();
});

el.categorySelect.addEventListener('change', () => {
  loadProducts();
});

el.productGrid.addEventListener('click', (e) => {
  const viewTarget = e.target.closest('[data-view-id]');
  if (viewTarget) {
    openProductDetail(Number(viewTarget.dataset.viewId));
    return;
  }

  const addTarget = e.target.closest('[data-add-id]');
  if (addTarget) {
    addToCart(Number(addTarget.dataset.addId), 1);
  }
});

el.pmAddBtn.addEventListener('click', async () => {
  if (!state.activeProduct) return;
  const qty = Math.max(1, Number(el.pmQty.value) || 1);
  await addToCart(state.activeProduct.id, qty);
  closeModal(el.productModal);
});

el.cartBtn.addEventListener('click', () => {
  renderCartModal();
  openModal(el.cartModal);
});

el.cartItemsContainer.addEventListener('click', (e) => {
  const qtyBtn = e.target.closest('[data-qty-id]');
  if (qtyBtn) {
    updateCartQuantity(Number(qtyBtn.dataset.qtyId), Number(qtyBtn.dataset.qtyNext));
    return;
  }

  const removeBtn = e.target.closest('[data-remove-id]');
  if (removeBtn) {
    updateCartQuantity(Number(removeBtn.dataset.removeId), 0);
  }
});

el.checkoutBtn.addEventListener('click', placeOrder);

el.ordersBtn.addEventListener('click', openOrdersModal);

el.authBtn.addEventListener('click', () => {
  if (state.user) {
    logout();
  } else {
    setAuthMode('login');
    openModal(el.authModal);
  }
});

document.querySelectorAll('[data-auth-tab]').forEach((tab) => {
  tab.addEventListener('click', () => setAuthMode(tab.dataset.authTab));
});

el.authForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  el.authError.hidden = true;
  el.authSubmitBtn.disabled = true;

  const isRegister = state.authMode === 'register';
  const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
  const payload = isRegister
    ? {
        name: el.authName.value.trim(),
        email: el.authEmail.value.trim(),
        password: el.authPassword.value,
      }
    : {
        email: el.authEmail.value.trim(),
        password: el.authPassword.value,
      };

  try {
    const data = await apiFetch(endpoint, {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    state.token = data.token;
    state.user = data.user;
    localStorage.setItem(TOKEN_KEY, data.token);
    updateAuthUI();

    // Merge guest localStorage cart into DB cart if present
    const guestItems = readGuestCart();
    if (guestItems.length > 0) {
      const merged = await apiFetch('/api/cart/merge', {
        method: 'POST',
        body: JSON.stringify({
          items: guestItems.map((i) => ({
            productId: i.product_id,
            quantity: i.quantity,
          })),
        }),
      });
      clearGuestCart();
      state.cartItems = merged.items;
      state.cartTotal = merged.total;
      updateCartBadge();
      showToast(`Welcome, ${state.user.name}! Your guest cart was merged.`);
    } else {
      await loadServerCart();
      showToast(`Welcome, ${state.user.name}!`);
    }

    el.authForm.reset();
    closeModal(el.authModal);
  } catch (err) {
    el.authError.textContent = err.message;
    el.authError.hidden = false;
  } finally {
    el.authSubmitBtn.disabled = false;
  }
});

// Close modals via X button or backdrop click
document.querySelectorAll('[data-close]').forEach((btn) => {
  btn.addEventListener('click', () => {
    closeModal(document.getElementById(btn.dataset.close));
  });
});

document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      closeModal(backdrop);
    }
  });
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-backdrop').forEach((m) => closeModal(m));
  }
});

// -------------------- Boot --------------------
(async function init() {
  await Promise.all([loadCategories(), loadProducts(), restoreSession()]);
})();
