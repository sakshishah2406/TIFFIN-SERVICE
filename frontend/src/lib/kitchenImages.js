const PHOTOS = [
  "https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1505253758473-96b7015fcd40?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1596797038530-2c107229654b?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1567337710282-00832b415979?auto=format&fit=crop&w=1200&q=80",
  "https://images.unsplash.com/photo-1626132647523-66f5bf380027?auto=format&fit=crop&w=1200&q=80",
];

const BY_CUISINE = {
  "South Indian": [1, 6, 8],
  Maharashtrian: [0, 4, 7],
  Punjabi: [2, 5, 3],
  Gujarati: [0, 3, 10],
  Jain: [0, 10, 7],
  "North Indian": [2, 4, 5],
  Home: [0, 4, 9, 11],
};

function hashKey(value) {
  return String(value || "").split("").reduce((sum, char) => (sum * 33 + char.charCodeAt(0)) >>> 0, 7);
}

export function kitchenImage(provider, all = []) {
  if (provider?.imageUrl) return provider.imageUrl;
  if (all.length) {
    const sorted = [...all].sort((left, right) => String(left.id).localeCompare(String(right.id)));
    const index = Math.max(0, sorted.findIndex((row) => row.id === provider.id));
    return PHOTOS[index % PHOTOS.length];
  }
  const key = provider?.id || provider?.businessName || "kitchen";
  const hash = hashKey(key);
  const preferred = (BY_CUISINE[provider?.cuisine] || BY_CUISINE.Home)
    .map((index) => PHOTOS[index])
    .filter(Boolean);
  const pool = [...preferred, ...PHOTOS.filter((url) => !preferred.includes(url))];
  return pool[hash % pool.length];
}
