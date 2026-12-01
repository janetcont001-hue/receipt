const form = document.getElementById("receipt-form");
const byId = (id) => document.getElementById(id);
const currency = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" });
const today = new Date();
const requestTime = { value: new Date() };

byId("receipt-number").value = `R-${today.getFullYear()}-${String(today.getTime()).slice(-5)}`;

function numberFrom(input) {
  const value = Number(input.value);
  return Number.isFinite(value) ? Math.max(0, value) : 0;
}

function setText(id, value) {
  byId(id).textContent = value;
}

function getReceiptData() {
  return {
    businessName: byId("business-name").value.trim() || "Your Business",
    recipientNumber: byId("recipient-number").value.trim(),
    number: byId("receipt-number").value.trim() || "—",
    requestedAt: requestTime.value.toISOString(),
    amount: numberFrom(byId("receipt-amount"))
  };
}

function renderReceipt(data = getReceiptData()) {
  const amount = Number.isFinite(data.amount) ? Math.max(0, data.amount) : 0;
  setText("preview-business-name", data.businessName || "Your Business");
  setText("request-amount", currency.format(amount));
  setText("detail-recipient-name", data.businessName || "Your Business");
  setText("detail-recipient-number", data.recipientNumber || "—");
  setText("detail-amount", currency.format(amount));
  setText("detail-reference", data.number || "—");

  const requestedAt = data.requestedAt ? new Date(data.requestedAt) : null;
  const formattedDateTime = requestedAt && Number.isFinite(requestedAt.getTime())
    ? requestedAt.toLocaleString()
    : data.date ? new Date(`${data.date}T00:00:00`).toLocaleDateString() : "—";
  setText("detail-date-time", formattedDateTime);
}

function encodeReceipt(data) {
  const bytes = new TextEncoder().encode(JSON.stringify(data));
  let binary = "";
  bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeReceipt(encoded) {
  const base64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - base64.length % 4) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const data = JSON.parse(new TextDecoder().decode(bytes));
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("Invalid receipt data");
  }

  const legacyItemsValid = Array.isArray(data.items) && data.items.every((item) =>
    item && Number.isFinite(item.quantity) && item.quantity >= 0 &&
    Number.isFinite(item.price) && item.price >= 0);
  const legacyTotal = Number.isFinite(data.total)
    ? data.total
    : legacyItemsValid
      ? data.items.reduce((sum, item) => sum + item.quantity * item.price, 0)
      : NaN;
  data.amount = Number.isFinite(data.amount) ? data.amount : legacyTotal;
  data.businessName = typeof data.businessName === "string" ? data.businessName : "";
  data.recipientNumber = typeof data.recipientNumber === "string" ? data.recipientNumber : "";
  data.number = typeof data.number === "string" ? data.number : "";
  data.requestedAt = typeof data.requestedAt === "string" ? data.requestedAt : "";
  if (!data.businessName || !data.number || !Number.isFinite(data.amount) || data.amount < 0) {
    throw new Error("Invalid receipt data");
  }
  return data;
}

function showSharedReceipt(data) {
  renderReceipt(data);
  document.body.classList.add("shared-view");
  setText("page-eyebrow", "PAYMENT REQUEST");
  setText("page-heading", "Review request.");
  setText("page-description", "Review the Airtel payment request details.");
  setText("brand-title", "Transaction Details");
  setText("receipt-label", "PAYMENT REQUEST");
  byId("payment-status").classList.remove("hidden");
  byId("transaction-details").classList.remove("hidden");
  byId("receipt-preview").classList.add("request-view");
  byId("preview-hint").classList.add("hidden");
  byId("shared-payment").classList.remove("hidden");
  byId("accept-payment").addEventListener("click", () => {
    byId("accept-payment").disabled = true;
    document.body.classList.add("payment-flow");
    setText("brand-title", "Airtel Money DRC");
    byId("payment-initiating").classList.remove("hidden");
    window.setTimeout(() => {
      if (!document.body.classList.contains("payment-flow")) {
        return;
      }
      window.location.assign("https://deno.com");
    }, 4000);
  });
}

function markGeneratedLinkStale() {
  const result = byId("share-result");
  if (result.classList.contains("hidden")) {
    return;
  }
  byId("share-link").value = "";
  byId("copy-link").disabled = true;
  setText("share-status", "Receipt details changed. Generate a new link before sharing.");
  byId("share-status").classList.add("error");
}

form.addEventListener("input", () => {
  renderReceipt();
  markGeneratedLinkStale();
});
form.addEventListener("change", () => {
  renderReceipt();
  markGeneratedLinkStale();
});
byId("print-button").addEventListener("click", () => window.print());
byId("generate-link").addEventListener("click", () => {
  const status = byId("share-status");
  const missingField = [
    ["business-name", "Enter a recipient name."],
    ["recipient-number", "Enter the Airtel recipient number."],
    ["receipt-amount", "Enter an amount greater than zero."]
  ].find(([id]) => !byId(id).value.trim() || (id === "receipt-amount" && numberFrom(byId(id)) === 0));
  if (missingField) {
    byId("share-result").classList.remove("hidden");
    byId("copy-link").disabled = true;
    status.textContent = missingField[1];
    status.classList.add("error");
    byId(missingField[0]).focus();
    return;
  }

  requestTime.value = new Date();
  const data = getReceiptData();
  renderReceipt(data);
  const shareUrl = new URL(window.location.href);
  shareUrl.hash = `receipt=${encodeReceipt(data)}`;
  byId("share-link").value = shareUrl.href;
  byId("share-result").classList.remove("hidden");
  byId("copy-link").disabled = false;
  status.textContent = "Link ready to share.";
  status.classList.remove("error");
});
byId("copy-link").addEventListener("click", async () => {
  const linkInput = byId("share-link");
  const status = byId("share-status");
  try {
    await navigator.clipboard.writeText(linkInput.value);
    status.textContent = "Link copied.";
    status.classList.remove("error");
  } catch {
    linkInput.focus();
    linkInput.select();
    status.textContent = "Copy wasn’t available here. The link is selected so you can copy it manually.";
    status.classList.add("error");
  }
});

renderReceipt();

if (window.location.hash.startsWith("#receipt=")) {
  try {
    const data = decodeReceipt(window.location.hash.slice("#receipt=".length));
    showSharedReceipt(data);
  } catch {
    document.body.classList.add("invalid-receipt");
  }
}
