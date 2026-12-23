module.exports = (price, checkIn, checkOut) => {
  const nights = Math.ceil((new Date(checkOut) - new Date(checkIn)) / 86400000);
  const basePrice = price * nights;
  const cleaningFee = 500;
  const serviceFee = Math.round(basePrice * 0.14);
  const taxes = Math.round(basePrice * 0.12);
  return {
    nights,
    totalPrice: basePrice + cleaningFee + serviceFee + taxes,
    priceBreakdown: { basePrice, cleaningFee, serviceFee, taxes, discounts: 0 },
  };
};
