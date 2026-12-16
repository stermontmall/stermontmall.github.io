function digits(value) { return String(value ?? "").replace(/\D/g, "").slice(-9); }
function cleanPayCode(value) { return String(value ?? "").trim().replace(/\s+/g, "").toUpperCase(); }
function cleanNullable(value) { const result = String(value ?? "").trim(); return result || null; }
export function sameCheckoutOrder(order, request) {
  if (!order || !request) return false;
  const incomingItems = (request.p_items || []).map(item => ({ product_id: String(item.product_id), qty: Number(item.qty) }))
    .sort((a, b) => a.product_id.localeCompare(b.product_id) || a.qty - b.qty);
  const storedItems = (Array.isArray(order.items) ? order.items : []).filter(item => item && item.product_id != null)
    .map(item => ({ product_id: String(item.product_id), qty: Number(item.qty) }))
    .sort((a, b) => a.product_id.localeCompare(b.product_id) || a.qty - b.qty);
  return digits(order.phone) === digits(request.p_phone) &&
    cleanPayCode(order.pay_code) === cleanPayCode(request.p_pay_code) &&
    Number(order.pay_amount) === Number(request.p_pay_amount) &&
    String(order.customer_name ?? "").trim() === String(request.p_customer_name ?? "").trim() &&
    String(order.method ?? "") === String(request.p_method ?? "") &&
    cleanNullable(order.county) === cleanNullable(request.p_county) &&
    cleanNullable(order.address) === cleanNullable(request.p_address) &&
    cleanNullable(order.notes) === cleanNullable(request.p_notes) &&
    (String(order.email ?? "").trim().toLowerCase() || null) === (String(request.p_email ?? "").trim().toLowerCase() || null) &&
    (String(order.voucher_code ?? "").trim().toUpperCase() || null) === (String(request.p_voucher_code ?? "").trim().toUpperCase() || null) &&
    JSON.stringify(storedItems) === JSON.stringify(incomingItems);
}
