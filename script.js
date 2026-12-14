
// ==========================================
// SANDRA VARIEDADES
// SISTEMA DE INVENTARIO Y VENTAS
// ==========================================

const STORAGE_KEY = "sandra_variedades_v1";

const initialData = {
    products: [],
    sales: [],
    clients: [],
    payments: [],
    movements: [],
    settings: {
        name: "Sandra Variedades",
        phone: "",
        address: "",
        minimumStock: 2
    }
};

let db = loadData();
let currentPage = "inicio";
let cart = [];
let productPhoto = "";
let toastTimer;
let reportType = "todos";

const $ = id => document.getElementById(id);

const pageTitles = {
    inicio: "Panel principal",
    catalogo: "Catálogo de productos",
    productos: "Gestión de productos",
    entradas: "Entradas de mercancía",
    ventas: "Registro de ventas",
    clientes: "Gestión de clientes",
    cobros: "Cuentas por cobrar",
    ajustes: "Ajustes de inventario",
    alertas: "Centro de alertas",
    reportes: "Reportes del negocio",
    respaldo: "Copias de seguridad",
    configuracion: "Configuración"
};

// ==========================================
// FUNCIONES GENERALES
// ==========================================

function loadData() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);

        return saved
            ? JSON.parse(saved)
            : JSON.parse(JSON.stringify(initialData));
    } catch (error) {
        console.error(error);
        return JSON.parse(JSON.stringify(initialData));
    }
}

function saveData() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
        updateCounters();
        return true;
    } catch (error) {
        notify("No se pudo guardar. Exporta una copia de seguridad.", "error");
        return false;
    }
}

function generateId() {
    return Date.now().toString(36) +
        Math.random().toString(36).slice(2, 9);
}

function money(value) {
    return "RD$" + Number(value || 0).toLocaleString("en-US", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}

function round(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
}

function today() {
    const date = new Date();

    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("-");
}

function dateText(date) {
    if (!date) return "—";

    return new Date(date + "T12:00:00").toLocaleDateString("es-DO");
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));
}

function totalOf(items, field) {
    return round(items.reduce((total, item) =>
        total + Number(item[field] || 0), 0));
}

function getProduct(id) {
    return db.products.find(product => product.id === id);
}

function getClient(id) {
    return db.clients.find(client => client.id === id);
}

function getStock(product) {
    return product.lots.reduce((total, lot) =>
        total + lot.quantity, 0);
}

function getBalance(sale) {
    const payments = db.payments.filter(payment =>
        payment.saleId === sale.id);

    return Math.max(0, round(
        sale.total - sale.initial - totalOf(payments, "amount")
    ));
}

function inventoryValue() {
    return round(db.products.reduce((total, product) =>
        total + product.lots.reduce((subtotal, lot) =>
            subtotal + lot.quantity * lot.cost, 0), 0));
}

function notify(message, type = "success") {
    const toast = $("toast");

    toast.textContent = message;
    toast.className = `toast show ${type}`;

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3500);
}

function emptyState(message) {
    return `
        <div class="empty-state">
            <i class="fa-solid fa-folder-open"></i>
            ${escapeHTML(message)}
        </div>
    `;
}

function table(headers, rows) {
    return `
        <div class="table-container">
            <table>
                <thead>
                    <tr>
                        ${headers.map(header =>
                            `<th>${header}</th>`).join("")}
                    </tr>
                </thead>

                <tbody>
                    ${rows.length
                        ? rows.map(row => `
                            <tr>
                                ${row.map(cell =>
                                    `<td>${cell}</td>`).join("")}
                            </tr>
                        `).join("")
                        : `<tr>
                            <td colspan="${headers.length}">
                                ${emptyState("No hay registros disponibles")}
                            </td>
                           </tr>`
                    }
                </tbody>
            </table>
        </div>
    `;
}

function statCard(title, value, icon, color) {
    return `
        <div class="stat-card">
            <div class="stat-icon ${color}">
                <i class="fa-solid ${icon}"></i>
            </div>
            <p>${title}</p>
            <h3>${value}</h3>
        </div>
    `;
}

function showModal(title, content) {
    $("modalTitle").textContent = title;
    $("modalContent").innerHTML = content;
    $("modal").classList.add("show");
}

function closeModal() {
    $("modal").classList.remove("show");
}

function updateCounters() {
    $("cartCount").textContent = cart.reduce(
        (total, item) => total + item.quantity, 0
    );

    $("alertCount").textContent = db.products.filter(product =>
        getStock(product) <= product.minimumStock
    ).length;
}

// ==========================================
// NAVEGACIÓN
// ==========================================

function navigate(page) {
    currentPage = page;

    $("pageTitle").textContent = pageTitles[page];

    document.querySelectorAll(".nav-item").forEach(button => {
        button.classList.toggle(
            "active",
            button.dataset.page === page
        );
    });

    document.body.classList.remove("sidebar-open");

    closeModal();
    renderPage();
    updateCounters();
}

function renderPage() {
    const pages = {
        inicio: renderDashboard,
        catalogo: renderCatalog,
        productos: renderProducts,
        entradas: renderEntries,
        ventas: renderSales,
        clientes: renderClients,
        cobros: renderCollections,
        ajustes: renderAdjustments,
        alertas: renderAlerts,
        reportes: renderReports,
        respaldo: renderBackup,
        configuracion: renderSettings
    };

    pages[currentPage]();
}

// ==========================================
// PANEL PRINCIPAL
// ==========================================

function renderDashboard() {
    const month = today().slice(0, 7);

    const monthlySales = db.sales.filter(sale =>
        sale.date.startsWith(month)
    );

    const monthlyPayments = db.payments.filter(payment =>
        payment.date.startsWith(month)
    );

    const pending = db.sales.reduce((total, sale) =>
        total + getBalance(sale), 0);

    const units = db.products.reduce((total, product) =>
        total + getStock(product), 0);

    $("content").innerHTML = `
        <div class="welcome">
            <h2>¡Bienvenida a ${escapeHTML(db.settings.name)}!</h2>
            <p>Administra tus productos, ventas, clientes e inventario
               desde un solo lugar.</p>
        </div>

        <div class="stats-grid">
            ${statCard("Ventas del mes",
                money(totalOf(monthlySales, "total")),
                "fa-cart-shopping", "red")}

            ${statCard("Ganancia bruta del mes",
                money(totalOf(monthlySales, "profit")),
                "fa-chart-line", "green")}

            ${statCard("Dinero pendiente de cobro",
                money(pending), "fa-wallet", "orange")}

            ${statCard("Unidades disponibles",
                units, "fa-boxes-stacked", "blue")}

            ${statCard("Dinero recibido este mes",
                money(totalOf(monthlySales, "initial") +
                      totalOf(monthlyPayments, "amount")),
                "fa-money-bill-wave", "green")}

            ${statCard("Valor del inventario al costo",
                money(inventoryValue()), "fa-box", "blue")}

            ${statCard("Productos registrados",
                db.products.length, "fa-tags", "red")}

            ${statCard("Clientes registrados",
                db.clients.length, "fa-users", "orange")}
        </div>

        <div class="panel">
            <h2>Acciones rápidas</h2>

            <div class="quick-actions">
                <button class="btn btn-primary"
                        onclick="navigate('catalogo')">
                    <i class="fa-solid fa-cart-shopping"></i>
                    Nueva venta
                </button>

                <button class="btn btn-secondary"
                        onclick="openProductForm()">
                    <i class="fa-solid fa-plus"></i>
                    Nuevo producto
                </button>

                <button class="btn btn-secondary"
                        onclick="navigate('entradas')">
                    <i class="fa-solid fa-truck"></i>
                    Recibir mercancía
                </button>

                <button class="btn btn-success"
                        onclick="navigate('cobros')">
                    <i class="fa-solid fa-wallet"></i>
                    Registrar abono
                </button>
            </div>
        </div>

        <div class="panel">
            <h2>Últimas ventas</h2>
            ${salesTable(db.sales.slice(-5).reverse())}
        </div>
    `;
}

// ==========================================
// CATÁLOGO
// ==========================================

function renderCatalog() {
    const categories = [...new Set(
        db.products.map(product => product.category)
    )].sort();

    $("content").innerHTML = `
        <div class="toolbar">
            <div class="search-box">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input id="catalogSearch"
                       placeholder="Buscar producto..."
                       oninput="filterCatalog()">
            </div>

            <select id="catalogCategory" onchange="filterCatalog()">
                <option value="">Todas las categorías</option>
                ${categories.map(category => `
                    <option value="${escapeHTML(category)}">
                        ${escapeHTML(category)}
                    </option>
                `).join("")}
            </select>

            <select id="catalogStock" onchange="filterCatalog()">
                <option value="">Todas las existencias</option>
                <option value="available">Disponibles</option>
                <option value="empty">Agotados</option>
            </select>

            <button class="btn btn-primary"
                    onclick="openProductForm()">
                <i class="fa-solid fa-plus"></i>
                Agregar producto
            </button>
        </div>

        <div class="catalog-grid" id="catalogGrid"></div>
    `;

    filterCatalog();
}

function filterCatalog() {
    const search = $("catalogSearch").value.toLowerCase();
    const category = $("catalogCategory").value;
    const stockFilter = $("catalogStock").value;

    const products = db.products.filter(product => {
        const matchesSearch =
            product.name.toLowerCase().includes(search) ||
            product.code.toLowerCase().includes(search);

        const matchesCategory =
            !category || product.category === category;

        const stock = getStock(product);

        const matchesStock =
            !stockFilter ||
            (stockFilter === "available" && stock > 0) ||
            (stockFilter === "empty" && stock === 0);

        return matchesSearch && matchesCategory && matchesStock;
    });

    $("catalogGrid").innerHTML = products.length
        ? products.map(product => `
            <article class="product-card">

                <div class="product-image"
                     onclick="addToCart('${product.id}')">

                    ${product.photo
                        ? `<img src="${escapeHTML(product.photo)}"
                                alt="${escapeHTML(product.name)}">`
                        : `<i class="fa-solid fa-box product-placeholder"></i>`
                    }

                </div>

                <div class="product-info">

                    <div class="product-category">
                        ${escapeHTML(product.category)}
                    </div>

                    <div class="product-name">
                        ${escapeHTML(product.name)}
                    </div>

                    <div class="product-price">
                        ${money(product.price)}
                    </div>

                    <div class="product-stock
                        ${getStock(product) === 0 ? "out-of-stock" : ""}">

                        ${getStock(product) > 0
                            ? `${getStock(product)} unidades disponibles`
                            : "Producto agotado"}
                    </div>

                    <button class="btn btn-primary btn-block"
                            onclick="addToCart('${product.id}')"
                            ${getStock(product) === 0 ? "disabled" : ""}>

                        <i class="fa-solid fa-cart-shopping"></i>
                        Vender producto

                    </button>

                </div>

            </article>
        `).join("")
        : emptyState("No se encontraron productos");
}

// ==========================================
// GESTIÓN DE PRODUCTOS
// ==========================================

function renderProducts() {
    $("content").innerHTML = `
        <div class="toolbar">

            <div class="search-box">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input id="productSearch"
                       placeholder="Buscar por nombre o código..."
                       oninput="filterProducts()">
            </div>

            <button class="btn btn-primary"
                    onclick="openProductForm()">
                <i class="fa-solid fa-plus"></i>
                Nuevo producto
            </button>

        </div>

        <div class="panel" id="productsTable"></div>
    `;

    filterProducts();
}

function filterProducts() {
    const search = $("productSearch").value.toLowerCase();

    const products = db.products.filter(product =>
        product.name.toLowerCase().includes(search) ||
        product.code.toLowerCase().includes(search)
    );

    $("productsTable").innerHTML = table(
        ["Foto", "Código", "Producto", "Categoría",
         "Precio", "Stock", "Acciones"],

        products.map(product => [
            product.photo
                ? `<img class="table-image"
                        src="${escapeHTML(product.photo)}">`
                : `<i class="fa-solid fa-box"></i>`,

            escapeHTML(product.code),
            escapeHTML(product.name),
            escapeHTML(product.category),
            money(product.price),

            `<span class="badge ${
                getStock(product) <= product.minimumStock
                    ? "badge-red" : "badge-green"
            }">${getStock(product)}</span>`,

            `<button class="btn btn-secondary btn-small"
                     onclick="openProductForm('${product.id}')">
                <i class="fa-solid fa-pen"></i> Editar
             </button>

             <button class="btn btn-secondary btn-small"
                     onclick="showLots('${product.id}')">
                <i class="fa-solid fa-layer-group"></i> Lotes
             </button>`
        ])
    );
}

function openProductForm(id = "") {
    const product = id ? getProduct(id) : null;

    productPhoto = product?.photo || "";

    showModal(product ? "Editar producto" : "Nuevo producto", `
        <form onsubmit="saveProduct(event, '${id}')">

            <div class="form-grid">

                <div class="form-group">
                    <label>Código</label>
                    <input id="productCode" required
                           value="${escapeHTML(product?.code ||
                               "PROD-" + Date.now().toString().slice(-7))}">
                </div>

                <div class="form-group">
                    <label>Nombre del producto</label>
                    <input id="productName" required
                           value="${escapeHTML(product?.name)}">
                </div>

                <div class="form-group">
                    <label>Categoría</label>
                    <input id="productCategory" required
                           list="categories"
                           value="${escapeHTML(product?.category)}">

                    <datalist id="categories">
                        ${[...new Set(db.products.map(p => p.category))]
                            .map(category =>
                                `<option value="${escapeHTML(category)}">`
                            ).join("")}
                    </datalist>
                </div>

                <div class="form-group">
                    <label>Precio de venta (RD$)</label>
                    <input id="productPrice" type="number"
                           min="0.01" step="0.01" required
                           value="${product?.price ?? ""}">
                </div>

                ${!product ? `
                    <div class="form-group">
                        <label>Costo unitario inicial (RD$)</label>
                        <input id="productCost" type="number"
                               min="0" step="0.01">
                    </div>

                    <div class="form-group">
                        <label>Cantidad inicial</label>
                        <input id="productQuantity" type="number"
                               min="0" step="1" value="0" required>
                    </div>
                ` : ""}

                <div class="form-group">
                    <label>Stock mínimo</label>
                    <input id="productMinimum" type="number"
                           min="0" step="1" required
                           value="${product?.minimumStock ??
                               db.settings.minimumStock}">
                </div>

                <div class="form-group full-width">
                    <label>Descripción (opcional)</label>
                    <textarea id="productDescription"
                              rows="2">${escapeHTML(product?.description)}</textarea>
                </div>

                <div class="form-group full-width">
                    <label>Fotografía del producto</label>
                    <input type="file" accept="image/*"
                           onchange="loadProductPhoto(this)">

                    <div id="photoPreview">
                        ${productPhoto
                            ? `<img class="image-preview"
                                    src="${escapeHTML(productPhoto)}">`
                            : ""}
                    </div>

                    <button type="button"
                            class="btn btn-secondary"
                            onclick="removeProductPhoto()">
                        Quitar fotografía
                    </button>
                </div>

            </div>

            <div class="form-actions">
                <button class="btn btn-primary" type="submit">
                    <i class="fa-solid fa-floppy-disk"></i>
                    Guardar producto
                </button>

                <button class="btn btn-secondary" type="button"
                        onclick="closeModal()">
                    Cancelar
                </button>
            </div>

        </form>
    `);
}

function loadProductPhoto(input) {
    const file = input.files[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
        const image = new Image();

        image.onload = () => {
            const canvas = document.createElement("canvas");

            const ratio = Math.min(
                1, 700 / image.width, 700 / image.height
            );

            canvas.width = Math.max(1, Math.round(image.width * ratio));
            canvas.height = Math.max(1, Math.round(image.height * ratio));

            const context = canvas.getContext("2d");

            context.fillStyle = "#ffffff";
            context.fillRect(0, 0, canvas.width, canvas.height);

            context.drawImage(
                image, 0, 0, canvas.width, canvas.height
            );

            productPhoto = canvas.toDataURL("image/jpeg", 0.75);

            if ($("photoPreview")) {
                $("photoPreview").innerHTML = `
                    <img class="image-preview" src="${productPhoto}">
                `;
            }
        };

        image.onerror = () =>
            notify("No se pudo abrir la imagen.", "error");

        image.src = reader.result;
    };

    reader.readAsDataURL(file);
}

function removeProductPhoto() {
    productPhoto = "";
    $("photoPreview").innerHTML = "";
}

function saveProduct(event, id) {
    event.preventDefault();

    const code = $("productCode").value.trim();
    const name = $("productName").value.trim();
    const category = $("productCategory").value.trim();
    const price = round(Number($("productPrice").value));
    const minimumStock = Number($("productMinimum").value);
    const description = $("productDescription").value.trim();

    if (!code || !name || !category || price <= 0 ||
        !Number.isInteger(minimumStock) || minimumStock < 0) {
        return notify("Verifica los datos del producto.", "error");
    }

    if (db.products.some(product =>
        product.code.toLowerCase() === code.toLowerCase() &&
        product.id !== id)) {
        return notify("Este código ya existe.", "error");
    }

    const data = {
        code,
        name,
        category,
        price,
        minimumStock,
        description,
        photo: productPhoto
    };

    if (id) {
        Object.assign(getProduct(id), data);
    } else {
        const quantity = Number($("productQuantity").value);
        const cost = round(Number($("productCost").value));

        if (!Number.isInteger(quantity) || quantity < 0 ||
            cost < 0 || (quantity > 0 && !$("productCost").value)) {
            return notify("Verifica el costo y la cantidad.", "error");
        }

        const product = {
            id: generateId(),
            ...data,
            lots: []
        };

        if (quantity > 0) {
            product.lots.push({
                id: generateId(),
                date: today(),
                quantity,
                cost,
                reference: "Inventario inicial"
            });

            registerMovement(
                product, "Entrada inicial", quantity,
                "Registro del producto"
            );
        }

        db.products.push(product);
    }

    const saved = saveData();

    closeModal();
    renderPage();

    if (saved) notify("Producto guardado correctamente.");
}

function showLots(id) {
    const product = getProduct(id);

    showModal("Lotes de " + product.name, table(
        ["Fecha", "Referencia", "Costo unitario", "Disponible"],
        product.lots.map(lot => [
            dateText(lot.date),
            escapeHTML(lot.reference),
            money(lot.cost),
            lot.quantity
        ])
    ));
}

// ==========================================
// ENTRADAS DE MERCANCÍA
// ==========================================

function productOptions() {
    return db.products.map(product => `
        <option value="${product.id}">
            ${escapeHTML(product.name)}
            (${getStock(product)} disponibles)
        </option>
    `).join("");
}

function registerMovement(product, type, quantity, reason) {
    db.movements.push({
        id: generateId(),
        productId: product.id,
        productName: product.name,
        type,
        quantity,
        reason,
        date: today()
    });
}

function renderEntries() {
    $("content").innerHTML = `
        <div class="panel">
            <h2>Registrar recepción de mercancía</h2>

            <form onsubmit="saveEntry(event)">

                <div class="form-grid">

                    <div class="form-group full-width">
                        <label>Producto</label>
                        <select id="entryProduct" required>
                            <option value="">Seleccionar producto</option>
                            ${productOptions()}
                        </select>
                    </div>

                    <div class="form-group">
                        <label>Cantidad recibida</label>
                        <input id="entryQuantity" type="number"
                               min="1" step="1" required>
                    </div>

                    <div class="form-group">
                        <label>Costo unitario (RD$)</label>
                        <input id="entryCost" type="number"
                               min="0" step="0.01" required>
                    </div>

                    <div class="form-group full-width">
                        <label>Referencia del envío</label>
                        <input id="entryReference"
                               placeholder="Ej. Envío de Estados Unidos">
                    </div>

                </div>

                <div class="form-actions">
                    <button class="btn btn-primary" type="submit">
                        <i class="fa-solid fa-floppy-disk"></i>
                        Registrar entrada
                    </button>

                    <button class="btn btn-secondary" type="button"
                            onclick="openProductForm()">
                        Nuevo producto
                    </button>
                </div>

            </form>
        </div>

        <div class="panel">
            <h2>Historial de entradas</h2>

            ${movementTable(db.movements.filter(movement =>
                movement.type.startsWith("Entrada")
            ).reverse())}
        </div>
    `;
}

function saveEntry(event) {
    event.preventDefault();

    const product = getProduct($("entryProduct").value);
    const quantity = Number($("entryQuantity").value);
    const cost = round(Number($("entryCost").value));

    const reference = $("entryReference").value.trim() ||
        "Envío de mercancía";

    if (!product || quantity <= 0 ||
        !Number.isInteger(quantity) || cost < 0) {
        return notify("Verifica los datos de la entrada.", "error");
    }

    product.lots.push({
        id: generateId(),
        date: today(),
        quantity,
        cost,
        reference
    });

    registerMovement(product, "Entrada", quantity, reference);

    const saved = saveData();

    renderEntries();

    if (saved) notify("Mercancía registrada correctamente.");
}

// ==========================================
// MÉTODO PEPS
// PRIMERO EN ENTRAR, PRIMERO EN SALIR
// ==========================================

function consumeStock(product, quantity) {
    if (quantity > getStock(product)) {
        throw new Error("Existencias insuficientes");
    }

    let remaining = quantity;
    let totalCost = 0;

    for (const lot of product.lots) {
        const units = Math.min(remaining, lot.quantity);

        lot.quantity -= units;
        remaining -= units;
        totalCost += units * lot.cost;

        if (remaining === 0) break;
    }

    return round(totalCost);
}

// ==========================================
// CARRITO Y VENTAS
// ==========================================

function addToCart(id) {
    const product = getProduct(id);

    if (!product || getStock(product) === 0) {
        return notify("Producto agotado.", "error");
    }

    const existing = cart.find(item => item.productId === id);

    if (existing) {
        if (existing.quantity >= getStock(product)) {
            return notify("No hay más unidades disponibles.", "error");
        }

        existing.quantity++;
    } else {
        cart.push({
            productId: id,
            quantity: 1
        });
    }

    navigate("ventas");
}

function cartTotal() {
    return round(cart.reduce((total, item) => {
        const product = getProduct(item.productId);
        return total + (product ? product.price * item.quantity : 0);
    }, 0));
}

function changeQuantity(id, value) {
    const product = getProduct(id);
    const item = cart.find(item => item.productId === id);
    const quantity = Number(value);

    if (!Number.isInteger(quantity) ||
        quantity < 1 || quantity > getStock(product)) {
        notify("Cantidad no válida.", "error");
    } else {
        item.quantity = quantity;
    }

    refreshCart();
    updateCounters();
}

function removeFromCart(id) {
    cart = cart.filter(item => item.productId !== id);
    refreshCart();
    updateCounters();
}

function clientOptions() {
    return db.clients.map(client => `
        <option value="${client.id}">
            ${escapeHTML(client.name)}
        </option>
    `).join("");
}

function renderSales() {
    $("content").innerHTML = `
        <div class="sale-layout">

            <div class="panel">
                <h2>Productos de la venta</h2>

                <button class="btn btn-secondary"
                        onclick="navigate('catalogo')">
                    <i class="fa-solid fa-plus"></i>
                    Agregar desde el catálogo
                </button>

                <div id="cartItems"></div>

                <div class="sale-total">
                    <span>Total</span>
                    <strong id="saleTotal">${money(cartTotal())}</strong>
                </div>
            </div>

            <div class="panel">
                <h2>Información de pago</h2>

                <form onsubmit="confirmSale(event)">

                    <div class="form-group">
                        <label>Modalidad de venta</label>
                        <select id="saleMode" onchange="toggleCredit()">
                            <option value="contado">Al contado</option>
                            <option value="credito">A crédito</option>
                        </select>
                    </div>

                    <br>

                    <div class="form-group">
                        <label>Cliente</label>
                        <select id="saleClient">
                            <option value="">Consumidor final</option>
                            ${clientOptions()}
                        </select>

                        <button class="btn btn-secondary"
                                type="button"
                                onclick="openClientForm(true)">
                            <i class="fa-solid fa-user-plus"></i>
                            Nuevo cliente
                        </button>
                    </div>

                    <br>

                    <div id="creditFields" hidden>

                        <div class="form-group">
                            <label>Pago inicial (opcional)</label>
                            <input id="saleInitial" type="number"
                                   min="0" step="0.01" value="0"
                                   oninput="updateCreditSummary()">
                        </div>

                        <br>

                        <div class="form-group">
                            <label>Número de cuotas (opcional)</label>
                            <input id="saleQuotas" type="number"
                                   min="0" step="1" value="0"
                                   oninput="updateCreditSummary()">
                        </div>

                        <div class="summary-line">
                            <span>Saldo pendiente</span>
                            <strong id="creditBalance"></strong>
                        </div>

                        <div class="summary-line">
                            <span>Cuota estimada</span>
                            <strong id="quotaAmount"></strong>
                        </div>

                    </div>

                    <div class="form-actions">
                        <button id="confirmSaleButton"
                                class="btn btn-primary btn-block"
                                type="submit">

                            <i class="fa-solid fa-check"></i>
                            Confirmar venta

                        </button>
                    </div>

                </form>
            </div>

        </div>

        <div class="panel">
            <h2>Historial de ventas</h2>
            ${salesTable(db.sales.slice().reverse())}
        </div>
    `;

    refreshCart();
}

function refreshCart() {
    if (!$("cartItems")) return;

    $("cartItems").innerHTML = cart.length
        ? cart.map(item => {
            const product = getProduct(item.productId);

            return `
                <div class="cart-item">

                    <div>
                        <strong>${escapeHTML(product.name)}</strong>
                        <p>${money(product.price)} por unidad</p>
                    </div>

                    <input type="number" min="1"
                           max="${getStock(product)}"
                           value="${item.quantity}"
                           onchange="changeQuantity(
                               '${product.id}', this.value
                           )">

                    <strong>
                        ${money(product.price * item.quantity)}
                    </strong>

                    <button class="btn btn-danger btn-small"
                            onclick="removeFromCart('${product.id}')">
                        <i class="fa-solid fa-trash"></i>
                    </button>

                </div>
            `;
        }).join("")
        : emptyState("No hay productos en el carrito");

    $("saleTotal").textContent = money(cartTotal());
    $("confirmSaleButton").disabled = cart.length === 0;

    updateCreditSummary();
}

function toggleCredit() {
    const credit = $("saleMode").value === "credito";

    $("creditFields").hidden = !credit;
    $("saleClient").required = credit;

    updateCreditSummary();
}

function updateCreditSummary() {
    if (!$("saleInitial")) return;

    const initial = Math.max(0, Number($("saleInitial").value));
    const quotas = Number($("saleQuotas").value);
    const balance = Math.max(0, cartTotal() - initial);

    $("creditBalance").textContent = money(balance);

    $("quotaAmount").textContent = quotas > 0
        ? money(balance / quotas)
        : "Pago flexible";
}

function confirmSale(event) {
    event.preventDefault();

    if (!cart.length) {
        return notify("Agrega productos al carrito.", "error");
    }

    const mode = $("saleMode").value;
    const clientId = $("saleClient").value;
    const total = cartTotal();

    const initial = mode === "contado"
        ? total
        : round(Number($("saleInitial").value));

    const quotas = mode === "credito"
        ? Number($("saleQuotas").value)
        : 0;

    if (mode === "credito" && !getClient(clientId)) {
        return notify("Selecciona un cliente.", "error");
    }

    if (initial < 0 || initial > total ||
        quotas < 0 || !Number.isInteger(quotas)) {
        return notify("Verifica los datos del pago.", "error");
    }

    for (const item of cart) {
        const product = getProduct(item.productId);

        if (!product || item.quantity > getStock(product)) {
            return notify("Existencias insuficientes.", "error");
        }
    }

    let totalCost = 0;
    const items = [];

    for (const item of cart) {
        const product = getProduct(item.productId);

        const cost = consumeStock(product, item.quantity);

        totalCost += cost;

        items.push({
            productId: product.id,
            name: product.name,
            quantity: item.quantity,
            price: product.price,
            cost
        });

        registerMovement(
            product, "Venta", item.quantity, "Salida por venta"
        );
    }

    const sale = {
        id: generateId(),
        date: today(),
        clientId,
        customer: getClient(clientId)?.name || "Consumidor final",
        mode,
        total,
        initial,
        quotas,
        cost: round(totalCost),
        profit: round(total - totalCost),
        items
    };

    db.sales.push(sale);
    cart = [];

    const saved = saveData();

    renderSales();

    if (saved) notify("Venta registrada correctamente.");

    showSaleDetails(sale.id);
}

function salesTable(sales) {
    return table(
        ["Fecha", "Cliente", "Modalidad",
         "Total", "Pendiente", "Estado", "Detalle"],

        sales.map(sale => [
            dateText(sale.date),
            escapeHTML(sale.customer),
            sale.mode === "contado" ? "Contado" : "Crédito",
            money(sale.total),
            money(getBalance(sale)),

            getBalance(sale) === 0
                ? '<span class="badge badge-green">Pagada</span>'
                : '<span class="badge badge-orange">Pendiente</span>',

            `<button class="btn btn-secondary btn-small"
                     onclick="showSaleDetails('${sale.id}')">
                <i class="fa-solid fa-eye"></i> Ver
             </button>`
        ])
    );
}

function showSaleDetails(id) {
    const sale = db.sales.find(sale => sale.id === id);

    if (!sale) return;

    showModal("Detalle de venta", `
        <p><strong>${escapeHTML(db.settings.name)}</strong></p>
        <br>
        <p>Cliente: ${escapeHTML(sale.customer)}</p>
        <p>Fecha: ${dateText(sale.date)}</p>
        <p>Referencia: ${escapeHTML(sale.id)}</p>
        <br>

        ${table(
            ["Producto", "Cantidad", "Precio", "Subtotal"],
            sale.items.map(item => [
                escapeHTML(item.name),
                item.quantity,
                money(item.price),
                money(item.price * item.quantity)
            ])
        )}

        <div class="summary-line">
            <span>Total de venta</span>
            <strong>${money(sale.total)}</strong>
        </div>

        <div class="summary-line">
            <span>Total pagado</span>
            <strong>${money(sale.total - getBalance(sale))}</strong>
        </div>

        <div class="summary-line">
            <span>Saldo pendiente</span>
            <strong>${money(getBalance(sale))}</strong>
        </div>

        <div class="form-actions">
            <button class="btn btn-success"
                    onclick="shareSale('${sale.id}')">
                <i class="fa-brands fa-whatsapp"></i>
                Compartir comprobante
            </button>
        </div>
    `);
}

function shareSale(id) {
    const sale = db.sales.find(sale => sale.id === id);

    const text = [
        db.settings.name,
        "COMPROBANTE DE VENTA",
        "Fecha: " + dateText(sale.date),
        "Cliente: " + sale.customer,
        "",
        ...sale.items.map(item =>
            `${item.name} x${item.quantity}: ${
                money(item.price * item.quantity)
            }`
        ),
        "",
        "Total: " + money(sale.total),
        "Pagado: " + money(sale.total - getBalance(sale)),
        "Pendiente: " + money(getBalance(sale)),
        "",
        "¡Gracias por su compra!"
    ].join("\n");

    window.open(
        "https://wa.me/?text=" + encodeURIComponent(text),
        "_blank",
        "noopener,noreferrer"
    );
}

// ==========================================
// CLIENTES
// ==========================================

function renderClients() {
    $("content").innerHTML = `
        <div class="toolbar">
            <div class="search-box">
                <i class="fa-solid fa-magnifying-glass"></i>
                <input id="clientSearch"
                       placeholder="Buscar cliente..."
                       oninput="filterClients()">
            </div>

            <button class="btn btn-primary"
                    onclick="openClientForm()">
                <i class="fa-solid fa-user-plus"></i>
                Nuevo cliente
            </button>
        </div>

        <div class="panel" id="clientsTable"></div>
    `;

    filterClients();
}

function filterClients() {
    const search = $("clientSearch").value.toLowerCase();

    const clients = db.clients.filter(client =>
        client.name.toLowerCase().includes(search) ||
        client.phone.includes(search)
    );

    $("clientsTable").innerHTML = table(
        ["Nombre", "Teléfono", "Total comprado",
         "Pendiente", "Acciones"],

        clients.map(client => {
            const sales = db.sales.filter(sale =>
                sale.clientId === client.id
            );

            return [
                escapeHTML(client.name),
                escapeHTML(client.phone || "—"),
                money(totalOf(sales, "total")),
                money(sales.reduce((total, sale) =>
                    total + getBalance(sale), 0)),

                `<button class="btn btn-secondary btn-small"
                         onclick="showClientHistory('${client.id}')">
                    <i class="fa-solid fa-clock-rotate-left"></i>
                    Historial
                 </button>

                 <button class="btn btn-secondary btn-small"
                         onclick="openClientForm(false, '${client.id}')">
                    <i class="fa-solid fa-pen"></i>
                 </button>`
            ];
        })
    );
}

function openClientForm(fromSale = false, id = "") {
    const client = id ? getClient(id) : null;

    showModal(client ? "Editar cliente" : "Nuevo cliente", `
        <form onsubmit="saveClient(event, ${fromSale}, '${id}')">

            <div class="form-grid">

                <div class="form-group full-width">
                    <label>Nombre completo</label>
                    <input id="clientName" required
                           value="${escapeHTML(client?.name)}">
                </div>

                <div class="form-group">
                    <label>Teléfono</label>
                    <input id="clientPhone" type="tel"
                           value="${escapeHTML(client?.phone)}">
                </div>

                <div class="form-group">
                    <label>Dirección</label>
                    <input id="clientAddress"
                           value="${escapeHTML(client?.address)}">
                </div>

                <div class="form-group full-width">
                    <label>Observaciones</label>
                    <textarea id="clientNotes"
                              rows="3">${escapeHTML(client?.notes)}</textarea>
                </div>

            </div>

            <div class="form-actions">
                <button class="btn btn-primary" type="submit">
                    Guardar cliente
                </button>
            </div>

        </form>
    `);
}

function saveClient(event, fromSale, id) {
    event.preventDefault();

    const name = $("clientName").value.trim();

    if (!name) return notify("Escribe el nombre.", "error");

    const client = {
        id: id || generateId(),
        name,
        phone: $("clientPhone").value.trim(),
        address: $("clientAddress").value.trim(),
        notes: $("clientNotes").value.trim()
    };

    if (id) {
        Object.assign(getClient(id), client);
    } else {
        db.clients.push(client);
    }

    const saved = saveData();

    closeModal();

    if (fromSale && $("saleClient")) {
        $("saleClient").innerHTML =
            '<option value="">Consumidor final</option>' +
            clientOptions();

        $("saleClient").value = client.id;
    } else {
        renderPage();
    }

    if (saved) notify("Cliente guardado correctamente.");
}

function showClientHistory(id) {
    const client = getClient(id);

    const sales = db.sales.filter(sale => sale.clientId === id);

    const payments = db.payments.filter(payment =>
        payment.clientId === id
    );

    showModal("Historial de " + client.name, `
        <div class="summary-line">
            <span>Total comprado</span>
            <strong>${money(totalOf(sales, "total"))}</strong>
        </div>

        <div class="summary-line">
            <span>Saldo pendiente</span>
            <strong>${money(sales.reduce((total, sale) =>
                total + getBalance(sale), 0))}</strong>
        </div>

        <br>
        <h3>Compras realizadas</h3>
        <br>

        ${salesTable(sales)}

        <br>
        <h3>Abonos realizados</h3>
        <br>

        ${table(["Fecha", "Monto"], payments.map(payment => [
            dateText(payment.date),
            money(payment.amount)
        ]))}
    `);
}

// ==========================================
// CUENTAS POR COBRAR Y ABONOS
// ==========================================

function renderCollections() {
    const pendingSales = db.sales.filter(sale =>
        getBalance(sale) > 0
    );

    const pending = pendingSales.reduce((total, sale) =>
        total + getBalance(sale), 0);

    $("content").innerHTML = `
        <div class="stats-grid">

            ${statCard("Total pendiente", money(pending),
                "fa-wallet", "orange")}

            ${statCard("Ventas pendientes", pendingSales.length,
                "fa-clock", "red")}

            ${statCard("Clientes deudores",
                new Set(pendingSales.map(sale => sale.clientId)).size,
                "fa-users", "blue")}

            ${statCard("Abonos registrados",
                money(totalOf(db.payments, "amount")),
                "fa-money-bill-wave", "green")}

        </div>

        <div class="panel">
            <h2>Ventas pendientes de pago</h2>

            ${table(
                ["Cliente", "Fecha", "Total",
                 "Pagado", "Pendiente", "Cuotas", "Acción"],

                pendingSales.map(sale => [
                    escapeHTML(sale.customer),
                    dateText(sale.date),
                    money(sale.total),
                    money(sale.total - getBalance(sale)),
                    money(getBalance(sale)),
                    sale.quotas > 0
                        ? `${sale.quotas} × ${
                            money((sale.total - sale.initial) / sale.quotas)
                          } aprox.`
                        : "Flexible",

                    `<button class="btn btn-success btn-small"
                             onclick="openPaymentForm('${sale.id}')">
                        <i class="fa-solid fa-plus"></i> Abonar
                     </button>`
                ])
            )}
        </div>

        <div class="panel">
            <h2>Historial de abonos</h2>

            ${table(
                ["Fecha", "Cliente", "Monto", "Referencia"],
                db.payments.slice().reverse().map(payment => [
                    dateText(payment.date),
                    escapeHTML(payment.customer),
                    money(payment.amount),
                    escapeHTML(payment.id)
                ])
            )}
        </div>
    `;
}

function openPaymentForm(id) {
    const sale = db.sales.find(sale => sale.id === id);

    showModal("Registrar abono", `
        <div class="summary-line">
            <span>Cliente</span>
            <strong>${escapeHTML(sale.customer)}</strong>
        </div>

        <div class="summary-line">
            <span>Saldo pendiente</span>
            <strong>${money(getBalance(sale))}</strong>
        </div>

        <br>

        <form onsubmit="savePayment(event, '${id}')">

            <div class="form-group">
                <label>Monto del abono (RD$)</label>
                <input id="paymentAmount" type="number"
                       min="0.01" max="${getBalance(sale)}"
                       step="0.01" required>
            </div>

            <br>

            <div class="form-group">
                <label>Observación (opcional)</label>
                <input id="paymentNotes">
            </div>

            <div class="form-actions">
                <button class="btn btn-success" type="submit">
                    Confirmar abono
                </button>
            </div>

        </form>
    `);
}

function savePayment(event, id) {
    event.preventDefault();

    const sale = db.sales.find(sale => sale.id === id);
    const amount = round(Number($("paymentAmount").value));

    if (amount <= 0 || amount > getBalance(sale)) {
        return notify("El monto del abono no es válido.", "error");
    }

    db.payments.push({
        id: generateId(),
        saleId: sale.id,
        clientId: sale.clientId,
        customer: sale.customer,
        amount,
        date: today(),
        notes: $("paymentNotes").value.trim()
    });

    const saved = saveData();

    closeModal();
    renderCollections();

    if (saved) notify("Abono registrado correctamente.");
}

// ==========================================
// AJUSTES DE INVENTARIO
// ==========================================

function renderAdjustments() {
    $("content").innerHTML = `
        <div class="panel">
            <h2>Registrar ajuste de inventario</h2>

            <form onsubmit="saveAdjustment(event)">

                <div class="form-grid">

                    <div class="form-group full-width">
                        <label>Producto</label>
                        <select id="adjustProduct" required>
                            <option value="">Seleccionar producto</option>
                            ${productOptions()}
                        </select>
                    </div>

                    <div class="form-group">
                        <label>Tipo de ajuste</label>
                        <select id="adjustType"
                                onchange="toggleAdjustmentCost()">
                            <option value="out">Pérdida o daño</option>
                            <option value="in">Corrección positiva</option>
                        </select>
                    </div>

                    <div class="form-group">
                        <label>Cantidad</label>
                        <input id="adjustQuantity" type="number"
                               min="1" step="1" required>
                    </div>

                    <div class="form-group full-width"
                         id="adjustCostGroup" hidden>
                        <label>Costo unitario</label>
                        <input id="adjustCost" type="number"
                               min="0" step="0.01">
                    </div>

                    <div class="form-group full-width">
                        <label>Motivo del ajuste</label>
                        <textarea id="adjustReason"
                                  rows="3" required></textarea>
                    </div>

                </div>

                <div class="form-actions">
                    <button class="btn btn-primary" type="submit">
                        Registrar ajuste
                    </button>
                </div>

            </form>
        </div>

        <div class="panel">
            <h2>Historial de ajustes</h2>

            ${movementTable(db.movements.filter(movement =>
                movement.type.startsWith("Ajuste")
            ).reverse())}
        </div>
    `;

    toggleAdjustmentCost();
}

function toggleAdjustmentCost() {
    const positive = $("adjustType").value === "in";

    $("adjustCostGroup").style.display = positive ? "flex" : "none";
    $("adjustCost").required = positive;
}

function saveAdjustment(event) {
    event.preventDefault();

    const product = getProduct($("adjustProduct").value);
    const type = $("adjustType").value;
    const quantity = Number($("adjustQuantity").value);
    const reason = $("adjustReason").value.trim();

    if (!product || quantity <= 0 ||
        !Number.isInteger(quantity) || !reason) {
        return notify("Verifica los datos.", "error");
    }

    if (type === "out") {
        if (quantity > getStock(product)) {
            return notify("Existencias insuficientes.", "error");
        }

        consumeStock(product, quantity);

        registerMovement(product, "Ajuste negativo", quantity, reason);

    } else {
        const cost = round(Number($("adjustCost").value));

        if (cost < 0 || !$("adjustCost").value) {
            return notify("Indica un costo válido.", "error");
        }

        product.lots.push({
            id: generateId(),
            date: today(),
            quantity,
            cost,
            reference: reason
        });

        registerMovement(product, "Ajuste positivo", quantity, reason);
    }

    const saved = saveData();

    renderAdjustments();

    if (saved) notify("Ajuste registrado correctamente.");
}

function movementTable(movements) {
    return table(
        ["Fecha", "Producto", "Movimiento", "Cantidad", "Motivo"],
        movements.map(movement => [
            dateText(movement.date),
            escapeHTML(movement.productName),
            escapeHTML(movement.type),
            movement.quantity,
            escapeHTML(movement.reason)
        ])
    );
}

// ==========================================
// ALERTAS
// ==========================================

function renderAlerts() {
    const lowStock = db.products.filter(product =>
        getStock(product) <= product.minimumStock
    );

    const pendingSales = db.sales.filter(sale =>
        getBalance(sale) > 0
    );

    $("content").innerHTML = `
        <div class="panel">
            <h2>
                <i class="fa-solid fa-triangle-exclamation"></i>
                Productos con pocas existencias
            </h2>

            ${table(
                ["Producto", "Disponible", "Stock mínimo", "Estado"],
                lowStock.map(product => [
                    escapeHTML(product.name),
                    getStock(product),
                    product.minimumStock,

                    getStock(product) === 0
                        ? '<span class="badge badge-red">Agotado</span>'
                        : '<span class="badge badge-orange">Stock bajo</span>'
                ])
            )}
        </div>

        <div class="panel">
            <h2>Créditos pendientes de pago</h2>

            ${table(
                ["Cliente", "Fecha", "Saldo pendiente", "Acción"],
                pendingSales.map(sale => [
                    escapeHTML(sale.customer),
                    dateText(sale.date),
                    money(getBalance(sale)),

                    `<button class="btn btn-success btn-small"
                             onclick="navigate('cobros')">
                        Ver deuda
                     </button>`
                ])
            )}
        </div>
    `;
}

// ==========================================
// REPORTES
// ==========================================

function renderReports() {
    $("content").innerHTML = `
        <div class="panel">

            <div class="toolbar">

                <select id="reportPeriod"
                        onchange="changeReportPeriod()">
                    <option value="hoy">Hoy</option>
                    <option value="semana">Últimos 7 días</option>
                    <option value="mes" selected>Este mes</option>
                    <option value="todo">Todo el historial</option>
                    <option value="personalizado">Personalizado</option>
                </select>

                <input type="date" id="reportFrom"
                       onchange="updateReports()">

                <input type="date" id="reportTo"
                       onchange="updateReports()">

                <select id="reportType" onchange="updateReports()">
                    <option value="todos">Todos los reportes</option>
                    <option value="ventas">Ventas</option>
                    <option value="ganancias">Ganancias</option>
                    <option value="cobros">Cobros</option>
                    <option value="deudores">Deudores actuales</option>
                    <option value="inventario">Inventario actual</option>
                    <option value="movimientos">Movimientos</option>
                </select>

                <button class="btn btn-secondary"
                        onclick="window.print()">
                    <i class="fa-solid fa-print"></i>
                    Imprimir / PDF
                </button>

            </div>

        </div>

        <div id="reportContent"></div>
    `;

    changeReportPeriod();
}

function changeReportPeriod() {
    const period = $("reportPeriod").value;
    const current = new Date();

    let from = today();

    if (period === "semana") {
        current.setDate(current.getDate() - 6);

        from = [
            current.getFullYear(),
            String(current.getMonth() + 1).padStart(2, "0"),
            String(current.getDate()).padStart(2, "0")
        ].join("-");
    }

    if (period === "mes") {
        from = today().slice(0, 7) + "-01";
    }

    if (period === "todo") {
        from = "2000-01-01";
    }

    if (period !== "personalizado") {
        $("reportFrom").value = from;
        $("reportTo").value = today();
    }

    updateReports();
}

function updateReports() {
    const from = $("reportFrom").value;
    const to = $("reportTo").value;
    const type = $("reportType").value;

    if (!from || !to || from > to) {
        $("reportContent").innerHTML =
            emptyState("Selecciona un rango de fechas válido");
        return;
    }

    const matches = item =>
        item.date >= from && item.date <= to;

    const sales = db.sales.filter(matches);
    const payments = db.payments.filter(matches);
    const movements = db.movements.filter(matches);

    const income = totalOf(sales, "initial") +
        totalOf(payments, "amount");

    const pending = db.sales.reduce((total, sale) =>
        total + getBalance(sale), 0);

    let html = `
        <div class="panel">
            <h2>${escapeHTML(db.settings.name)} — Reporte</h2>
            <p>Período: ${dateText(from)} al ${dateText(to)}</p>
        </div>

        <div class="stats-grid">

            ${statCard("Ventas del período",
                money(totalOf(sales, "total")),
                "fa-cart-shopping", "red")}

            ${statCard("Ganancia bruta del período",
                money(totalOf(sales, "profit")),
                "fa-chart-line", "green")}

            ${statCard("Dinero recibido en el período",
                money(income), "fa-money-bill-wave", "blue")}

            ${statCard("Deudas actuales",
                money(pending), "fa-wallet", "orange")}

        </div>
    `;

    if (type === "todos" || type === "ventas") {
        html += `
            <div class="panel">
                <h2>Ventas del período</h2>
                ${salesTable(sales.slice().reverse())}
            </div>
        `;
    }

    if (type === "todos" || type === "ganancias") {
        html += `
            <div class="panel">
                <h2>Reporte de ganancias brutas</h2>

                ${table(
                    ["Fecha", "Cliente", "Venta", "Costo", "Ganancia"],
                    sales.map(sale => [
                        dateText(sale.date),
                        escapeHTML(sale.customer),
                        money(sale.total),
                        money(sale.cost),
                        money(sale.profit)
                    ])
                )}

                <div class="summary-line">
                    <strong>Ganancia bruta total</strong>
                    <strong>${money(totalOf(sales, "profit"))}</strong>
                </div>
            </div>
        `;
    }

    if (type === "todos" || type === "cobros") {
        const receipts = [
            ...sales.filter(sale => sale.initial > 0).map(sale => ({
                date: sale.date,
                customer: sale.customer,
                type: sale.mode === "contado"
                    ? "Venta al contado" : "Pago inicial",
                amount: sale.initial
            })),

            ...payments.map(payment => ({
                date: payment.date,
                customer: payment.customer,
                type: "Abono",
                amount: payment.amount
            }))
        ].sort((a, b) => b.date.localeCompare(a.date));

        html += `
            <div class="panel">
                <h2>Dinero recibido</h2>

                ${table(
                    ["Fecha", "Cliente", "Concepto", "Monto"],
                    receipts.map(receipt => [
                        dateText(receipt.date),
                        escapeHTML(receipt.customer),
                        receipt.type,
                        money(receipt.amount)
                    ])
                )}
            </div>
        `;
    }

    if (type === "todos" || type === "deudores") {
        const debtors = db.clients.map(client => ({
            name: client.name,
            phone: client.phone,
            balance: db.sales.filter(sale =>
                sale.clientId === client.id
            ).reduce((total, sale) =>
                total + getBalance(sale), 0)
        })).filter(client => client.balance > 0);

        html += `
            <div class="panel">
                <h2>Deudores actuales</h2>
                <p>Saldos vigentes, independientes del período elegido.</p>
                <br>

                ${table(
                    ["Cliente", "Teléfono", "Saldo pendiente"],
                    debtors.map(client => [
                        escapeHTML(client.name),
                        escapeHTML(client.phone || "—"),
                        money(client.balance)
                    ])
                )}
            </div>
        `;
    }

    if (type === "todos" || type === "inventario") {
        html += `
            <div class="panel">
                <h2>Inventario actual</h2>

                ${table(
                    ["Producto", "Stock", "Precio",
                     "Valor al costo", "Valor de venta"],

                    db.products.map(product => [
                        escapeHTML(product.name),
                        getStock(product),
                        money(product.price),

                        money(product.lots.reduce((total, lot) =>
                            total + lot.quantity * lot.cost, 0)),

                        money(getStock(product) * product.price)
                    ])
                )}

                <div class="summary-line">
                    <strong>Valor total del inventario al costo</strong>
                    <strong>${money(inventoryValue())}</strong>
                </div>
            </div>
        `;
    }

    if (type === "todos" || type === "movimientos") {
        html += `
            <div class="panel">
                <h2>Movimientos de inventario</h2>
                ${movementTable(movements.slice().reverse())}
            </div>
        `;
    }

    $("reportContent").innerHTML = html;
}

// ==========================================
// COPIAS DE SEGURIDAD
// ==========================================

function renderBackup() {
    $("content").innerHTML = `
        <div class="notice">
            La información se guarda en este navegador.
            Realiza copias de seguridad frecuentemente para evitar
            perder los datos.
        </div>

        <div class="panel">
            <h2>Exportar copia de seguridad</h2>

            <p>Descarga un archivo con todos los productos,
               fotografías, ventas, clientes, abonos y movimientos.</p>

            <div class="form-actions">
                <button class="btn btn-primary"
                        onclick="exportBackup()">
                    <i class="fa-solid fa-download"></i>
                    Descargar respaldo
                </button>
            </div>
        </div>

        <div class="panel">
            <h2>Restaurar copia de seguridad</h2>

            <p>Selecciona un archivo de respaldo generado
               por Sandra Variedades.</p>

            <br>

            <input type="file" accept=".json"
                   onchange="importBackup(this)">
        </div>
    `;
}

function exportBackup() {
    const blob = new Blob(
        [JSON.stringify(db, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `Sandra-Variedades-Respaldo-${today()}.json`;

    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    notify("Copia de seguridad generada.");
}

function validateBackup(data) {
    const arrays = [
        "products", "sales", "clients", "payments", "movements"
    ];

    if (!data || !arrays.every(key => Array.isArray(data[key]))) {
        return false;
    }

    if (!data.settings ||
        typeof data.settings.name !== "string") {
        return false;
    }

    const validId = id =>
        typeof id === "string" && /^[a-zA-Z0-9-]+$/.test(id);

    const validNumber = number =>
        typeof number === "number" &&
        Number.isFinite(number) && number >= 0;

    return data.products.every(product =>
        validId(product.id) &&
        typeof product.name === "string" &&
        typeof product.code === "string" &&
        typeof product.category === "string" &&
        validNumber(product.price) &&
        validNumber(product.minimumStock) &&
        (!product.photo ||
            /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(product.photo)) &&
        Array.isArray(product.lots) &&
        product.lots.every(lot =>
            Number.isInteger(lot.quantity) &&
            lot.quantity >= 0 &&
            validNumber(lot.cost)
        )
    ) && data.sales.every(sale =>
        validId(sale.id) &&
        typeof sale.date === "string" &&
        validNumber(sale.total) &&
        validNumber(sale.initial) &&
        sale.initial <= sale.total &&
        Array.isArray(sale.items)
    ) && data.clients.every(client =>
        validId(client.id) &&
        typeof client.name === "string" &&
        typeof client.phone === "string"
    ) && data.payments.every(payment =>
        validId(payment.id) &&
        validNumber(payment.amount) &&
        data.sales.some(sale => sale.id === payment.saleId)
    );
}

function importBackup(input) {
    const file = input.files[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = () => {
        try {
            const imported = JSON.parse(reader.result);

            if (!validateBackup(imported)) {
                throw new Error("Formato incorrecto");
            }

            if (!confirm(
                "¿Restaurar esta copia? Se reemplazarán los datos actuales."
            )) return;

            const previous = db;

            db = imported;

            if (!saveData()) {
                db = previous;
                return;
            }

            cart = [];

            navigate("inicio");
            notify("Copia restaurada correctamente.");

        } catch (error) {
            notify("El archivo de respaldo no es válido.", "error");
        }
    };

    reader.readAsText(file);
}

// ==========================================
// CONFIGURACIÓN
// ==========================================

function renderSettings() {
    $("content").innerHTML = `
        <div class="panel">
            <h2>Información del negocio</h2>

            <form onsubmit="saveSettings(event)">

                <div class="form-grid">

                    <div class="form-group full-width">
                        <label>Nombre comercial</label>
                        <input id="businessName" required
                               value="${escapeHTML(db.settings.name)}">
                    </div>

                    <div class="form-group">
                        <label>Teléfono</label>
                        <input id="businessPhone"
                               value="${escapeHTML(db.settings.phone)}">
                    </div>

                    <div class="form-group">
                        <label>Dirección</label>
                        <input id="businessAddress"
                               value="${escapeHTML(db.settings.address)}">
                    </div>

                    <div class="form-group">
                        <label>Stock mínimo predeterminado</label>
                        <input id="businessStock" type="number"
                               min="0" step="1" required
                               value="${db.settings.minimumStock}">
                    </div>

                    <div class="form-group">
                        <label>Moneda</label>
                        <input value="Peso dominicano (RD$)" disabled>
                    </div>

                </div>

                <div class="form-actions">
                    <button class="btn btn-primary" type="submit">
                        Guardar configuración
                    </button>
                </div>

            </form>
        </div>

        <div class="panel">
            <h2>Información del sistema</h2>

            <p>Versión: 1.0</p>
            <p>Almacenamiento: LocalStorage</p>
            <p>Método de inventario: PEPS</p>
            <p>Método de pago: Efectivo</p>
            <p>Modalidades: Contado y crédito</p>
        </div>

        <div class="panel">
            <h2>Restablecer aplicación</h2>

            <p>Esta opción elimina todos los registros.
               Exporta una copia de seguridad antes de continuar.</p>

            <div class="form-actions">
                <button class="btn btn-danger"
                        onclick="resetApplication()">
                    <i class="fa-solid fa-trash"></i>
                    Eliminar todos los datos
                </button>
            </div>
        </div>
    `;
}

function saveSettings(event) {
    event.preventDefault();

    const name = $("businessName").value.trim();
    const minimumStock = Number($("businessStock").value);

    if (!name || minimumStock < 0 ||
        !Number.isInteger(minimumStock)) {
        return notify("Verifica los datos.", "error");
    }

    db.settings = {
        name,
        phone: $("businessPhone").value.trim(),
        address: $("businessAddress").value.trim(),
        minimumStock
    };

    if (saveData()) notify("Configuración guardada.");
}

function resetApplication() {
    if (!confirm("¿Seguro que deseas eliminar todos los datos?")) {
        return;
    }

    if (prompt("Escribe ELIMINAR para confirmar:") !== "ELIMINAR") {
        return notify("Operación cancelada.", "error");
    }

    db = JSON.parse(JSON.stringify(initialData));
    cart = [];

    if (saveData()) {
        navigate("inicio");
        notify("Aplicación restablecida.");
    }
}

// ==========================================
// INICIALIZACIÓN
// ==========================================

document.addEventListener("DOMContentLoaded", () => {

    $("currentDate").textContent =
        new Date().toLocaleDateString("es-DO", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        });

    document.querySelectorAll(".nav-item").forEach(button => {
        button.addEventListener("click", () => {
            navigate(button.dataset.page);
        });
    });

    $("menuButton").addEventListener("click", () => {
        if (window.innerWidth <= 768) {
            document.body.classList.toggle("sidebar-open");
        } else {
            document.body.classList.toggle("sidebar-hidden");
        }
    });

    $("modal").addEventListener("click", event => {
        if (event.target === $("modal")) closeModal();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeModal();
    });

    navigate("inicio");
});


// ==========================================
// CONFIGURACIÓN PWA
// ==========================================

// REGISTRAR SERVICE WORKER

if ("serviceWorker" in navigator) {

    window.addEventListener("load", () => {

        navigator.serviceWorker.register("./sw.js")

            .then(registration => {

                console.log(
                    "Service Worker registrado:",
                    registration.scope
                );

            })

            .catch(error => {

                console.error(
                    "Error al registrar Service Worker:",
                    error
                );

            });

    });

}

// ==========================================
// INSTALACIÓN DE LA APLICACIÓN
// ==========================================

let deferredPrompt = null;

const installButton = document.getElementById("installButton");

window.addEventListener("beforeinstallprompt", event => {

    event.preventDefault();

    deferredPrompt = event;

    if (installButton) {
        installButton.style.display = "inline-flex";
    }

});

if (installButton) {

    installButton.addEventListener("click", async () => {

        if (!deferredPrompt) {
            return;
        }

        await deferredPrompt.prompt();

        const result = await deferredPrompt.userChoice;

        if (result.outcome === "accepted") {

            console.log("Aplicación aceptada para instalación");

        } else {

            console.log("Instalación cancelada");

        }

        deferredPrompt = null;

        installButton.style.display = "none";

    });

}

window.addEventListener("appinstalled", () => {

    deferredPrompt = null;

    if (installButton) {
        installButton.style.display = "none";
    }

    notify("Sandra Variedades instalada correctamente.");

});

// ==========================================
// ESTADO DE LA CONEXIÓN
// ==========================================

window.addEventListener("online", () => {

    notify("Conexión a internet restablecida.");

});

window.addEventListener("offline", () => {

    notify(
        "Modo sin conexión. Puedes continuar trabajando."
    );

});
