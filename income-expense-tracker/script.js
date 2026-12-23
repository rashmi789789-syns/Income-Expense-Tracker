const form = document.querySelector("#transaction-form");
const descriptionInput = document.querySelector("#description");
const amountInput = document.querySelector("#amount");
const typeInput = document.querySelector("#type");
const categoryInput = document.querySelector("#category");
const dateInput = document.querySelector("#date");
const errorMessage = document.querySelector("#form-error");
const transactionList = document.querySelector("#transaction-list");
const searchInput = document.querySelector("#search-input");
const filterType = document.querySelector("#filter-type");
const submitButton = document.querySelector("#submit-button");
const cancelEditButton = document.querySelector("#cancel-edit");

let transactions = JSON.parse(localStorage.getItem("pocketflow-transactions")) || [];
let editingId = null;

const today = new Date();
dateInput.value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
document.querySelector("#today-label").textContent = today.toLocaleDateString("en-IN", {
  weekday: "long", day: "numeric", month: "long"
}).toUpperCase();

const formatCurrency = (amount) => new Intl.NumberFormat("en-IN", {
  style: "currency", currency: "INR", maximumFractionDigits: 2
}).format(amount);

const saveTransactions = () => {
  localStorage.setItem("pocketflow-transactions", JSON.stringify(transactions));
};

const updateSummary = () => {
  const totalIncome = transactions
    .filter(({ type }) => type === "income")
    .reduce((total, transaction) => total + transaction.amount, 0);

  const totalExpenses = transactions
    .filter(({ type }) => type === "expense")
    .reduce((total, transaction) => total + transaction.amount, 0);

  const balance = totalIncome - totalExpenses;

  document.querySelector("#total-income").textContent = formatCurrency(totalIncome);
  document.querySelector("#total-expenses").textContent = formatCurrency(totalExpenses);
  document.querySelector("#balance").textContent = formatCurrency(balance);
  document.querySelector("#balance-caption").textContent =
    balance >= 0 ? "You're keeping things in balance" : "Your spending is above your income";
};

const formatDate = (dateString) => new Date(`${dateString}T00:00:00`).toLocaleDateString("en-IN", {
  day: "numeric", month: "short", year: "numeric"
});

const renderTransactions = () => {
  const searchTerm = searchInput.value.trim().toLowerCase();
  const selectedType = filterType.value;

  const visibleTransactions = transactions
    .filter((transaction) => selectedType === "all" || transaction.type === selectedType)
    .filter((transaction) =>
      transaction.description.toLowerCase().includes(searchTerm) ||
      transaction.category.toLowerCase().includes(searchTerm)
    )
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);

  if (visibleTransactions.length === 0) {
    const hasTransactions = transactions.length > 0;
    transactionList.innerHTML = `
      <div class="empty-state">
        <div class="empty-illustration">${hasTransactions ? "⌕" : "✳"}</div>
        <strong>${hasTransactions ? "No matching transactions" : "Your story starts here"}</strong>
        <p>${hasTransactions ? "Try another search or filter." : "Add your first transaction to see your money flow."}</p>
      </div>`;
  } else {
    transactionList.innerHTML = visibleTransactions.map((transaction) => {
      const isIncome = transaction.type === "income";
      const symbol = isIncome ? "↗" : "↘";
      const sign = isIncome ? "+" : "−";
      return `
        <article class="transaction-item">
          <div class="transaction-symbol ${transaction.type}">${symbol}</div>
          <div class="transaction-info">
            <p class="transaction-name">${escapeHTML(transaction.description)}</p>
            <p class="transaction-meta">${escapeHTML(transaction.category)} · ${formatDate(transaction.date)}</p>
          </div>
          <div class="transaction-right">
            <p class="transaction-amount ${transaction.type}">${sign}${formatCurrency(transaction.amount)}</p>
            <div class="item-actions">
              <button type="button" data-action="edit" data-id="${transaction.id}" aria-label="Edit ${escapeHTML(transaction.description)}">Edit</button>
              <button type="button" data-action="delete" data-id="${transaction.id}" aria-label="Delete ${escapeHTML(transaction.description)}">Delete</button>
            </div>
          </div>
        </article>`;
    }).join("");
  }

  document.querySelector("#transaction-count").textContent =
    `${transactions.length} ${transactions.length === 1 ? "transaction" : "transactions"}`;
};

const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
}[character]));

const resetForm = () => {
  form.reset();
  dateInput.value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  typeInput.value = "expense";
  editingId = null;
  submitButton.innerHTML = "<span>＋</span> Add transaction";
  cancelEditButton.hidden = true;
  document.querySelector("#form-title").textContent = "Add a transaction";
  errorMessage.textContent = "";
};

const refreshApp = () => {
  saveTransactions();
  updateSummary();
  renderTransactions();
};

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const description = descriptionInput.value.trim();
  const amount = Number(amountInput.value);
  const type = typeInput.value;
  const category = categoryInput.value;
  const date = dateInput.value;

  if (!description || !amountInput.value || !category || !date) {
    errorMessage.textContent = "Please complete every field before saving.";
    return;
  }
  if (!Number.isFinite(amount) || amount <= 0) {
    errorMessage.textContent = "Please enter an amount greater than zero.";
    amountInput.focus();
    return;
  }

  const transactionData = { description, amount, type, category, date };
  if (editingId) {
    transactions = transactions.map((transaction) =>
      transaction.id === editingId ? { ...transaction, ...transactionData } : transaction
    );
  } else {
    transactions.push({
      id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()),
      ...transactionData,
      createdAt: Date.now()
    });
  }

  resetForm();
  refreshApp();
});

transactionList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const { action, id } = button.dataset;
  const selectedTransaction = transactions.find((transaction) => transaction.id === id);
  if (!selectedTransaction) return;

  if (action === "delete") {
    transactions = transactions.filter((transaction) => transaction.id !== id);
    if (editingId === id) resetForm();
    refreshApp();
  }

  if (action === "edit") {
    editingId = id;
    descriptionInput.value = selectedTransaction.description;
    amountInput.value = selectedTransaction.amount;
    typeInput.value = selectedTransaction.type;
    categoryInput.value = selectedTransaction.category;
    dateInput.value = selectedTransaction.date;
    submitButton.innerHTML = "<span>✓</span> Save changes";
    cancelEditButton.hidden = false;
    errorMessage.textContent = "";
    descriptionInput.focus();
    document.querySelector("#form-title").textContent = "Edit transaction";
  }
});

cancelEditButton.addEventListener("click", () => {
  resetForm();
  document.querySelector("#form-title").textContent = "Add a transaction";
});

searchInput.addEventListener("input", renderTransactions);
filterType.addEventListener("change", renderTransactions);

document.querySelector("#export-button").addEventListener("click", () => {
  if (transactions.length === 0) {
    errorMessage.textContent = "Add a transaction before exporting your CSV.";
    return;
  }
  const headings = ["Description", "Amount (INR)", "Type", "Category", "Date"];
  const rows = transactions.map(({ description, amount, type, category, date }) =>
    [description, amount, type, category, date]
  );
  const csvContent = [headings, ...rows]
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
    .join("\n");
  const file = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pocketflow-transactions.csv";
  link.click();
  URL.revokeObjectURL(url);
});

document.querySelector("#theme-toggle").addEventListener("click", (event) => {
  document.body.classList.toggle("dark");
  const isDark = document.body.classList.contains("dark");
  event.currentTarget.textContent = isDark ? "☀" : "☾";
  event.currentTarget.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
});

updateSummary();
renderTransactions();
