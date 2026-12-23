export function isArrivalPaymentDue(booking, now = Date.now()) {
  const { status, checkOut, payment } = booking;

  return (
    ["pending", "confirmed"].includes(status) &&
    new Date(checkOut).getTime() > now &&
    (payment?.status ?? "pending") === "pending" &&
    (payment?.paymentMethod ?? "pay_on_arrival") === "pay_on_arrival"
  );
}
