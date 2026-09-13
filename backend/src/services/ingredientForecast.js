const GROUPS = {
  rice: {
    label: "Rice",
    gramsPerServing: 120,
    keywords: ["rice", "biryani", "pulao", "khichdi", "jeera rice", "lemon rice", "sambar rice", "fried rice"],
  },
  dal: {
    label: "Dal",
    gramsPerServing: 40,
    keywords: ["dal", "sambar", "rasam", "chole", "rajma", "moong", "masoor", "kadhi", "dal tadka"],
  },
  roti: {
    label: "Rotis",
    piecesPerServing: 2,
    keywords: ["roti", "phulka", "paratha", "chapati", "chapathi", "naan", "thepla"],
  },
};

export function classifyMenuItem(item) {
  const text = String(item || "").toLowerCase();
  return Object.entries(GROUPS)
    .filter(([, group]) => group.keywords.some((word) => text.includes(word)))
    .map(([key]) => key);
}

export function forecastIngredients(deliveries, menusByKey) {
  const forecast = {
    rice: { servings: 0, grams: 0, items: {} },
    dal: { servings: 0, grams: 0, items: {} },
    roti: { servings: 0, pieces: 0, items: {} },
  };

  for (const delivery of deliveries) {
    if (["SKIPPED", "CANCELLED"].includes(delivery.status)) continue;
    const key = `${delivery.subscription?.providerId || delivery.subscription?.provider?.id}:${new Date(delivery.deliveryDate).toDateString()}:${delivery.mealType}`;
    const menu = menusByKey.get(key);
    const items = (menu?.items || []).map((item) => delivery.substitutedItems?.[item] || item);
    const hits = { rice: false, dal: false, roti: false };

    for (const item of items) {
      for (const group of classifyMenuItem(item)) {
        hits[group] = true;
        forecast[group].items[item] = (forecast[group].items[item] || 0) + 1;
      }
    }

    if (hits.rice) {
      forecast.rice.servings += 1;
      forecast.rice.grams += GROUPS.rice.gramsPerServing;
    }
    if (hits.dal) {
      forecast.dal.servings += 1;
      forecast.dal.grams += GROUPS.dal.gramsPerServing;
    }
    if (hits.roti) {
      forecast.roti.servings += 1;
      forecast.roti.pieces += GROUPS.roti.piecesPerServing;
    }
  }

  return {
    riceKg: Number((forecast.rice.grams / 1000).toFixed(2)),
    dalKg: Number((forecast.dal.grams / 1000).toFixed(2)),
    rotiPieces: forecast.roti.pieces,
    riceServings: forecast.rice.servings,
    dalServings: forecast.dal.servings,
    rotiServings: forecast.roti.servings,
    items: {
      rice: forecast.rice.items,
      dal: forecast.dal.items,
      roti: forecast.roti.items,
    },
  };
}

export function menuLookupKey(providerId, date, mealType) {
  return `${providerId}:${new Date(date).toDateString()}:${mealType}`;
}
