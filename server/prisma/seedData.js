// Realistic demo data for the store. Prices are in cents.

const categories = [
  { name: 'Indoor Plants', slug: 'indoor-plants', isPlant: true, description: 'Leafy friends that thrive inside your home.' },
  { name: 'Outdoor Plants', slug: 'outdoor-plants', isPlant: true, description: 'Hardy plants for gardens, patios and balconies.' },
  { name: 'Succulents', slug: 'succulents', isPlant: true, description: 'Low-water plants that love bright light.' },
  { name: 'Tools', slug: 'tools', isPlant: false, description: 'Quality tools for every gardener.' },
  { name: 'Soil & Fertilizer', slug: 'soil-fertilizer', isPlant: false, description: 'Healthy roots start with healthy soil.' },
  { name: 'Pots', slug: 'pots', isPlant: false, description: 'Planters to show off your plants in style.' },
];

// [name, categorySlug, priceCents, stock, careLevel, sunlight, watering, description]
const products = [
  // Indoor plants
  ['Monstera Deliciosa', 'indoor-plants', 4999, 25, 'EASY', 'Bright, indirect light', 'Every 1-2 weeks', 'The iconic Swiss cheese plant with dramatic split leaves. Grows fast and makes a bold statement in any room.'],
  ['Snake Plant', 'indoor-plants', 2999, 40, 'EASY', 'Low to bright indirect light', 'Every 2-3 weeks', 'Nearly indestructible and an excellent air purifier. Perfect for beginners and forgetful waterers.'],
  ['Fiddle Leaf Fig', 'indoor-plants', 6999, 0, 'EXPERT', 'Bright, indirect light', 'Weekly, when top inch is dry', 'A designer favourite with large violin-shaped leaves. Dislikes being moved and needs consistent care.'],
  ['Golden Pothos', 'indoor-plants', 1999, 50, 'EASY', 'Low to medium indirect light', 'Every 1-2 weeks', 'A trailing vine with heart-shaped, gold-splashed leaves. Looks great on shelves or in hanging baskets.'],
  ['ZZ Plant', 'indoor-plants', 3499, 30, 'EASY', 'Low to bright indirect light', 'Every 2-3 weeks', 'Glossy, waxy leaves that tolerate low light and neglect. Ideal for offices.'],
  ['Peace Lily', 'indoor-plants', 2799, 18, 'MODERATE', 'Medium indirect light', 'Weekly, keep soil moist', 'Elegant white blooms and deep green leaves. Droops dramatically when thirsty, then perks right back up.'],
  ['Calathea Orbifolia', 'indoor-plants', 4499, 3, 'EXPERT', 'Medium indirect light', 'Keep evenly moist; use filtered water', 'Stunning round leaves striped in silver-green. Loves humidity and rewards attentive plant parents.'],
  ['Rubber Plant', 'indoor-plants', 3999, 15, 'MODERATE', 'Bright, indirect light', 'Every 1-2 weeks', 'Bold burgundy-green leaves on an upright stem. Grows into a striking indoor tree.'],
  // Outdoor plants
  ['English Lavender', 'outdoor-plants', 1499, 35, 'EASY', 'Full sun', 'Weekly; drought tolerant once established', 'Fragrant purple spikes that attract bees and butterflies. Perfect for borders and pots.'],
  ['Japanese Maple', 'outdoor-plants', 8999, 6, 'MODERATE', 'Partial shade', 'Twice weekly in summer', 'Graceful tree with delicate red foliage that glows in autumn. A centrepiece for any garden.'],
  ['Bigleaf Hydrangea', 'outdoor-plants', 3299, 20, 'MODERATE', 'Morning sun, afternoon shade', 'Keep soil moist', 'Huge mophead flowers in blue or pink depending on soil acidity.'],
  ['Rosemary', 'outdoor-plants', 1299, 45, 'EASY', 'Full sun', 'Every 1-2 weeks', 'Aromatic evergreen herb for the kitchen garden. Thrives in sunny, well-drained spots.'],
  ['Boxwood Shrub', 'outdoor-plants', 2499, 22, 'EASY', 'Full sun to partial shade', 'Weekly', 'Classic evergreen shrub for hedges and topiary. Dense, compact and easy to shape.'],
  // Succulents
  ['Echeveria Elegans', 'succulents', 899, 60, 'EASY', 'Full sun to bright light', 'Every 2-3 weeks', 'A pastel blue-green rosette that looks like a stone flower. Great for windowsills.'],
  ['Aloe Vera', 'succulents', 1299, 38, 'EASY', 'Bright, direct light', 'Every 3 weeks', 'Useful and beautiful: the gel soothes minor burns. Very forgiving of neglect.'],
  ['Jade Plant', 'succulents', 1699, 27, 'EASY', 'Bright light, some direct sun', 'Every 2-3 weeks', 'Thick, glossy leaves on woody stems. A traditional symbol of good luck.'],
  ['String of Pearls', 'succulents', 1899, 2, 'MODERATE', 'Bright, indirect light', 'Every 2 weeks', 'Cascading strands of bead-like leaves. Stunning in a hanging planter.'],
  ['Zebra Haworthia', 'succulents', 999, 44, 'EASY', 'Bright, indirect light', 'Every 2-3 weeks', 'Compact rosettes with striking white stripes. Happy on a desk.'],
  ['Golden Barrel Cactus', 'succulents', 2299, 12, 'EASY', 'Full sun', 'Monthly', 'A sculptural globe covered in golden spines. Extremely drought tolerant.'],
  // Tools
  ['Bypass Pruning Shears', 'tools', 2499, 30, null, null, null, 'Sharp carbon-steel blades with a safety lock for clean cuts on stems up to 2 cm.'],
  ['Stainless Hand Trowel', 'tools', 1599, 40, null, null, null, 'Rust-proof trowel with depth markings and an ergonomic ash-wood handle.'],
  ['Brass Watering Can 1.5L', 'tools', 3499, 14, null, null, null, 'Long spout for precise watering of indoor plants. Looks beautiful on display.'],
  ['Bamboo Gardening Gloves', 'tools', 1199, 55, null, null, null, 'Breathable, thorn-resistant gloves with grippy palms. One size fits most.'],
  ['Glass Plant Mister', 'tools', 1399, 4, null, null, null, 'Fine mist sprayer to raise humidity for tropical plants.'],
  // Soil & fertilizer
  ['Premium Potting Mix 10L', 'soil-fertilizer', 1499, 70, null, null, null, 'Peat-free blend with coco coir and perlite for healthy, well-aerated roots.'],
  ['Cactus & Succulent Mix 5L', 'soil-fertilizer', 1099, 48, null, null, null, 'Fast-draining gritty mix that prevents root rot.'],
  ['Liquid Plant Food 500ml', 'soil-fertilizer', 1299, 65, null, null, null, 'Balanced NPK fertilizer for houseplants. Add to water every two weeks in spring and summer.'],
  ['Organic Worm Castings 2kg', 'soil-fertilizer', 1799, 25, null, null, null, 'Gentle, slow-release organic nutrition that will not burn roots.'],
  // Pots
  ['Terracotta Pot 15cm', 'pots', 899, 80, null, null, null, 'Classic breathable clay pot with drainage hole and saucer.'],
  ['Matte White Ceramic Planter', 'pots', 2999, 20, null, null, null, 'Minimalist 20 cm planter with a removable drainage plug.'],
  ['Self-Watering Pot', 'pots', 2499, 16, null, null, null, 'Built-in reservoir keeps soil moist for up to two weeks. Ideal for holidays.'],
  ['Macrame Hanging Planter', 'pots', 1999, 5, null, null, null, 'Handwoven cotton hanger that fits pots up to 18 cm.'],
];

const users = [
  { name: 'Store Admin', email: 'admin@liveflora.com', password: 'Admin123!', role: 'ADMIN' },
  {
    name: 'Jane Gardener',
    email: 'jane@example.com',
    password: 'Customer123!',
    role: 'CUSTOMER',
    phone: '555-0101',
    addressLine1: '12 Fern Street',
    city: 'Portland',
    state: 'OR',
    postalCode: '97201',
    country: 'United States',
  },
  { name: 'Sam Greenthumb', email: 'sam@example.com', password: 'Customer123!', role: 'CUSTOMER' },
];

// Historical orders: [customerEmail, status, [[productName, qty], ...], daysAgo]
const orders = [
  ['jane@example.com', 'DELIVERED', [['Monstera Deliciosa', 1], ['Terracotta Pot 15cm', 2]], 20],
  ['jane@example.com', 'SHIPPED', [['Snake Plant', 2], ['Premium Potting Mix 10L', 1]], 6],
  ['jane@example.com', 'PLACED', [['Echeveria Elegans', 3]], 1],
  ['sam@example.com', 'PROCESSING', [['Japanese Maple', 1], ['Bypass Pruning Shears', 1]], 3],
  ['sam@example.com', 'CANCELLED', [['Golden Pothos', 1]], 10],
];

module.exports = { categories, products, users, orders };
