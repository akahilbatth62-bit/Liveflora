// We don't ship photos, so each product gets a generated illustration:
// a soft gradient (hue derived from the product id) plus an emoji for the
// category. If a product has a real imageUrl, that is shown instead.
const ICONS = {
  'indoor-plants': '🪴',
  'outdoor-plants': '🌳',
  succulents: '🌵',
  tools: '🧤',
  'soil-fertilizer': '🌱',
  pots: '🏺',
};

// Product-specific icons (checked first), matched by a word in the name.
const KEYWORDS = [
  ['monstera', '🌿'], ['pothos', '🍃'], ['lily', '🌸'], ['fig', '🌳'], ['maple', '🍁'],
  ['hydrangea', '💐'], ['lavender', '💜'], ['rosemary', '🌿'], ['jade', '🍀'], ['pearls', '📿'],
  ['shears', '✂️'], ['watering can', '💧'], ['mister', '💦'], ['gloves', '🧤'], ['trowel', '⛏️'],
  ['worm', '🪱'], ['food', '🧪'], ['hanging', '🧺'], ['ceramic', '🪴'],
];

export default function ProductImage({ product, size = 'md' }) {
  if (product.imageUrl) {
    return <img className={`product-img product-img-${size}`} src={product.imageUrl} alt={product.name} />;
  }
  const slug = product.category?.slug;
  const lower = product.name.toLowerCase();
  const icon = KEYWORDS.find(([word]) => lower.includes(word))?.[1] ?? ICONS[slug] ?? '🌿';
  const hue = 90 + ((product.id * 37) % 70); // greens through teals
  return (
    <div
      className={`product-img product-img-${size}`}
      role="img"
      aria-label={product.name}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 45% 88%), hsl(${hue + 20} 40% 72%))` }}
    >
      <span className="product-img-icon">{icon}</span>
    </div>
  );
}
