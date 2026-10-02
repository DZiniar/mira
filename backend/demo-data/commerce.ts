import {
  addMinutes,
  clampTimestamp,
  closeDatabase,
  pick,
  randomInt,
  timestampDaysAgo,
  LOCATIONS,
  USER_COUNT,
  createRng,
  dateDaysAgo,
  openFreshDatabase,
  randomPerson,
  tableCounts,
  uniqueEmail,
  weighted,
} from './common'

const SCHEMA = `
  CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    country TEXT NOT NULL,
    city TEXT NOT NULL,
    signup_date TEXT NOT NULL,
    segment TEXT NOT NULL
      CHECK (segment IN ('new', 'active', 'vip', 'churned')),
    marketing_opt_in INTEGER NOT NULL CHECK (marketing_opt_in IN (0, 1)),
    lifetime_value_cents INTEGER NOT NULL DEFAULT 0
  );

  CREATE INDEX users_segment ON users (segment);

  CREATE TABLE products (
    id INTEGER PRIMARY KEY,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price_cents INTEGER NOT NULL,
    stock INTEGER NOT NULL,
    rating REAL NOT NULL DEFAULT 0
  );

  CREATE INDEX products_category ON products (category);

  CREATE TABLE orders (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    status TEXT NOT NULL
      CHECK (status IN ('paid', 'shipped', 'delivered', 'refunded', 'cancelled')),
    channel TEXT NOT NULL CHECK (channel IN ('web', 'mobile', 'store')),
    total_cents INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX orders_user_created ON orders (user_id, created_at);
  CREATE INDEX orders_created ON orders (created_at);
  CREATE INDEX orders_status ON orders (status);

  CREATE TABLE order_items (
    id INTEGER PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products (id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price_cents INTEGER NOT NULL
  );

  CREATE INDEX order_items_order ON order_items (order_id);
  CREATE INDEX order_items_product ON order_items (product_id);

  CREATE TABLE reviews (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    product_id INTEGER NOT NULL REFERENCES products (id),
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE INDEX reviews_product ON reviews (product_id);
`

type ProductSeed = {
  name: string
  category: string
  priceCents: number
}

const CATALOG: ProductSeed[] = [
  { name: 'Airwave Headphones', category: 'Audio', priceCents: 12900 },
  { name: 'Bassline Earbuds', category: 'Audio', priceCents: 7900 },
  { name: 'Studio Monitor Pair', category: 'Audio', priceCents: 34900 },
  { name: 'Pocket Speaker Mini', category: 'Audio', priceCents: 5900 },
  { name: 'Vinyl Revival Player', category: 'Audio', priceCents: 21900 },
  { name: 'Podcast Microphone', category: 'Audio', priceCents: 14900 },
  { name: 'Travel Soundbar', category: 'Audio', priceCents: 18900 },
  { name: 'Quiet Desk Headset', category: 'Audio', priceCents: 9900 },
  { name: 'Brewline Kettle', category: 'Kitchen', priceCents: 6900 },
  { name: 'Copper Pour-Over Set', category: 'Kitchen', priceCents: 4900 },
  { name: 'Everyday Chef Knife', category: 'Kitchen', priceCents: 8900 },
  { name: 'Glass Storage Jars', category: 'Kitchen', priceCents: 3900 },
  { name: 'Sourdough Starter Kit', category: 'Kitchen', priceCents: 2900 },
  { name: 'Cast Iron Skillet', category: 'Kitchen', priceCents: 5900 },
  { name: 'Compact Rice Cooker', category: 'Kitchen', priceCents: 9900 },
  { name: 'Walnut Cutting Board', category: 'Kitchen', priceCents: 4500 },
  { name: 'Trail Daypack 22L', category: 'Outdoor', priceCents: 8900 },
  { name: 'Summit Rain Shell', category: 'Outdoor', priceCents: 15900 },
  { name: 'Camp Lantern', category: 'Outdoor', priceCents: 3900 },
  { name: 'Insulated Bottle 750ml', category: 'Outdoor', priceCents: 3200 },
  { name: 'Quick-Dry Travel Towel', category: 'Outdoor', priceCents: 2400 },
  { name: 'Two-Person Tent', category: 'Outdoor', priceCents: 23900 },
  { name: 'Trekking Poles', category: 'Outdoor', priceCents: 6900 },
  { name: 'Packable Picnic Blanket', category: 'Outdoor', priceCents: 4900 },
  { name: 'Focus Desk Lamp', category: 'Office', priceCents: 7400 },
  { name: 'Ergo Laptop Stand', category: 'Office', priceCents: 5900 },
  { name: 'Noise-Free Keyboard', category: 'Office', priceCents: 11900 },
  { name: 'Precision Mouse', category: 'Office', priceCents: 6900 },
  { name: 'Cable Organizer Set', category: 'Office', priceCents: 1900 },
  { name: 'Weekly Planner Pad', category: 'Office', priceCents: 1400 },
  { name: 'Monitor Light Bar', category: 'Office', priceCents: 8900 },
  { name: 'Standing Desk Mat', category: 'Office', priceCents: 7900 },
  { name: 'Flow Yoga Mat', category: 'Fitness', priceCents: 4900 },
  { name: 'Adjustable Dumbbell', category: 'Fitness', priceCents: 12900 },
  { name: 'Resistance Band Set', category: 'Fitness', priceCents: 2900 },
  { name: 'Foam Roller', category: 'Fitness', priceCents: 3400 },
  { name: 'Jump Rope Pro', category: 'Fitness', priceCents: 2200 },
  { name: 'Training Timer', category: 'Fitness', priceCents: 3900 },
  { name: 'Weighted Vest 10kg', category: 'Fitness', priceCents: 9900 },
  { name: 'Recovery Massage Ball', category: 'Fitness', priceCents: 1800 },
  { name: 'Linen Throw Blanket', category: 'Home', priceCents: 6900 },
  { name: 'Ceramic Vase', category: 'Home', priceCents: 4200 },
  { name: 'Cedar Candle', category: 'Home', priceCents: 2600 },
  { name: 'Woven Storage Basket', category: 'Home', priceCents: 3800 },
  { name: 'Cork Side Table', category: 'Home', priceCents: 14900 },
  { name: 'Reading Pillow', category: 'Home', priceCents: 5400 },
  { name: 'Wall Clock Silent', category: 'Home', priceCents: 4900 },
  { name: 'Plant Pot Trio', category: 'Home', priceCents: 3300 },
]

const REVIEW_TITLES = [
  'Exactly what I needed',
  'Solid everyday pick',
  'Better than expected',
  'Good value',
  'Would buy again',
  'Nice finish',
  'Works well',
  'A small upgrade',
  'Mixed feelings',
  'Not for me',
]

const REVIEW_BODIES = [
  'Arrived quickly and matched the description. Been using it daily for a few weeks.',
  'Quality feels better than the price suggests. Packaging was simple and recyclable.',
  'Does the job without fuss. I would have liked one more colour option.',
  'Bought one for home and then a second as a gift. Both work great.',
  'The size is right for a small apartment. Easy to store when not in use.',
  'Comfortable and well made. The instructions could be clearer.',
  'Fine for occasional use, though I expected a slightly sturdier build.',
  'The finish is lovely and it looks more expensive than it was.',
  'Shipping took a little longer than promised, but the product is good.',
  'Stopped using it after a month. Support was helpful with the return.',
]

type OrderStatus = 'paid' | 'shipped' | 'delivered' | 'refunded' | 'cancelled'

function orderStatus(rng: () => number, daysAgo: number): OrderStatus {
  if (daysAgo < 7) {
    return weighted(rng, [
      ['paid', 45],
      ['shipped', 55],
    ])
  }
  if (daysAgo < 30) {
    return weighted(rng, [
      ['shipped', 30],
      ['delivered', 60],
      ['cancelled', 10],
    ])
  }
  return weighted(rng, [
    ['delivered', 82],
    ['refunded', 10],
    ['cancelled', 8],
  ])
}

/** Demo store: customers, catalog, orders, reviews. */
export function seedCommerceDatabase(file: string): Record<string, number> {
  const db = openFreshDatabase(file)
  db.exec(SCHEMA)

  const rng = createRng(41_001)
  const emails = new Set<string>()
  const products = db.prepare(
    'INSERT INTO products (sku, name, category, price_cents, stock, rating) VALUES (?, ?, ?, ?, ?, 0)',
  )
  const insertUser = db.prepare(
    `INSERT INTO users
      (email, full_name, country, city, signup_date, segment, marketing_opt_in)
     VALUES (?, ?, ?, ?, ?, 'new', ?)`,
  )
  const insertOrder = db.prepare(
    'INSERT INTO orders (user_id, status, channel, total_cents, created_at) VALUES (?, ?, ?, ?, ?)',
  )
  const insertItem = db.prepare(
    'INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents) VALUES (?, ?, ?, ?)',
  )
  const insertReview = db.prepare(
    'INSERT INTO reviews (user_id, product_id, rating, title, body, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  )
  const updateUser = db.prepare(
    'UPDATE users SET segment = ?, lifetime_value_cents = ? WHERE id = ?',
  )
  const updateOrderTotal = db.prepare(
    'UPDATE orders SET total_cents = ? WHERE id = ?',
  )
  const updateRating = db.prepare('UPDATE products SET rating = ? WHERE id = ?')

  const seed = db.transaction(() => {
    CATALOG.forEach((product, index) => {
      products.run(
        `SKU-${String(index + 1).padStart(3, '0')}`,
        product.name,
        product.category,
        product.priceCents,
        randomInt(rng, 5, 240),
      )
    })

    const productRows = db
      .prepare('SELECT id, price_cents FROM products')
      .all() as Array<{ id: number; price_cents: number }>

    const signupDays: number[] = []
    for (let index = 0; index < USER_COUNT; index += 1) {
      const person = randomPerson(rng)
      const location = pick(rng, LOCATIONS)
      const daysAgo = randomInt(rng, 0, 730)
      signupDays.push(daysAgo)
      insertUser.run(
        uniqueEmail(person.firstName, person.lastName, emails),
        person.fullName,
        location.country,
        location.city,
        dateDaysAgo(daysAgo),
        rng() < 0.55 ? 1 : 0,
      )
    }

    const deliveredItems: Array<{
      userId: number
      productId: number
      createdAt: string
    }> = []

    for (let userId = 1; userId <= USER_COUNT; userId += 1) {
      const orderCount = weighted(rng, [
        [0, 6],
        [1, 10],
        [2, 17],
        [3, 21],
        [4, 19],
        [5, 14],
        [6, 9],
        [7, 4],
      ])
      let lifetimeValue = 0
      let lastOrderDaysAgo: number | null = null

      for (let orderIndex = 0; orderIndex < orderCount; orderIndex += 1) {
        const daysAgo = randomInt(rng, 0, signupDays[userId - 1])
        const status = orderStatus(rng, daysAgo)
        const createdAt = timestampDaysAgo(
          daysAgo,
          daysAgo === signupDays[userId - 1] ? 0 : randomInt(rng, 0, 1_439),
        )
        const itemCount = weighted(rng, [
          [1, 50],
          [2, 35],
          [3, 15],
        ])
        const chosen = new Set<number>()
        let totalCents = 0
        const orderId = Number(
          insertOrder.run(
            userId,
            status,
            pick(rng, ['web', 'web', 'web', 'mobile', 'mobile', 'store']),
            0,
            createdAt,
          ).lastInsertRowid,
        )

        for (let itemIndex = 0; itemIndex < itemCount; itemIndex += 1) {
          let product = pick(rng, productRows)
          while (chosen.has(product.id)) product = pick(rng, productRows)
          chosen.add(product.id)

          const quantity = weighted(rng, [
            [1, 65],
            [2, 25],
            [3, 10],
          ])
          const unitPriceCents =
            rng() < 0.18
              ? Math.round(product.price_cents * 0.9)
              : product.price_cents
          totalCents += unitPriceCents * quantity
          insertItem.run(orderId, product.id, quantity, unitPriceCents)
          if (status === 'delivered') {
            deliveredItems.push({
              userId,
              productId: product.id,
              createdAt,
            })
          }
        }

        updateOrderTotal.run(totalCents, orderId)

        if (status !== 'refunded' && status !== 'cancelled') {
          lifetimeValue += totalCents
        }
        if (lastOrderDaysAgo === null || daysAgo < lastOrderDaysAgo) {
          lastOrderDaysAgo = daysAgo
        }
      }

      let segment: 'new' | 'active' | 'vip' | 'churned'
      if (signupDays[userId - 1] <= 30) {
        segment = 'new'
      } else if (lifetimeValue >= 100_000) {
        segment = 'vip'
      } else if (lastOrderDaysAgo === null || lastOrderDaysAgo > 180) {
        segment = 'churned'
      } else {
        segment = 'active'
      }
      updateUser.run(segment, lifetimeValue, userId)
    }

    // Reviews come from delivered orders, so every review has a purchase
    // behind it and lands after the customer signed up.
    const reviewTotals = new Map<number, { sum: number; count: number }>()
    const reviewed = new Set<string>()
    for (const item of deliveredItems) {
      if (rng() >= 0.3) continue
      const key = `${item.userId}:${item.productId}`
      if (reviewed.has(key)) continue
      reviewed.add(key)

      const rating = weighted(rng, [
        [5, 45],
        [4, 30],
        [3, 14],
        [2, 7],
        [1, 4],
      ])
      insertReview.run(
        item.userId,
        item.productId,
        rating,
        pick(rng, REVIEW_TITLES),
        pick(rng, REVIEW_BODIES),
        clampTimestamp(
          addMinutes(item.createdAt, randomInt(rng, 1_440, 30 * 24 * 60)),
        ),
      )
      const total = reviewTotals.get(item.productId) ?? { sum: 0, count: 0 }
      total.sum += rating
      total.count += 1
      reviewTotals.set(item.productId, total)
    }

    for (const [productId, total] of reviewTotals) {
      updateRating.run(
        Math.round((total.sum / total.count) * 10) / 10,
        productId,
      )
    }
  })

  seed()
  const counts = tableCounts(db)
  closeDatabase(db)
  return counts
}
