export function computeClientTierState(item) {
  if (!item) {
    return { hasPriceTiers: false, tiers: [], currentTier: null, nextTier: null };
  }
  const rawTiers = Array.isArray(item.price_tiers) && item.price_tiers.length > 0 ? item.price_tiers : null;
  const slotQuantity = Math.max(0, Number(item.slot_quantity || item.flash_slot_quantity || 0));
  const soldQuantity = Math.max(0, Number(item.sold_quantity || item.flash_sold_quantity || 0));
  const fallbackPrice = Number(item.promo_price || item.price || 0);

  const sourceTiers = rawTiers || [
    {
      tier_index: 1,
      label: "Giá Flash Sale",
      quantity: slotQuantity || 100,
      price: fallbackPrice,
    },
  ];

  let remainingSold = soldQuantity;
  const tiers = sourceTiers.map((tier, idx) => {
    const quantity = Math.max(0, Number(tier.quantity || 0));
    const price = Number(tier.price || fallbackPrice);
    const soldInTier =
      tier.sold_in_tier !== undefined && tier.remaining_in_tier !== undefined && !item._overrideSold
        ? Number(tier.sold_in_tier)
        : Math.min(quantity, remainingSold);
    const remainingInTier =
      tier.sold_in_tier !== undefined && tier.remaining_in_tier !== undefined && !item._overrideSold
        ? Number(tier.remaining_in_tier)
        : Math.max(0, quantity - soldInTier);
    remainingSold = Math.max(0, remainingSold - Math.min(quantity, remainingSold));
    return {
      tier_index: Number(tier.tier_index || idx + 1),
      label: tier.label || `Bậc ${idx + 1}`,
      quantity,
      price,
      sold_in_tier: soldInTier,
      remaining_in_tier: remainingInTier,
    };
  });

  const currentIdx = tiers.findIndex((t) => t.remaining_in_tier > 0);
  const currentTier = currentIdx >= 0 ? tiers[currentIdx] : tiers[tiers.length - 1] || null;
  const nextTier = currentIdx >= 0 && currentIdx + 1 < tiers.length ? tiers[currentIdx + 1] : null;

  return {
    hasPriceTiers: Boolean(rawTiers && rawTiers.length > 1),
    tiers,
    currentTier,
    nextTier,
  };
}

export function calculateClientTierQuote(item, adultsCount = 1, childrenCount = 0) {
  const adults = Math.max(1, Number(adultsCount || 1));
  const children = Math.max(0, Number(childrenCount || 0));
  const people = adults + children;
  if (!item?.campaign_item_id) {
    const unit = Number(item?.promo_price || item?.price || 0);
    const grandTotal = adults * unit + Math.floor(children * unit * 0.7);
    return {
      grandTotal,
      effectiveUnitPrice: unit,
      breakdown: [],
      crossedTiers: false,
      currentTier: null,
      nextTier: null,
      hasPriceTiers: false,
      insufficientSlots: false,
    };
  }

  const state = computeClientTierState(item);
  if (!state.hasPriceTiers) {
    const unit = Number(state.currentTier?.price || item.promo_price || 0);
    const grandTotal = adults * unit + Math.floor(children * unit * 0.7);
    return {
      grandTotal,
      effectiveUnitPrice:
        children === 0 ? unit : Math.round(grandTotal / people),
      breakdown: [
        {
          tier_index: 1,
          label: state.currentTier?.label || "Giá Flash Sale",
          quantity: people,
          adults_count: adults,
          children_count: children,
          unit_price: unit,
          subtotal: grandTotal,
        },
      ],
      crossedTiers: false,
      currentTier: state.currentTier,
      nextTier: state.nextTier,
      hasPriceTiers: false,
      insufficientSlots: false,
    };
  }

  let adultsLeft = adults;
  let childrenLeft = children;
  let grandTotal = 0;
  const breakdown = [];

  for (const tier of state.tiers) {
    if (adultsLeft <= 0 && childrenLeft <= 0) break;
    let avail = Math.max(0, Number(tier.remaining_in_tier || 0));
    if (avail <= 0) continue;

    const adultsHere = Math.min(avail, adultsLeft);
    avail -= adultsHere;
    adultsLeft -= adultsHere;

    const childrenHere = Math.min(avail, childrenLeft);
    avail -= childrenHere;
    childrenLeft -= childrenHere;

    const qtyHere = adultsHere + childrenHere;
    if (qtyHere > 0) {
      const tierPrice = Number(tier.price);
      const subtotal = adultsHere * tierPrice + Math.floor(childrenHere * tierPrice * 0.7);
      grandTotal += subtotal;
      breakdown.push({
        tier_index: tier.tier_index,
        label: tier.label,
        quantity: qtyHere,
        adults_count: adultsHere,
        children_count: childrenHere,
        unit_price: tierPrice,
        subtotal,
      });
    }
  }

  const left = adultsLeft + childrenLeft;
  const insufficientSlots = left > 0;
  if (insufficientSlots) {
    const fallbackPrice = Number(state.tiers[state.tiers.length - 1]?.price || item.promo_price || 0);
    grandTotal += adultsLeft * fallbackPrice + Math.floor(childrenLeft * fallbackPrice * 0.7);
  }

  return {
    grandTotal,
    effectiveUnitPrice:
      breakdown.length === 1 && children === 0
        ? breakdown[0].unit_price
        : Math.round(grandTotal / people),
    breakdown,
    crossedTiers: breakdown.length > 1,
    currentTier: state.currentTier,
    nextTier: state.nextTier,
    hasPriceTiers: true,
    insufficientSlots,
  };
}
