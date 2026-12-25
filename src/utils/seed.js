const bcrypt = require('bcryptjs');
const { ADMIN_EMAIL, ADMIN_PASSWORD } = require('../config');
const { recalculateFoodRating } = require('./helpers');

function seedDatabase(db) {
  // Always ensure admin@gmail.com exists
  const existingAdmin = db.get('SELECT id FROM users WHERE lower(email) = lower(?)', [ADMIN_EMAIL]);
  if (!existingAdmin) {
    const adminHash = bcrypt.hashSync(ADMIN_PASSWORD, 10);
    db.run(
      `INSERT INTO users (name, email, phone, password_hash, role, address, city, pincode, is_verified, is_active)
       VALUES (?, ?, ?, ?, 'admin', ?, ?, ?, 1, 1)`,
      ['Taste Hub Admin', ADMIN_EMAIL, '+91 98765 00001', adminHash, '42 Culinary Boulevard, Indiranagar', 'Bengaluru', '560038']
    );
  }

  // Skip re-seeding catalog if categories already exist
  const catCount = db.get('SELECT COUNT(*) AS cnt FROM categories');
  if (catCount && catCount.cnt > 0) return;

  // Demo Customer Account
  const custHash = bcrypt.hashSync('Taste@123', 10);
  const custRes = db.run(
    `INSERT INTO users (name, email, phone, password_hash, role, address, city, pincode, is_verified, is_active)
     VALUES (?, ?, ?, ?, 'customer', ?, ?, ?, 1, 1)`,
    ['Aarav Sharma', 'aarav@example.com', '+91 98201 44512', custHash, '18 Maple Residency, 12th Main Road', 'Bengaluru', '560038']
  );
  const customerId = custRes.lastInsertRowid;

  const cust2Hash = bcrypt.hashSync('Taste@123', 10);
  const cust2Res = db.run(
    `INSERT INTO users (name, email, phone, password_hash, role, address, city, pincode, is_verified, is_active)
     VALUES (?, ?, ?, ?, 'customer', ?, ?, ?, 1, 1)`,
    ['Priya Nair', 'priya@example.com', '+91 99012 78231', cust2Hash, '7B Courtyard Greens, Koramangala', 'Bengaluru', '560034']
  );
  const customer2Id = cust2Res.lastInsertRowid;

  // Categories (6)
  const categories = [
    { name: 'Wood-Fired Pizza', slug: 'wood-fired-pizza', description: 'Blistered Neapolitan crusts with San Marzano sauce and fresh mozzarella.', image_url: '/images/food-pizza.jpg', sort_order: 1 },
    { name: 'Artisan Burgers', slug: 'artisan-burgers', description: 'Smash-seared patties on toasted golden brioche with house sauces.', image_url: '/images/food-burger.jpg', sort_order: 2 },
    { name: 'Signature Biryani', slug: 'signature-biryani', description: 'Slow-cooked saffron dum biryani layered with fragrant whole spices.', image_url: '/images/hero-spread.jpg', sort_order: 3 },
    { name: 'Handcrafted Pasta', slug: 'handcrafted-pasta', description: 'Silky slow-simmered sauces tossed with bronze-die artisan pasta.', image_url: '/images/food-pizza.jpg', sort_order: 4 },
    { name: 'Decadent Desserts', slug: 'decadent-desserts', description: 'Warm molten bakes, artisanal gelatos, and handcrafted pastries.', image_url: '/images/food-dessert.jpg', sort_order: 5 },
    { name: 'Craft Beverages', slug: 'craft-beverages', description: 'Botanical coolers, cold-pressed elixirs, and specialty espresso tonics.', image_url: '/images/hero-spread.jpg', sort_order: 6 }
  ];

  const catIds = {};
  for (const c of categories) {
    const r = db.run(
      'INSERT INTO categories (name, slug, description, image_url, sort_order) VALUES (?, ?, ?, ?, ?)',
      [c.name, c.slug, c.description, c.image_url, c.sort_order]
    );
    catIds[c.slug] = r.lastInsertRowid;
  }

  // Food Items (18 rich items with local guaranteed images)
  const foods = [
    {
      cat: 'wood-fired-pizza',
      name: 'Burrata Margherita Pizza',
      slug: 'burrata-margherita-pizza',
      description: 'Charred 48-hour fermented sourdough crust topped with San Marzano tomato sauce, torn creamy burrata, fresh sweet basil, and extra-virgin olive oil.',
      ingredients: 'Sourdough flour, San Marzano tomatoes, fresh burrata, sweet basil, cold-pressed olive oil, sea salt',
      price: 449, compare_price: 529, image_url: '/images/food-pizza.jpg',
      is_veg: 1, spice_level: 'Mild', prep_time_mins: 18, calories: 740, is_featured: 1
    },
    {
      cat: 'wood-fired-pizza',
      name: 'Smoked Pepperoni & Hot Honey',
      slug: 'smoked-pepperoni-hot-honey',
      description: 'Crispy cupped pepperoni over melted fior di latte, wild oregano, and a glossy drizzle of chili-infused raw blossom honey.',
      ingredients: 'Artisan crust, mozzarella fior di latte, smoked pepperoni, wildflower hot honey, chili flakes',
      price: 569, compare_price: 649, image_url: '/images/food-pizza.jpg',
      is_veg: 0, spice_level: 'Medium', prep_time_mins: 20, calories: 890, is_featured: 1
    },
    {
      cat: 'wood-fired-pizza',
      name: 'Wild Truffle Mushroom Pizza',
      slug: 'wild-truffle-mushroom-pizza',
      description: 'Roasted portobello and shiitake mushrooms finished with white truffle oil, thyme crema, and aged Parmigiano-Reggiano shavings.',
      ingredients: 'Shiitake, portobello, truffle cream, parmesan, roasted garlic, fresh thyme',
      price: 529, compare_price: 599, image_url: '/images/food-pizza.jpg',
      is_veg: 1, spice_level: 'None', prep_time_mins: 19, calories: 780, is_featured: 0
    },
    {
      cat: 'artisan-burgers',
      name: 'Smoked Truffle Smash Burger',
      slug: 'smoked-truffle-smash-burger',
      description: 'Double crisp-edged patty smashed with aged cheddar, caramelized shallots, house pickles, and speckled black truffle aioli on toasted brioche.',
      ingredients: 'Brioche bun, double smash patty, aged cheddar, caramelized onions, truffle aioli, crisp fries',
      price: 389, compare_price: 449, image_url: '/images/food-burger.jpg',
      is_veg: 0, spice_level: 'Mild', prep_time_mins: 16, calories: 820, is_featured: 1
    },
    {
      cat: 'artisan-burgers',
      name: 'Crispy Paneer Peri-Peri Burger',
      slug: 'crispy-paneer-peri-peri-burger',
      description: 'Golden herb-crusted malai paneer slab glazed with smoky peri-peri emulsion, crunchy slaw, and jalapeño relish in a buttered brioche bun.',
      ingredients: 'Fresh malai paneer, panko crust, peri-peri sauce, purple cabbage slaw, jalapeños, brioche',
      price: 329, compare_price: 379, image_url: '/images/food-burger.jpg',
      is_veg: 1, spice_level: 'Hot', prep_time_mins: 15, calories: 710, is_featured: 1
    },
    {
      cat: 'artisan-burgers',
      name: 'Portobello Swiss Melt Burger',
      slug: 'portobello-swiss-melt-burger',
      description: 'Balsamic-roasted whole portobello cap layered with nutty melted Swiss cheese, garlic herb mayo, peppery arugula, and pickled shallots.',
      ingredients: 'Portobello mushroom, Swiss cheese, balsamic glaze, arugula, pickled shallots, garlic mayo',
      price: 349, compare_price: null, image_url: '/images/food-burger.jpg',
      is_veg: 1, spice_level: 'Mild', prep_time_mins: 16, calories: 640, is_featured: 0
    },
    {
      cat: 'signature-biryani',
      name: 'Royal Saffron Dum Biryani',
      slug: 'royal-saffron-dum-biryani',
      description: 'Long-grain aged basmati slow-sealed in a copper handi with saffron milk, roasted whole spices, mint leaves, crisp birista, and chilled burhani raita.',
      ingredients: 'Aged basmati rice, Kashmiri saffron, cardamom, star anise, fried onions, mint, yogurt raita',
      price: 419, compare_price: 489, image_url: '/images/hero-spread.jpg',
      is_veg: 1, spice_level: 'Medium', prep_time_mins: 24, calories: 690, is_featured: 1
    },
    {
      cat: 'signature-biryani',
      name: 'Hyderabadi Chicken Dum Biryani',
      slug: 'hyderabadi-chicken-dum-biryani',
      description: 'Succulent spiced chicken marinated overnight in hung curd and green chilies, layered with aromatic saffron rice and served with mirchi ka salan.',
      ingredients: 'Free-range chicken, basmati rice, hung curd, saffron, mint, salan, cooling raita',
      price: 469, compare_price: 539, image_url: '/images/hero-spread.jpg',
      is_veg: 0, spice_level: 'Hot', prep_time_mins: 25, calories: 790, is_featured: 1
    },
    {
      cat: 'signature-biryani',
      name: 'Awadhi Jackfruit Subz Handi',
      slug: 'awadhi-jackfruit-subz-handi',
      description: 'Tender slow-braised young jackfruit and charred baby potatoes steamed delicately with rose water, mace, and toasted cashews.',
      ingredients: 'Young jackfruit, basmati rice, kewra & rose water, golden cashews, saffron, ghee',
      price: 399, compare_price: 449, image_url: '/images/hero-spread.jpg',
      is_veg: 1, spice_level: 'Medium', prep_time_mins: 23, calories: 660, is_featured: 0
    },
    {
      cat: 'handcrafted-pasta',
      name: 'Creamy Truffle Fettuccine',
      slug: 'creamy-truffle-fettuccine',
      description: 'Fresh ribbon fettuccine swirled in roasted garlic parmesan velouté with sautéed wild mushrooms and freshly cracked Tellicherry pepper.',
      ingredients: 'Eggless ribbon fettuccine, roasted garlic cream, cremini mushrooms, parmesan, black pepper',
      price: 429, compare_price: 479, image_url: '/images/food-pizza.jpg',
      is_veg: 1, spice_level: 'None', prep_time_mins: 17, calories: 730, is_featured: 0
    },
    {
      cat: 'handcrafted-pasta',
      name: 'Spicy Arrabbiata Penne',
      slug: 'spicy-arrabbiata-penne',
      description: 'Al dente bronze-cut penne tossed in fire-roasted tomato sauce, crushed Calabrian chilies, confit garlic, and torn basil leaves.',
      ingredients: 'Penne rigate, vine tomatoes, Calabrian chili, olive oil, garlic confit, sweet basil',
      price: 359, compare_price: null, image_url: '/images/food-pizza.jpg',
      is_veg: 1, spice_level: 'Hot', prep_time_mins: 15, calories: 610, is_featured: 0
    },
    {
      cat: 'handcrafted-pasta',
      name: 'Smoked Chicken Pesto Linguine',
      slug: 'smoked-chicken-pesto-linguine',
      description: 'Herb-grilled chicken ribbons over linguine coated in vibrant basil-pine nut pesto, blistered cherry tomatoes, and lemon zest.',
      ingredients: 'Linguine, grilled chicken, Genovese basil pesto, pine nuts, cherry tomatoes, parmesan',
      price: 459, compare_price: 519, image_url: '/images/food-pizza.jpg',
      is_veg: 0, spice_level: 'Mild', prep_time_mins: 18, calories: 760, is_featured: 0
    },
    {
      cat: 'decadent-desserts',
      name: 'Molten Dark Chocolate Lava Cake',
      slug: 'molten-dark-chocolate-lava-cake',
      description: 'Single-origin 70% dark chocolate sponge baked to order with a warm flowing ganache center, fresh raspberries, and vanilla bean gelato.',
      ingredients: '70% Belgian dark chocolate, cultured butter, cocoa powder, fresh raspberries, vanilla gelato',
      price: 289, compare_price: 339, image_url: '/images/food-dessert.jpg',
      is_veg: 1, spice_level: 'None', prep_time_mins: 14, calories: 520, is_featured: 1
    },
    {
      cat: 'decadent-desserts',
      name: 'Espresso Mascarpone Tiramisu',
      slug: 'espresso-mascarpone-tiramisu',
      description: 'House-baked savoiardi soaked in double-shot Arabica espresso, layered with silky whipped mascarpone cream and Dutch-processed cocoa.',
      ingredients: 'Mascarpone, single-origin espresso, ladyfinger sponge, cocoa dusting, vanilla extract',
      price: 319, compare_price: null, image_url: '/images/food-dessert.jpg',
      is_veg: 1, spice_level: 'None', prep_time_mins: 10, calories: 470, is_featured: 1
    },
    {
      cat: 'decadent-desserts',
      name: 'Salted Caramel Basque Cheesecake',
      slug: 'salted-caramel-basque-cheesecake',
      description: 'Deeply caramelized crustless cheesecake with a custard-soft center, finished with flaky sea salt and warm butterscotch pour.',
      ingredients: 'Cream cheese, toasted vanilla, brown sugar caramel, Maldon sea salt',
      price: 339, compare_price: 389, image_url: '/images/food-dessert.jpg',
      is_veg: 1, spice_level: 'None', prep_time_mins: 10, calories: 540, is_featured: 0
    },
    {
      cat: 'craft-beverages',
      name: 'Blood Orange Citrus Spritz',
      slug: 'blood-orange-citrus-spritz',
      description: 'Sparkling cold-pressed blood orange layered with rosemary botanical syrup, crushed ice, and a dehydrated citrus wheel.',
      ingredients: 'Fresh blood orange juice, sparkling water, rosemary syrup, lime zest',
      price: 189, compare_price: 229, image_url: '/images/hero-spread.jpg',
      is_veg: 1, spice_level: 'None', prep_time_mins: 6, calories: 110, is_featured: 0
    },
    {
      cat: 'craft-beverages',
      name: 'Mango Saffron Cooler',
      slug: 'mango-saffron-cooler',
      description: 'Silky Alphonso mango nectar lifted with Kashmiri saffron threads, green cardamom, and crisp fizz over pebble ice.',
      ingredients: 'Alphonso mango pulp, saffron, green cardamom, fresh mint, sparkling soda',
      price: 219, compare_price: null, image_url: '/images/hero-spread.jpg',
      is_veg: 1, spice_level: 'None', prep_time_mins: 6, calories: 165, is_featured: 0
    },
    {
      cat: 'craft-beverages',
      name: 'Iced Espresso Tonic',
      slug: 'iced-espresso-tonic',
      description: 'Chilled artisanal tonic water crowned with a velvety double ristretto of dark-roast Chikmagalur espresso and orange peel.',
      ingredients: 'Double ristretto espresso, quinine tonic water, expressed orange peel, crystal ice',
      price: 199, compare_price: null, image_url: '/images/hero-spread.jpg',
      is_veg: 1, spice_level: 'None', prep_time_mins: 5, calories: 85, is_featured: 0
    }
  ];

  const foodIds = {};
  for (const f of foods) {
    const r = db.run(
      `INSERT INTO food_items (category_id, name, slug, description, ingredients, price, compare_price, image_url, is_veg, spice_level, prep_time_mins, calories, is_featured, is_available)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [catIds[f.cat], f.name, f.slug, f.description, f.ingredients, f.price, f.compare_price, f.image_url, f.is_veg, f.spice_level, f.prep_time_mins, f.calories, f.is_featured]
    );
    foodIds[f.slug] = r.lastInsertRowid;
  }

  // Reviews
  const seedReviews = [
    { food: 'burrata-margherita-pizza', user: customerId, rating: 5, title: 'Blistered crust perfection', comment: 'The sourdough base stayed crisp even after delivery and the fresh burrata melts beautifully over the San Marzano sauce.' },
    { food: 'burrata-margherita-pizza', user: customer2Id, rating: 5, title: 'Better than dine-in elsewhere', comment: 'Authentic basil aroma and generous fresh burrata. Definitely our Friday night staple from Taste Hub.' },
    { food: 'smoked-truffle-smash-burger', user: customerId, rating: 5, title: 'Unreal truffle aioli', comment: 'Lacy caramelized edges on the smash patty and a super soft brioche bun. Arrived piping hot in 24 minutes.' },
    { food: 'hyderabadi-chicken-dum-biryani', user: customer2Id, rating: 5, title: 'Fragrant & balanced spice', comment: 'Each grain of basmati was separate and infused with real saffron. The mirchi ka salan pairs brilliantly.' },
    { food: 'molten-dark-chocolate-lava-cake', user: customerId, rating: 5, title: 'Rich flowing ganache', comment: 'Deep dark chocolate flavor without being overly sweet. Raspberries cut through the richness wonderfully.' },
    { food: 'crispy-paneer-peri-peri-burger', user: customer2Id, rating: 4, title: 'Great crunch and heat', comment: 'Love the crisp panko paneer and punchy peri-peri glaze. Could use a tiny extra drizzle of slaw dressing.' }
  ];
  for (const rev of seedReviews) {
    db.run(
      'INSERT INTO reviews (food_id, user_id, rating, title, comment, is_verified) VALUES (?, ?, ?, ?, ?, 1)',
      [foodIds[rev.food], rev.user, rev.rating, rev.title, rev.comment]
    );
  }
  for (const slug of Object.keys(foodIds)) {
    recalculateFoodRating(db, foodIds[slug]);
  }

  // Offers & Coupons
  const futureDate = '2027-12-31';
  const offers = [
    { code: 'TASTE20', title: 'Welcome Feast — 20% Off', description: 'Enjoy 20% off your order above ₹399 (max discount ₹200).', discount_type: 'percent', discount_value: 20, min_order: 399, max_discount: 200, valid_until: futureDate, usage_limit: 500 },
    { code: 'FIRST100', title: 'Flat ₹100 Off First Order', description: 'Instant ₹100 savings on orders of ₹349 or more.', discount_type: 'flat', discount_value: 100, min_order: 349, max_discount: null, valid_until: futureDate, usage_limit: 1000 },
    { code: 'WEEKEND15', title: 'Weekend Brunch Special', description: 'Save 15% up to ₹180 on wood-fired pizzas, burgers & desserts.', discount_type: 'percent', discount_value: 15, min_order: 499, max_discount: 180, valid_until: futureDate, usage_limit: 300 },
    { code: 'SWEET50', title: 'Dessert & Drink Pairing', description: 'Get flat ₹50 off when adding a dessert or craft beverage.', discount_type: 'flat', discount_value: 50, min_order: 249, max_discount: null, valid_until: futureDate, usage_limit: 400 },
    { code: 'FEAST250', title: 'Family Dinner Mega Offer', description: 'Save ₹250 flat on group orders above ₹1,199.', discount_type: 'flat', discount_value: 250, min_order: 1199, max_discount: null, valid_until: futureDate, usage_limit: 200 }
  ];
  for (const o of offers) {
    db.run(
      `INSERT INTO offers (code, title, description, discount_type, discount_value, min_order, max_discount, valid_until, usage_limit, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [o.code, o.title, o.description, o.discount_type, o.discount_value, o.min_order, o.max_discount, o.valid_until, o.usage_limit]
    );
  }

  // Historical Orders for Admin Revenue Dashboard & Customer History
  const sampleOrders = [
    {
      num: 'TH-90412', user: customerId, sub: 1187, disc: 200, code: 'TASTE20', fee: 0, tax: 49.35, total: 1036.35,
      pay: 'online', payStatus: 'Paid', ref: 'PAY_TH90412ONLINE', status: 'Delivered',
      name: 'Aarav Sharma', phone: '+91 98201 44512', addr: '18 Maple Residency, 12th Main Road', city: 'Bengaluru', pin: '560038',
      daysAgo: 5,
      items: [
        { slug: 'burrata-margherita-pizza', qty: 1 },
        { slug: 'smoked-truffle-smash-burger', qty: 1 },
        { slug: 'molten-dark-chocolate-lava-cake', qty: 1 }
      ]
    },
    {
      num: 'TH-90488', user: customer2Id, sub: 898, disc: 100, code: 'FIRST100', fee: 0, tax: 39.9, total: 837.9,
      pay: 'online', payStatus: 'Paid', ref: 'PAY_TH90488UPI', status: 'Delivered',
      name: 'Priya Nair', phone: '+91 99012 78231', addr: '7B Courtyard Greens, Koramangala', city: 'Bengaluru', pin: '560034',
      daysAgo: 3,
      items: [
        { slug: 'hyderabadi-chicken-dum-biryani', qty: 1 },
        { slug: 'creamy-truffle-fettuccine', qty: 1 }
      ]
    },
    {
      num: 'TH-90531', user: customerId, sub: 748, disc: 0, code: null, fee: 0, tax: 37.4, total: 785.4,
      pay: 'cod', payStatus: 'Pending', ref: null, status: 'Preparing',
      name: 'Aarav Sharma', phone: '+91 98201 44512', addr: '18 Maple Residency, 12th Main Road', city: 'Bengaluru', pin: '560038',
      daysAgo: 0,
      items: [
        { slug: 'royal-saffron-dum-biryani', qty: 1 },
        { slug: 'crispy-paneer-peri-peri-burger', qty: 1 }
      ]
    },
    {
      num: 'TH-90567', user: customer2Id, sub: 988, disc: 148.2, code: 'WEEKEND15', fee: 0, tax: 41.99, total: 881.79,
      pay: 'online', payStatus: 'Paid', ref: 'PAY_TH90567CARD', status: 'Out for Delivery',
      name: 'Priya Nair', phone: '+91 99012 78231', addr: '7B Courtyard Greens, Koramangala', city: 'Bengaluru', pin: '560034',
      daysAgo: 0,
      items: [
        { slug: 'smoked-pepperoni-hot-honey', qty: 1 },
        { slug: 'mango-saffron-cooler', qty: 1 },
        { slug: 'espresso-mascarpone-tiramisu', qty: 1 }
      ]
    }
  ];

  for (const so of sampleOrders) {
    const oRes = db.run(
      `INSERT INTO orders (order_number, user_id, subtotal, discount, coupon_code, delivery_fee, tax, total, payment_method, payment_status, payment_ref, status, delivery_name, delivery_phone, delivery_address, delivery_city, delivery_pincode, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?), datetime('now', ?))`,
      [so.num, so.user, so.sub, so.disc, so.code, so.fee, so.tax, so.total, so.pay, so.payStatus, so.ref, so.status, so.name, so.phone, so.addr, so.city, so.pin, `-${so.daysAgo} days`, `-${so.daysAgo} days`]
    );
    const oid = oRes.lastInsertRowid;
    for (const it of so.items) {
      const f = db.get('SELECT * FROM food_items WHERE id = ?', [foodIds[it.slug]]);
      if (f) {
        db.run(
          'INSERT INTO order_items (order_id, food_id, name, price, quantity, image_url) VALUES (?, ?, ?, ?, ?, ?)',
          [oid, f.id, f.name, f.price, it.qty, f.image_url]
        );
      }
    }
    const flow = ['Placed', 'Confirmed', 'Preparing', 'Out for Delivery', 'Delivered'];
    const idx = flow.indexOf(so.status);
    for (let i = 0; i <= idx; i++) {
      db.run('INSERT INTO order_status_history (order_id, status, note) VALUES (?, ?, ?)', [
        oid, flow[i], `Order marked as ${flow[i]} by Taste Hub kitchen.`
      ]);
    }
  }

  // Reservations
  db.run(
    `INSERT INTO reservations (booking_code, user_id, name, email, phone, guests, date, time_slot, seating_preference, occasion, special_requests, status)
     VALUES (?, ?, ?, ?, ?, ?, date('now', '+2 days'), ?, ?, ?, ?, ?)`,
    ['RES-8120', customerId, 'Aarav Sharma', 'aarav@example.com', '+91 98201 44512', 4, '7:30 PM', 'Terrace Garden', 'Birthday Dinner', 'Corner table with warm lighting please.', 'Confirmed']
  );
  db.run(
    `INSERT INTO reservations (booking_code, user_id, name, email, phone, guests, date, time_slot, seating_preference, occasion, special_requests, status)
     VALUES (?, ?, ?, ?, ?, ?, date('now', '+4 days'), ?, ?, ?, ?, ?)`,
    ['RES-8145', customer2Id, 'Priya Nair', 'priya@example.com', '+91 99012 78231', 2, '8:30 PM', 'Indoor Dining', 'Date Night', 'Vegetarian tasting menu recommendations.', 'Pending']
  );

  // 3 Technical Blog Articles with Local High-Res Images
  const blogs = [
    {
      slug: 'architecting-low-latency-food-delivery-apis',
      title: 'Architecting Low-Latency Food Delivery APIs with Node.js & Express',
      excerpt: 'Learn how Taste Hub keeps menu queries, live order tracking, and checkout validation under 40ms using clean REST design, indexing, compression, and smart polling strategies.',
      cover_image: '/images/blog-api-latency.jpg',
      category: 'Backend Architecture',
      author_name: 'Rohan Deshmukh',
      author_role: 'Principal Backend Engineer',
      tags: 'Node.js,Express,REST API,Performance,Latency',
      read_time_mins: 7,
      meta_title: 'Architecting Low-Latency Food Delivery APIs | Taste Hub Engineering Blog',
      meta_description: 'Deep dive into building fast Node.js & Express food delivery APIs with indexing, HTTP compression, atomic pricing calculations, and live order tracking.',
      meta_keywords: 'Node.js food delivery API, low latency REST API, Express performance optimization, Taste Hub engineering blog',
      published_at: '2026-12-10 09:30:00',
      views: 1248,
      content_html: `
        <p class="lead">When a hungry customer opens a food ordering web app on a mobile connection, every 100 milliseconds of API latency directly reduces checkout conversion. At <strong>Taste Hub</strong>, we designed our Node.js and Express backend around predictable, single-digit-millisecond reads and atomic write guarantees.</p>

        <h2>1. Designing Predictable REST Contracts</h2>
        <p>Instead of firing six cascading requests on the menu page, our <code>GET /api/menu</code> endpoint supports filtering by category slug, dietary preference (veg/non-veg), spice level, price bounds, search query, and sorting in a single indexed SQL query.</p>
        <pre><code>// Parameterized filter builder prevents SQL injection &amp; keeps query plans cached
const conditions = ['f.is_available = 1'];
const params = [];

if (category) {
  conditions.push('c.slug = ?');
  params.push(category);
}
if (veg === 'true') conditions.push('f.is_veg = 1');
if (q) {
  conditions.push('(f.name LIKE ? OR f.description LIKE ?)');
  params.push(\`%\${q}%\`, \`%\${q}%\`);
}</code></pre>

        <h2>2. Server-Side Atomic Pricing &amp; Coupon Validation</h2>
        <p>Never trust totals sent by the browser. Every cart calculation and checkout call runs through a pure <code>calculatePricing()</code> helper on the server that re-fetches live dish prices from SQLite, verifies coupon expiry and minimum spend, computes taxes, and locks the final snapshot inside <code>order_items</code>.</p>
        <ul>
          <li><strong>Tamper resistance:</strong> Modifying prices in DevTools has zero effect on the charged total.</li>
          <li><strong>Historical accuracy:</strong> Editing a dish price in the Admin panel never mutates past order receipts.</li>
          <li><strong>Instant feedback:</strong> Customers get deterministic delivery fee thresholds (free delivery over ₹499).</li>
        </ul>

        <h2>3. Response Compression &amp; Smart Caching</h2>
        <p>Enabling gzip/brotli via <code>compression</code> reduces JSON payload sizes by up to 78%, while immutable cache headers on versioned assets keep repeat page loads virtually instantaneous. Public GET routes stay lightweight by returning only the fields rendered in cards.</p>

        <h2>4. Resilient Live Order Tracking</h2>
        <p>While WebSockets are great on dedicated stateful containers, serverless deployments like Vercel terminate idle connections. Our live tracking view uses lightweight adaptive polling backed by an indexed <code>order_status_history</code> table — updating seamlessly the moment an admin moves an order from <em>Preparing</em> to <em>Out for Delivery</em>.</p>

        <h2>Key Takeaways</h2>
        <p>Fast e-commerce isn't about complex microservices from day one. Clean SQL indexes, zero redundant round trips, gzip compression, and strict server-side pricing validation consistently deliver a snappy user experience on both desktop and 4G mobile networks.</p>
      `
    },
    {
      slug: 'running-sqlite-in-serverless-food-ecommerce',
      title: 'Running SQLite in Serverless E-Commerce: Patterns for Vercel & Node.js',
      excerpt: 'Explore how WebAssembly-powered SQLite (sql.js) lets you ship a zero-native-dependency food ordering platform locally and on Vercel serverless functions — plus when to graduate to edge Postgres or Turso.',
      cover_image: '/images/blog-sqlite-edge.svg',
      category: 'Databases & Cloud',
      author_name: 'Meera Kulkarni',
      author_role: 'Staff Infrastructure Engineer',
      tags: 'SQLite,Vercel,Serverless,sql.js,Database',
      read_time_mins: 6,
      meta_title: 'Running SQLite on Vercel Serverless Functions | Taste Hub Tech Blog',
      meta_description: 'Practical guide to deploying Node.js + SQLite (sql.js WASM) apps on Vercel, handling read-only filesystems, seeding strategies, and scaling to LibSQL or Postgres.',
      meta_keywords: 'SQLite Vercel serverless, sql.js Node.js tutorial, serverless e-commerce database, Taste Hub tech blog',
      published_at: '2026-12-15 11:00:00',
      views: 984,
      content_html: `
        <p class="lead">SQLite is famously the most deployed database engine in the world, yet pairing it with modern serverless hosts like Vercel introduces two classic hurdles: <strong>native C++ addon compilation</strong> and <strong>read-only deployment filesystems</strong>. Here is how Taste Hub solves both cleanly.</p>

        <h2>1. Why Pure WASM SQLite Beats Native Builds for Portable Apps</h2>
        <p>Native drivers like <code>better-sqlite3</code> compile platform-specific binaries that often break when moving between Windows developer machines, macOS laptops, and Linux serverless containers. Using <code>sql.js</code> (SQLite compiled to WebAssembly) gives you full relational SQL — foreign keys, indexes, transactions, and <code>JOIN</code>s — with zero build toolchain friction.</p>

        <h2>2. Handling Read-Only Filesystems on Vercel</h2>
        <p>In production on Vercel, your bundled repository directory is immutable. Only <code>/tmp</code> is writable during the lifetime of a warm serverless container. Our config module detects the runtime automatically:</p>
        <pre><code>const IS_VERCEL = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const DB_PATH = IS_VERCEL
  ? '/tmp/tastehub.db'
  : path.join(ROOT_DIR, 'data', 'tastehub.db');</code></pre>
        <p>On cold start, Taste Hub initializes the schema, seeds the catalog, offers, admin account, and technical blog posts atomically, and persists changes cleanly back to disk.</p>

        <h2>3. Indexing &amp; Query Hygiene</h2>
        <p>Relational schemas shine for e-commerce when properly indexed. We maintain targeted indexes on:</p>
        <ul>
          <li><code>food_items(slug)</code> and <code>food_items(category_id)</code> for instant SEO product page resolution.</li>
          <li><code>orders(user_id)</code> and <code>orders(status)</code> for customer history and admin fulfillment queues.</li>
          <li><code>otp_codes(email, purpose)</code> for rapid verification during signup and password reset.</li>
        </ul>

        <h2>4. Knowing When to Graduate</h2>
        <p>For demos, portfolios, practical exams, and single-region low-write deployments, <code>sql.js</code> works out of the box with zero external database bills. For high-concurrency multi-region production traffic where data must survive cold starts across lambdas, swap the repository layer to <strong>Turso (LibSQL)</strong>, <strong>Neon Postgres</strong>, or <strong>Supabase</strong> — because every query in Taste Hub goes through a thin wrapper (<code>db.all</code>, <code>db.get</code>, <code>db.run</code>), migrating takes less than an afternoon.</p>
      `
    },
    {
      slug: 'technical-seo-core-web-vitals-modern-web-apps',
      title: 'Technical SEO, Core Web Vitals & Structured Data for E-Commerce Web Apps',
      excerpt: 'A practical engineering checklist covering dynamic sitemap.xml, robots.txt, JSON-LD rich snippets, IndexNow for Bing, canonical URLs, and Lighthouse-friendly CSS strategies that help sites earn organic traffic faster.',
      cover_image: '/images/blog-technical-seo.jpg',
      category: 'SEO & Web Performance',
      author_name: 'Ananya Verma',
      author_role: 'Frontend & Growth Lead',
      tags: 'SEO,Core Web Vitals,JSON-LD,Sitemap,Performance',
      read_time_mins: 8,
      meta_title: 'Technical SEO & Core Web Vitals Guide for Web Apps | Taste Hub Blog',
      meta_description: 'Complete technical SEO blueprint for modern food e-commerce apps: dynamic sitemap.xml, robots.txt, Schema.org JSON-LD, Google & Bing indexing, and Core Web Vitals.',
      meta_keywords: 'technical SEO checklist, Core Web Vitals e-commerce, JSON-LD Restaurant schema, Google Bing indexing, sitemap.xml Express',
      published_at: '2026-12-20 14:15:00',
      views: 1512,
      content_html: `
        <p class="lead">Publishing great food photography and clean features won't bring organic diners if search engines cannot crawl, interpret, and trust your pages. Here is the exact technical SEO stack wired directly into <strong>Taste Hub</strong> to maximize visibility across Google Search and Bing.</p>

        <h2>1. Server-Injected Meta Tags &amp; Clean URLs</h2>
        <p>Search crawlers prefer human-readable URLs like <code>/food/burrata-margherita-pizza</code> and <code>/blog/technical-seo-core-web-vitals-modern-web-apps</code> over opaque query strings like <code>/item?id=14</code>. Our Express renderer injects unique <code>&lt;title&gt;</code>, <code>meta description</code>, <code>meta keywords</code>, Open Graph, Twitter Card, and <code>canonical</code> tags server-side on every route before a single byte of HTML reaches the browser.</p>

        <h2>2. Dynamic Sitemap.xml &amp; Robots.txt</h2>
        <p>Whenever an admin adds a new dish or publishes a blog article in Taste Hub, <code>/sitemap.xml</code> automatically updates with the new URL, <code>lastmod</code> timestamp, crawl priority, and change frequency — while <code>/robots.txt</code> keeps crawlers out of private routes like <code>/admin</code>, <code>/profile</code>, and <code>/api/</code>.</p>
        <pre><code>User-agent: *
Allow: /
Disallow: /api/
Disallow: /admin
Disallow: /profile
Sitemap: https://your-domain.vercel.app/sitemap.xml</code></pre>

        <h2>3. Rich Snippets with Schema.org JSON-LD</h2>
        <p>Structured data turns plain blue links into high-CTR search cards showing star ratings, prices, and article authors:</p>
        <ul>
          <li><strong>Home page:</strong> <code>Restaurant</code> schema with cuisine type, address, price range, and opening hours.</li>
          <li><strong>Dish pages:</strong> <code>MenuItem</code> + <code>AggregateRating</code> + <code>Offer</code> price metadata.</li>
          <li><strong>Blog posts:</strong> <code>BlogPosting</code> + <code>BreadcrumbList</code> for Google Discover &amp; rich snippets.</li>
        </ul>

        <h2>4. Fast Google &amp; Bing Indexing</h2>
        <p>Set <code>GOOGLE_SITE_VERIFICATION</code> and <code>BING_SITE_VERIFICATION</code> environment variables in Vercel to automatically render verification meta tags. Taste Hub also exposes an <code>IndexNow</code> verification key at <code>/indexnow-key.txt</code> so Bing and Yandex can pick up new menu items and blogs rapidly without waiting for weekly crawls.</p>

        <h2>5. Realistic Expectations on Ranking Timeline</h2>
        <p>No ethical SEO checklist can guarantee a #1 ranking within 30 days — domain authority, backlinks, local Google Business Profile reviews, and genuinely helpful content compound over weeks and months. What strong technical SEO <em>does</em> guarantee is zero crawl friction, fast Core Web Vitals (precompiled minified Tailwind CSS, explicit image aspect ratios, lazy loading), and every signal Google and Bing look for from day one.</p>
      `
    }
  ];

  for (const b of blogs) {
    db.run(
      `INSERT INTO blogs (slug, title, excerpt, content_html, cover_image, category, author_name, author_role, tags, read_time_mins, meta_title, meta_description, meta_keywords, is_published, views, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      [b.slug, b.title, b.excerpt, b.content_html, b.cover_image, b.category, b.author_name, b.author_role, b.tags, b.read_time_mins, b.meta_title, b.meta_description, b.meta_keywords, b.views, b.published_at]
    );
  }
}

module.exports = { seedDatabase };
