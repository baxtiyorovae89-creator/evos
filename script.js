document.addEventListener("DOMContentLoaded", () => {
  const supabase = window.evosSupabaseClient;
  const appStatus = document.getElementById("appStatus");
  const formatPrice = (price) => `${new Intl.NumberFormat("uz-UZ").format(Number(price) || 0)} so'm`;
  const cart = new Map();
  const recentOrdersKey = "evosOrderHistory";
  let categories = [];
  let products = [];
  let adminProducts = [];
  let orderCompleted = false;

  const showAppStatus = (message, isError = false) => {
    appStatus.textContent = message;
    appStatus.classList.toggle("error", isError);
    appStatus.hidden = !message;
  };

  if (!supabase) {
    showAppStatus("Supabase kutubxonasi yuklanmadi. Internet ulanishini tekshiring.", true);
    return;
  }

  const productModal = document.getElementById("productModal");
  const searchModal = document.getElementById("searchModal");
  const cartModal = document.getElementById("cartModal");
  const loginModal = document.getElementById("adminLoginModal");
  const adminPanel = document.getElementById("adminPanel");
  const cartItemsElement = document.getElementById("cartItems");
  const cartCount = document.getElementById("cartCount");
  const cartTotal = document.getElementById("cartTotal");
  const checkoutButton = document.getElementById("cartCheckout");
  const checkoutForm = document.getElementById("checkoutForm");
  const cartStatus = document.getElementById("cartStatus");
  const orderQr = document.getElementById("orderQr");
  const customerNameInput = document.getElementById("customerName");
  const customerPhoneInput = document.getElementById("customerPhone");
  const cartSuccess = document.getElementById("cartSuccess");
  const cartView = document.getElementById("cartView");
  const historyView = document.getElementById("historyView");
  const orderHistoryElement = document.getElementById("orderHistory");
  const cartTabs = document.querySelectorAll(".cart-tab");
  const loginForm = document.getElementById("adminLoginForm");
  const usernameInput = document.getElementById("adminUsername");
  const passwordInput = document.getElementById("adminPassword");
  const loginError = document.getElementById("adminLoginError");
  const productForm = document.getElementById("adminProductForm");
  const productNameInput = document.getElementById("productName");
  const productPriceInput = document.getElementById("productPrice");
  const productCategoryInput = document.getElementById("productCategory");
  const productImageInput = document.getElementById("productImage");
  const productImagePreview = document.getElementById("productImagePreview");
  const productError = document.getElementById("adminProductError");
  const productFormTitle = document.getElementById("adminProductFormTitle");
  const productSubmitButton = document.getElementById("adminProductSubmit");
  const cancelProductEditButton = document.getElementById("cancelProductEdit");
  let editingProductId = null;

  function showCartStatus(message, isError = true) {
    cartStatus.textContent = message;
    cartStatus.classList.toggle("error", isError);
    cartStatus.hidden = !message;
  }

  function showProductError(message) {
    productError.textContent = message;
    productError.hidden = !message;
  }

  function createUuid() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  function makeProductCard(product) {
    const card = document.createElement("article");
    card.className = "product-card";
    card.dataset.productId = product.id;
    card.dataset.desc = product.description || "";

    if (product.badge) {
      const badge = document.createElement("div");
      badge.className = "badge";
      badge.textContent = product.badge;
      card.appendChild(badge);
    }

    const imageWrap = document.createElement("div");
    imageWrap.className = "product-img";
    const image = document.createElement("img");
    image.src = product.image || "";
    image.alt = product.name;
    image.loading = "lazy";
    imageWrap.appendChild(image);

    const title = document.createElement("h3");
    title.className = "product-title";
    title.textContent = product.name;

    const bottom = document.createElement("div");
    bottom.className = "product-bottom";
    const price = document.createElement("p");
    price.className = "product-price";
    price.textContent = formatPrice(product.price);
    const addButton = document.createElement("button");
    addButton.className = "add-to-cart-btn";
    addButton.type = "button";
    addButton.textContent = "Savatga";
    bottom.append(price, addButton);
    card.append(imageWrap, title, bottom);

    card.addEventListener("click", (event) => {
      if (event.target.closest(".add-to-cart-btn")) return;
      openProductModal(card);
    });
    addButton.addEventListener("click", (event) => {
      event.stopPropagation();
      addProduct(card);
    });
    return card;
  }

  function openProductModal(card) {
    const product = products.find((item) => item.id === card.dataset.productId);
    if (!product) return;

    const badge = document.getElementById("modalBadge");
    document.getElementById("modalImg").src = product.image || "";
    document.getElementById("modalTitle").textContent = product.name;
    document.getElementById("modalDesc").textContent = product.description || "Ushbu mahsulot haqida batafsil ma'lumot kiritilmagan.";
    document.getElementById("modalPrice").textContent = formatPrice(product.price);
    badge.textContent = product.badge || "";
    badge.style.display = product.badge ? "inline-block" : "none";
    document.getElementById("modalBtn").dataset.productId = product.id;
    productModal.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  function renderMenu() {
    const nav = document.querySelector(".category-list");
    const area = document.querySelector(".products-area");
    const oldSections = area.querySelectorAll(".menu-section");
    oldSections.forEach((section) => section.remove());
    nav.replaceChildren();

    if (categories.length === 0) {
      showAppStatus("Supabase’da faol kategoriya topilmadi.", true);
      return;
    }

    const sectionByCategory = new Map();
    categories.forEach((category) => {
      const slug = String(category.slug || category.id);
      const link = document.createElement("a");
      link.href = `#${slug}`;
      link.className = "category-item";

      const icon = document.createElement("span");
      icon.className = "cat-icon";
      icon.textContent = category.icon || "🍽️";
      const name = document.createElement("span");
      name.className = "cat-name";
      name.textContent = category.name;
      link.append(icon, name);
      nav.appendChild(link);

      const section = document.createElement("section");
      section.id = slug;
      section.className = "menu-section";
      const header = document.createElement("div");
      header.className = "category-header";
      const headerIcon = document.createElement("span");
      headerIcon.className = "header-icon";
      headerIcon.textContent = category.icon || "🍽️";
      const title = document.createElement("h2");
      title.textContent = category.name;
      header.append(headerIcon, title);
      const grid = document.createElement("div");
      grid.className = "products-grid";
      section.append(header, grid);
      area.appendChild(section);
      sectionByCategory.set(category.id, section);
    });

    let uncategorizedCount = 0;
    products.forEach((product) => {
      const section = sectionByCategory.get(product.category_id);
      if (!section) {
        uncategorizedCount += 1;
        return;
      }
      section.querySelector(".products-grid").appendChild(makeProductCard(product));
    });

    categories.forEach((category) => {
      const section = sectionByCategory.get(category.id);
      if (section.querySelector(".products-grid").childElementCount === 0) {
        const empty = document.createElement("p");
        empty.className = "empty-category";
        empty.textContent = "Bu kategoriyada hozircha mahsulot yo‘q.";
        section.querySelector(".products-grid").appendChild(empty);
      }
    });
    if (uncategorizedCount) {
      showAppStatus(`${uncategorizedCount} ta mahsulot mavjud bo‘lmagan kategoriyaga bog‘langan. Supabase’dagi category_id qiymatini tekshiring.`, true);
    } else if (products.length === 0) {
      showAppStatus("Ulanish muvaffaqiyatli, lekin products jadvalida faol mahsulotlar yo‘q.");
    } else {
      showAppStatus("");
    }
    observeMenuSections();
  }

  function observeMenuSections() {
    const sections = document.querySelectorAll(".menu-section");
    const navLinks = document.querySelectorAll(".category-item");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => link.classList.toggle("active", link.hash === `#${entry.target.id}`));
      });
    }, { rootMargin: "-130px 0px -70% 0px", threshold: 0 });
    sections.forEach((section) => observer.observe(section));
  }

  async function loadMenu() {
    const [categoryResult, productResult] = await Promise.all([
      supabase.from("categories").select("id,name,slug,icon").order("created_at"),
      supabase.from("products").select("id,name,description,price,image,category_id,badge,is_active").eq("is_active", true).order("created_at")
    ]);

    if (categoryResult.error) throw new Error(`categories jadvali: ${categoryResult.error.message}`);
    if (productResult.error) throw new Error(`products jadvali: ${productResult.error.message}`);
    categories = categoryResult.data || [];
    products = productResult.data || [];
    renderMenu();
    renderCategoryOptions();
  }

  function bindStaticMenuFallback() {
    products = [];
    let fallbackIndex = 0;

    document.querySelectorAll(".main-content .menu-section").forEach((section) => {
      section.querySelectorAll(".product-card").forEach((card) => {
        fallbackIndex += 1;
        const name = card.querySelector(".product-title")?.textContent.trim();
        if (!name) return;

        const priceText = card.querySelector(".product-price")?.textContent || "0";
        const price = Number(priceText.replace(/\D/g, "")) || 0;
        const image = card.querySelector(".product-img img")?.getAttribute("src") || "";
        const badge = card.querySelector(".badge")?.textContent.trim() || "";
        const id = `static-${section.id}-${fallbackIndex}`;
        const product = { id, name, price, image, badge, description: "" };

        card.dataset.productId = id;
        products.push(product);

        card.addEventListener("click", (event) => {
          if (!event.target.closest(".add-to-cart-btn")) openProductModal(card);
        });
        card.querySelector(".add-to-cart-btn")?.addEventListener("click", (event) => {
          event.stopPropagation();
          addProduct(card);
        });
      });
    });

    renderCategoryOptions();
  }

  function addProduct(card) {
    const product = products.find((item) => item.id === card.dataset.productId);
    if (!product) return;
    if (orderCompleted) setOrderCompleted(false);
    showCartStatus("");

    const item = cart.get(product.id);
    if (item) {
      item.quantity += 1;
    } else {
      cart.set(product.id, {
        id: product.id,
        title: product.name,
        price: Number(product.price),
        image: product.image || "",
        quantity: 1
      });
    }
    renderCart();
  }

  function renderCart() {
    cartItemsElement.replaceChildren();
    let totalQuantity = 0;
    let totalPrice = 0;

    if (cart.size === 0) {
      const empty = document.createElement("p");
      empty.className = "cart-empty";
      empty.textContent = "Savatingiz hozircha bo‘sh";
      cartItemsElement.appendChild(empty);
    }

    cart.forEach((item) => {
      totalQuantity += item.quantity;
      totalPrice += item.price * item.quantity;
      const row = document.createElement("article");
      row.className = "cart-item";
      const image = document.createElement("img");
      image.src = item.image;
      image.alt = item.title;
      const info = document.createElement("div");
      info.className = "cart-item-info";
      const title = document.createElement("h3");
      title.className = "cart-item-title";
      title.textContent = item.title;
      const unitPrice = document.createElement("p");
      unitPrice.className = "cart-item-unit-price";
      unitPrice.textContent = formatPrice(item.price);
      const subtotal = document.createElement("p");
      subtotal.className = "cart-item-subtotal";
      subtotal.textContent = `Jami: ${formatPrice(item.price * item.quantity)}`;
      info.append(title, unitPrice, subtotal);

      const quantity = document.createElement("div");
      quantity.className = "cart-quantity";
      const decrease = document.createElement("button");
      decrease.type = "button";
      decrease.dataset.action = "decrease";
      decrease.dataset.itemId = item.id;
      decrease.setAttribute("aria-label", `${item.title} sonini kamaytirish`);
      decrease.textContent = "−";
      const amount = document.createElement("span");
      amount.textContent = item.quantity;
      const increase = document.createElement("button");
      increase.type = "button";
      increase.dataset.action = "increase";
      increase.dataset.itemId = item.id;
      increase.setAttribute("aria-label", `${item.title} sonini oshirish`);
      increase.textContent = "+";
      quantity.append(decrease, amount, increase);
      row.append(image, info, quantity);
      cartItemsElement.appendChild(row);
    });

    cartCount.textContent = totalQuantity;
    cartCount.hidden = totalQuantity === 0;
    cartTotal.textContent = formatPrice(totalPrice);
    checkoutButton.disabled = cart.size === 0;
  }

  function getLocalOrderHistory() {
    try {
      return JSON.parse(localStorage.getItem(recentOrdersKey)) || [];
    } catch (error) {
      console.error("Buyurtmalar tarixini o‘qib bo‘lmadi:", error);
      return [];
    }
  }

  function saveLocalOrder(order) {
    try {
      const history = getLocalOrderHistory();
      history.unshift(order);
      localStorage.setItem(recentOrdersKey, JSON.stringify(history.slice(0, 30)));
    } catch (error) {
      console.error("Buyurtmalar tarixini brauzerda saqlab bo‘lmadi:", error);
      showCartStatus("Buyurtma bazaga saqlandi, ammo ushbu qurilmadagi tarixni saqlab bo‘lmadi.");
    }
  }

  function formatOrderDate(dateValue) {
    const date = new Date(dateValue);
    return {
      date: new Intl.DateTimeFormat("uz-UZ", { day: "2-digit", month: "2-digit", year: "numeric" }).format(date),
      time: new Intl.DateTimeFormat("uz-UZ", { hour: "2-digit", minute: "2-digit" }).format(date)
    };
  }

  function renderOrderHistory() {
    orderHistoryElement.replaceChildren();
    const history = getLocalOrderHistory();
    if (!history.length) {
      const empty = document.createElement("p");
      empty.className = "history-empty";
      empty.textContent = "Ushbu qurilmada buyurtma tarixi topilmadi.";
      orderHistoryElement.appendChild(empty);
      return;
    }

    history.forEach((order) => {
      const { date, time } = formatOrderDate(order.date);
      const card = document.createElement("article");
      card.className = "order-history-card";
      const header = document.createElement("div");
      header.className = "order-history-header";
      const details = document.createElement("div");
      const number = document.createElement("strong");
      number.textContent = order.number;
      const dateText = document.createElement("span");
      dateText.textContent = `${date} • ${time}`;
      details.append(number, dateText);
      const total = document.createElement("strong");
      total.className = "order-history-total";
      total.textContent = formatPrice(order.total);
      header.append(details, total);

      const itemList = document.createElement("div");
      itemList.className = "order-history-products";
      order.items.forEach((item) => {
        const row = document.createElement("div");
        row.className = "order-history-item";
        const image = document.createElement("img");
        image.src = item.image;
        image.alt = item.title;
        const info = document.createElement("div");
        info.className = "order-history-info";
        const title = document.createElement("strong");
        title.textContent = item.title;
        const quantity = document.createElement("span");
        quantity.textContent = `${item.quantity} dona • ${formatPrice(item.price)}`;
        info.append(title, quantity);
        const subtotal = document.createElement("b");
        subtotal.textContent = formatPrice(item.price * item.quantity);
        row.append(image, info, subtotal);
        itemList.appendChild(row);
      });
      card.append(header, itemList);
      orderHistoryElement.appendChild(card);
    });
  }

  function setOrderCompleted(completed) {
    orderCompleted = completed;
    cartView.hidden = false;
    historyView.hidden = true;
    cartItemsElement.hidden = completed;
    document.querySelector(".cart-summary").hidden = completed;
    checkoutForm.hidden = completed;
    checkoutButton.hidden = completed;
    cartSuccess.hidden = !completed;
    cartTabs.forEach((tab) => {
      const active = tab.dataset.cartView === "cart";
      tab.classList.toggle("active", active);
      tab.setAttribute("aria-selected", String(active));
    });
  }

  function openCart() {
    cartModal.classList.add("active");
    cartModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
  }

  function closeCart() {
    cartModal.classList.remove("active");
    cartModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "auto";
  }

  function renderCategoryOptions() {
    productCategoryInput.replaceChildren();
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "Kategoriya tanlang";
    productCategoryInput.appendChild(placeholder);
    categories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category.id;
      option.textContent = category.name;
      productCategoryInput.appendChild(option);
    });
  }

  async function loadAdminProducts() {
    const { data, error } = await supabase
      .from("products")
      .select("id,name,description,price,image,category_id,badge,is_active,created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Mahsulotlarni o‘qib bo‘lmadi: ${error.message}`);
    adminProducts = data || [];
    renderAdminProductList();
  }

  function renderAdminProductList() {
    const container = document.getElementById("adminProductList");
    container.replaceChildren();
    const visibleProducts = adminProducts;
    if (!visibleProducts.length) {
      const empty = document.createElement("p");
      empty.className = "admin-empty";
      empty.textContent = "Hali mahsulot qo‘shilmagan";
      container.appendChild(empty);
      return;
    }

    const table = document.createElement("table");
    table.className = "admin-table";
    table.innerHTML = "<thead><tr><th>Rasm</th><th>Mahsulot</th><th>Narx</th><th>Kategoriya</th><th>Holat</th><th></th></tr></thead><tbody></tbody>";
    const tbody = table.querySelector("tbody");
    visibleProducts.forEach((product) => {
      const row = document.createElement("tr");
      const imageCell = document.createElement("td");
      const image = document.createElement("img");
      image.className = "admin-product-thumb";
      image.src = product.image || "";
      image.alt = product.name;
      imageCell.appendChild(image);
      const nameCell = document.createElement("td");
      nameCell.textContent = product.name;
      const priceCell = document.createElement("td");
      priceCell.textContent = formatPrice(product.price);
      const categoryCell = document.createElement("td");
      categoryCell.textContent = categories.find((category) => category.id === product.category_id)?.name || "Kategoriya topilmadi";
      const statusCell = document.createElement("td");
      statusCell.textContent = product.is_active ? "Faol" : "Faol emas";
      const actions = document.createElement("td");
      actions.className = "admin-product-actions";
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "admin-product-edit";
      edit.textContent = "Tahrirlash";
      edit.addEventListener("click", () => startEditingProduct(product));
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "admin-product-delete";
      toggle.textContent = product.is_active ? "Faolsizlantirish" : "Faollashtirish";
      toggle.addEventListener("click", () => updateProductStatus(product));
      actions.append(edit, toggle);
      row.append(imageCell, nameCell, priceCell, categoryCell, statusCell, actions);
      tbody.appendChild(row);
    });
    container.appendChild(table);
  }

  async function updateProductStatus(product) {
    const { error } = await supabase.from("products").update({ is_active: !product.is_active }).eq("id", product.id);
    if (error) {
      showProductError(`Mahsulot holatini o‘zgartirib bo‘lmadi: ${error.message}`);
      return;
    }
    try {
      await loadMenu();
      await loadAdminProducts();
    } catch (error) {
      showProductError(error.message);
    }
  }

  function resetProductForm() {
    editingProductId = null;
    productForm.reset();
    productImagePreview.hidden = true;
    productImagePreview.removeAttribute("src");
    productImageInput.required = true;
    productFormTitle.textContent = "Yangi mahsulot qo‘shish";
    productSubmitButton.textContent = "Mahsulotni qo‘shish";
    cancelProductEditButton.hidden = true;
    showProductError("");
  }

  function startEditingProduct(product) {
    editingProductId = product.id;
    productNameInput.value = product.name;
    productPriceInput.value = product.price;
    productCategoryInput.value = product.category_id || "";
    productImageInput.value = "";
    productImageInput.required = false;
    productImagePreview.src = product.image || "";
    productImagePreview.hidden = !product.image;
    productFormTitle.textContent = "Mahsulotni tahrirlash";
    productSubmitButton.textContent = "O‘zgarishlarni saqlash";
    cancelProductEditButton.hidden = false;
    showProductError("");
    productForm.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function readImageFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        resolve(null);
        return;
      }
      if (!file.type.startsWith("image/")) {
        reject(new Error("Faqat rasm faylini tanlang."));
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        reject(new Error("Rasm hajmi 2 MB dan oshmasligi kerak."));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("Rasmni o‘qib bo‘lmadi."));
      reader.readAsDataURL(file);
    });
  }

  function fillTable(container, rows, emptyMessage) {
    container.replaceChildren();
    if (!rows.length) {
      const empty = document.createElement("p");
      empty.className = "admin-empty";
      empty.textContent = emptyMessage;
      container.appendChild(empty);
      return;
    }
    const table = document.createElement("table");
    table.className = "admin-table";
    table.innerHTML = "<thead><tr><th>Buyurtma</th><th>Mijoz</th><th>Telefon</th><th>Sana / soat</th><th>Summa</th></tr></thead><tbody></tbody>";
    const tbody = table.querySelector("tbody");
    rows.forEach((order) => {
      const row = document.createElement("tr");
      const date = new Intl.DateTimeFormat("uz-UZ", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(order.created_at));
      [order.order_number, order.customer_name, order.customer_phone, date, formatPrice(order.total)].forEach((value) => {
        const cell = document.createElement("td");
        cell.textContent = value ?? "";
        row.appendChild(cell);
      });
      tbody.appendChild(row);
    });
    container.appendChild(table);
  }

  async function loadAdmin() {
    const { data: orders, error } = await supabase
      .from("orders")
      .select("id,order_number,customer_name,customer_phone,total,status,created_at")
      .order("created_at", { ascending: false });
    if (error) throw new Error(`Buyurtmalarni o‘qib bo‘lmadi: ${error.message}`);
    const allOrders = orders || [];
    const today = new Date();
    const todayOrders = allOrders.filter((order) => {
      const date = new Date(order.created_at);
      return date.toDateString() === today.toDateString();
    });
    document.getElementById("todayOrderCount").textContent = todayOrders.length;
    document.getElementById("todayRevenue").textContent = formatPrice(todayOrders.reduce((sum, order) => sum + Number(order.total || 0), 0));
    document.getElementById("adminToday").textContent = new Intl.DateTimeFormat("uz-UZ", {
      weekday: "long", day: "2-digit", month: "long", year: "numeric"
    }).format(today);

    const customers = new Map();
    allOrders.forEach((order) => {
      const customer = customers.get(order.customer_phone) || {
        name: order.customer_name, phone: order.customer_phone, orders: 0, spent: 0
      };
      customer.orders += 1;
      customer.spent += Number(order.total || 0);
      customers.set(order.customer_phone, customer);
    });
    document.getElementById("totalCustomerCount").textContent = customers.size;
    fillTable(document.getElementById("latestOrders"), allOrders.slice(0, 5), "Buyurtmalar topilmadi");
    fillTable(document.getElementById("allOrders"), allOrders, "Buyurtmalar topilmadi");

    const customerContainer = document.getElementById("customerList");
    customerContainer.replaceChildren();
    if (!customers.size) {
      const empty = document.createElement("p");
      empty.className = "admin-empty";
      empty.textContent = "Mijozlar topilmadi";
      customerContainer.appendChild(empty);
    } else {
      const table = document.createElement("table");
      table.className = "admin-table";
      table.innerHTML = "<thead><tr><th>Mijoz</th><th>Telefon</th><th>Buyurtmalar</th><th>Jami xarid</th></tr></thead><tbody></tbody>";
      const tbody = table.querySelector("tbody");
      customers.forEach((customer) => {
        const row = document.createElement("tr");
        [customer.name, customer.phone, `${customer.orders} ta`, formatPrice(customer.spent)].forEach((value) => {
          const cell = document.createElement("td");
          cell.textContent = value;
          row.appendChild(cell);
        });
        tbody.appendChild(row);
      });
      customerContainer.appendChild(table);
    }
  }

  async function getAdminProfile(userId) {
    const { data, error } = await supabase.from("profiles").select("id,full_name,role").eq("id", userId).single();
    if (error) throw new Error(`Admin profili tekshirilmagan: ${error.message}`);
    if (data.role !== "admin") throw new Error("Bu hisobda admin huquqi yo‘q.");
    return data;
  }

  async function openAdmin(userId) {
    try {
      await getAdminProfile(userId);
      if (categories.length === 0) await loadMenu();
      await Promise.all([loadAdmin(), loadAdminProducts()]);
      loginModal.classList.remove("active");
      loginModal.setAttribute("aria-hidden", "true");
      adminPanel.classList.add("active");
      adminPanel.setAttribute("aria-hidden", "false");
      document.body.style.overflow = "hidden";
      showAppStatus("");
    } catch (error) {
      showAppStatus(error.message, true);
      throw error;
    }
  }

  async function closeAdmin() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      showAppStatus(`Tizimdan chiqib bo‘lmadi: ${error.message}`, true);
      return;
    }
    adminPanel.classList.remove("active");
    adminPanel.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "auto";
  }

  async function submitOrder() {
    if (cart.size === 0) return;
    const customerName = customerNameInput.value.trim();
    const customerPhone = customerPhoneInput.value.trim();
    if (!customerName || !customerPhone) {
      checkoutForm.classList.remove("shake");
      void checkoutForm.offsetWidth;
      checkoutForm.classList.add("shake");
      (customerName ? customerPhoneInput : customerNameInput).focus();
      return;
    }

    checkoutButton.disabled = true;
    showCartStatus("");
    const items = [...cart.values()];
    let total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    let confirmedItems = items;
    const orderNumber = `EVOS-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const orderId = createUuid();

    try {
      const { data, error } = await supabase.rpc("create_evos_order", {
        p_order_id: orderId,
        p_order_number: orderNumber,
        p_customer_name: customerName,
        p_customer_phone: customerPhone,
        p_items: items.map((item) => ({ id: item.id, quantity: item.quantity }))
      });
      if (error) throw new Error(`Buyurtmani saqlab bo‘lmadi: ${error.message}`);
      const confirmedOrder = Array.isArray(data) ? data[0] : null;
      if (!confirmedOrder || !Number.isFinite(Number(confirmedOrder.total)) || !Array.isArray(confirmedOrder.items)) {
        throw new Error("Buyurtma bazaga yozildi, lekin tasdiq ma'lumotini o‘qib bo‘lmadi. Admin bilan bog‘laning.");
      }
      total = Number(confirmedOrder.total);
      confirmedItems = confirmedOrder.items;
    } catch (error) {
      console.error("Supabase buyurtma xatosi:", error);
      showCartStatus(error.message);
      checkoutButton.disabled = false;
      return;
    }

    const localOrder = {
      number: orderNumber,
      total,
      date: new Date().toISOString(),
      customer: { name: customerName, phone: customerPhone },
      items: confirmedItems
    };
    saveLocalOrder(localOrder);
    const receipt = `EVOS buyurtma: ${orderNumber}; Jami: ${formatPrice(total)}`;
    orderQr.src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=8&data=${encodeURIComponent(receipt)}`;
    cart.clear();
    renderCart();
    setOrderCompleted(true);
  }

  document.getElementById("closeModal").addEventListener("click", () => {
    productModal.classList.remove("active");
    document.body.style.overflow = "auto";
  });
  productModal.addEventListener("click", (event) => {
    if (event.target === productModal) {
      productModal.classList.remove("active");
      document.body.style.overflow = "auto";
    }
  });
  document.getElementById("modalBtn").addEventListener("click", () => {
    const card = document.querySelector(`.product-card[data-product-id="${CSS.escape(document.getElementById("modalBtn").dataset.productId)}"]`);
    if (card) addProduct(card);
    productModal.classList.remove("active");
    document.body.style.overflow = "auto";
  });

  const searchInput = document.getElementById("searchInput");
  const searchResultsList = document.getElementById("searchResultsList");
  const searchStatus = document.getElementById("searchStatus");
  function renderSearchResults(matchingProducts) {
    searchResultsList.replaceChildren();
    if (!matchingProducts.length) {
      const empty = document.createElement("div");
      empty.className = "no-results";
      empty.textContent = "Afsuski, bunday taom topilmadi 😔";
      searchResultsList.appendChild(empty);
      return;
    }
    matchingProducts.forEach((product) => {
      const result = document.createElement("button");
      result.type = "button";
      result.className = "search-result-item";
      const left = document.createElement("span");
      left.className = "search-item-left";
      const image = document.createElement("img");
      image.src = product.image || "";
      image.alt = "";
      const title = document.createElement("span");
      title.className = "search-item-title";
      title.textContent = product.name;
      left.append(image, title);
      const price = document.createElement("span");
      price.className = "search-item-price";
      price.textContent = formatPrice(product.price);
      result.append(left, price);
      result.addEventListener("click", () => {
        searchModal.classList.remove("active");
        document.body.style.overflow = "auto";
        const card = document.querySelector(`.product-card[data-product-id="${CSS.escape(product.id)}"]`);
        if (card) openProductModal(card);
      });
      searchResultsList.appendChild(result);
    });
  }

  function openSearch() {
    searchModal.classList.add("active");
    document.body.style.overflow = "hidden";
    searchInput.value = "";
    searchStatus.textContent = `Barcha taomlar (${products.length} ta)`;
    renderSearchResults(products);
    setTimeout(() => searchInput.focus(), 150);
  }
  function closeSearch() {
    searchModal.classList.remove("active");
    document.body.style.overflow = "auto";
  }
  document.querySelector(".search-btn").addEventListener("click", openSearch);
  document.getElementById("closeSearch").addEventListener("click", closeSearch);
  searchModal.addEventListener("click", (event) => {
    if (event.target === searchModal) closeSearch();
  });
  searchInput.addEventListener("input", () => {
    const query = searchInput.value.toLocaleLowerCase().trim();
    const matches = products.filter((product) => product.name.toLocaleLowerCase().includes(query));
    searchStatus.textContent = query ? `Topilgan natijalar: ${matches.length} ta` : `Barcha taomlar (${products.length} ta)`;
    renderSearchResults(matches);
  });

  document.querySelector(".cart-btn").addEventListener("click", (event) => {
    event.preventDefault();
    openCart();
  });
  document.getElementById("closeCart").addEventListener("click", closeCart);
  cartModal.addEventListener("click", (event) => {
    if (event.target === cartModal) closeCart();
  });
  cartItemsElement.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const item = cart.get(button.dataset.itemId);
    if (!item) return;
    item.quantity += button.dataset.action === "increase" ? 1 : -1;
    if (item.quantity <= 0) cart.delete(item.id);
    renderCart();
  });
  checkoutButton.addEventListener("click", submitOrder);
  cartTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const showHistory = tab.dataset.cartView === "history";
      cartView.hidden = showHistory;
      historyView.hidden = !showHistory;
      cartTabs.forEach((item) => {
        const active = item === tab;
        item.classList.toggle("active", active);
        item.setAttribute("aria-selected", String(active));
      });
      if (showHistory) renderOrderHistory();
    });
  });
  document.getElementById("newOrder").addEventListener("click", () => {
    customerNameInput.value = "";
    customerPhoneInput.value = "";
    showCartStatus("");
    setOrderCompleted(false);
  });

  document.getElementById("loginButton").addEventListener("click", (event) => {
    event.preventDefault();
    loginModal.classList.add("active");
    loginModal.setAttribute("aria-hidden", "false");
    loginError.hidden = true;
    setTimeout(() => usernameInput.focus(), 100);
  });
  document.getElementById("closeAdminLogin").addEventListener("click", () => {
    loginModal.classList.remove("active");
    loginModal.setAttribute("aria-hidden", "true");
  });
  loginModal.addEventListener("click", (event) => {
    if (event.target === loginModal) {
      loginModal.classList.remove("active");
      loginModal.setAttribute("aria-hidden", "true");
    }
  });
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    loginError.hidden = true;
    const { data, error } = await supabase.auth.signInWithPassword({
      email: usernameInput.value.trim(),
      password: passwordInput.value
    });
    if (error) {
      loginError.textContent = `Kirish muvaffaqiyatsiz: ${error.message}`;
      loginError.hidden = false;
      return;
    }
    loginForm.reset();
    try {
      await openAdmin(data.user.id);
    } catch (profileError) {
      await supabase.auth.signOut();
      loginError.textContent = profileError.message;
      loginError.hidden = false;
    }
  });
  document.getElementById("adminLogout").addEventListener("click", closeAdmin);
  document.querySelectorAll(".admin-nav-item").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".admin-nav-item").forEach((item) => item.classList.toggle("active", item === button));
      const sectionIds = { dashboard: "adminDashboard", orders: "adminOrders", customers: "adminCustomers", products: "adminProducts" };
      document.querySelectorAll(".admin-section").forEach((section) => section.classList.toggle("active", section.id === sectionIds[button.dataset.adminSection]));
      document.getElementById("adminPageTitle").textContent = button.textContent;
    });
  });

  cancelProductEditButton.addEventListener("click", resetProductForm);
  productImageInput.addEventListener("change", async () => {
    showProductError("");
    const file = productImageInput.files[0];
    if (!file) {
      productImagePreview.hidden = true;
      return;
    }
    try {
      productImagePreview.src = await readImageFile(file);
      productImagePreview.hidden = false;
    } catch (error) {
      productImageInput.value = "";
      productImagePreview.hidden = true;
      showProductError(error.message);
    }
  });
  productForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showProductError("");
    const name = productNameInput.value.trim();
    const price = Number(productPriceInput.value);
    const categoryId = productCategoryInput.value;
    const file = productImageInput.files[0];
    if (!name || !Number.isFinite(price) || price < 0 || !categoryId || (!editingProductId && !file)) {
      showProductError("Barcha maydonlarni to‘g‘ri to‘ldiring.");
      return;
    }
    productSubmitButton.disabled = true;
    try {
      const current = adminProducts.find((product) => product.id === editingProductId);
      const image = await readImageFile(file);
      const values = {
        name,
        description: current?.description || null,
        price,
        image: image || current?.image,
        category_id: categoryId,
        badge: current?.badge || null,
        is_active: current?.is_active ?? true
      };
      const query = editingProductId
        ? supabase.from("products").update(values).eq("id", editingProductId)
        : supabase.from("products").insert(values);
      const { error } = await query;
      if (error) throw new Error(error.message);
      resetProductForm();
      await Promise.all([loadMenu(), loadAdminProducts()]);
    } catch (error) {
      showProductError(`Mahsulotni saqlab bo‘lmadi: ${error.message}`);
    } finally {
      productSubmitButton.disabled = false;
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (productModal.classList.contains("active")) {
      productModal.classList.remove("active");
      document.body.style.overflow = "auto";
    }
    if (searchModal.classList.contains("active")) closeSearch();
    if (cartModal.classList.contains("active")) closeCart();
    if (loginModal.classList.contains("active")) {
      loginModal.classList.remove("active");
      loginModal.setAttribute("aria-hidden", "true");
    }
    if (adminPanel.classList.contains("active")) closeAdmin();
  });

  renderCart();
  loadMenu().catch((error) => {
    console.error("Supabase menyu yuklash xatosi:", error);
    bindStaticMenuFallback();
    showAppStatus("");
  });
  supabase.auth.getSession().then(({ data, error }) => {
    if (error) {
      showAppStatus(`Supabase sessiyasini tekshirib bo‘lmadi: ${error.message}`, true);
      return;
    }
    if (data.session) {
      openAdmin(data.session.user.id).catch((profileError) => {
        console.error("Admin sessiyasini tekshirish xatosi:", profileError);
        supabase.auth.signOut();
      });
    }
  });
});
