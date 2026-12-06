import Artisan from '../models/Artisan.js';
import Product from '../models/Product.js';
import Order from '../models/Order.js';
import catchAsync from '../utils/catchAsync.js';
import ApiError from '../utils/ApiError.js';

// HOW USED: stock level at or below which a product is reported as low stock.
export const LOW_STOCK_THRESHOLD = 5;

// HOW USED: resolve the Artisan profile of the logged-in user (403 when none).
const getOwnArtisan = async (user) => {

  // QUERY: main — artisan profile linked to the logged-in account.
  const artisan = await Artisan.findOne({ user: user._id });

  if (!artisan) throw new ApiError(403, 'You need an artisan profile to view this');
  return artisan;
};

// HOW USED: every product id owned by an artisan — the match key for all
// order queries below.
const ownProductIds = async (artisanId) => {

  // QUERY: main — ids of all products belonging to this artisan.
  const products = await Product.find({ artisan: artisanId }).select('_id');

  return products.map((p) => p._id);
};

// HOW USED: snapshot which order lines are owned BEFORE populate replaces
// product ids (a deleted product would become null and lose its owner).
const snapshotOwnedItems = (orders, ownedSet) =>
  new Map(
    orders.map((order) => [
      String(order._id),
      new Set(
        order.items
          .filter((item) => ownedSet.has(String(item.product)))
          .map((item) => String(item._id))
      )
    ])
  );

// HOW USED: keep only the artisan's own lines and attach the dashboard fields
// (customer, itemCount, itemsTotal); orders with no owned lines are dropped.
const shapeOwnedOrders = (orders, ownedItemIdsByOrder) =>
  orders
    .map((order) => {
      const ownedIds = ownedItemIdsByOrder.get(String(order._id)) || new Set();
      const items = order.items.filter((item) => ownedIds.has(String(item._id)));

      return {
        _id: order._id,
        createdAt: order.createdAt,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        customer: order.user,
        items,
        itemCount: items.length,
        itemsTotal: items.reduce((sum, item) => sum + item.price * item.quantity, 0)
      };
    })
    .filter((order) => order.items.length > 0);

// WHERE USED: GET /api/artisans/me/stats — /artisan/dashboard stat cards.
// HOW USED: loads own artisan + product ids, runs product/order count and
// revenue aggregates in parallel, then builds top-selling and recent orders.
export const getMyStats = catchAsync(async (req, res) => {
  const artisan = await getOwnArtisan(req.user);
  const productIds = await ownProductIds(artisan._id);
  const ownedSet = new Set(productIds.map(String));

  const [totalProducts, activeProducts, lowStockProducts, totalOrders, salesByProduct] = await Promise.all([

    // QUERY: main — count all products owned by this artisan.
    Product.countDocuments({ artisan: artisan._id }),

    // QUERY: count active (visible) products owned by this artisan.
    Product.countDocuments({ artisan: artisan._id, isActive: true }),

    // QUERY: count low-stock products for the dashboard alert card.
    Product.countDocuments({ artisan: artisan._id, stock: { $lte: LOW_STOCK_THRESHOLD } }),

    // QUERY: count orders containing at least one product from this artisan.
    Order.countDocuments({ 'items.product': { $in: productIds } }),

    // QUERY: aggregate each artisan product's sold quantity and revenue
    // (only this artisan's lines, only non-cancelled orders).
    Order.aggregate([
      { $match: { 'items.product': { $in: productIds }, orderStatus: { $ne: 'cancelled' } } },
      { $unwind: '$items' },
      { $match: { 'items.product': { $in: productIds } } },
      {
        $group: {
          _id: '$items.product',
          quantity: { $sum: '$items.quantity' },
          revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } }
        }
      },
      { $sort: { quantity: -1, revenue: -1 } }
    ])
  ]);

  const itemsSold = salesByProduct.reduce((sum, row) => sum + row.quantity, 0);
  const revenue = salesByProduct.reduce((sum, row) => sum + row.revenue, 0);

  const topIds = salesByProduct.filter((row) => row.quantity > 0).slice(0, 3).map((row) => row._id);

  // QUERY: load details of the top 3 selling products for dashboard cards.
  const topProducts = await Product.find({ _id: { $in: topIds } })
    .select('name images price stock averageRating reviewCount');

  const productById = new Map(topProducts.map((p) => [String(p._id), p]));
  const topSelling = topIds
    .map((id) => {
      const row = salesByProduct.find((r) => String(r._id) === String(id));
      return { product: productById.get(String(id)), quantity: row.quantity, revenue: row.revenue };
    })
    .filter((row) => row.product);

  // QUERY: latest 5 orders containing this artisan's products for preview.
  const recentDocs = await Order.find({ 'items.product': { $in: productIds } })
    .sort('-createdAt')
    .limit(5);

  const ownedItemIds = snapshotOwnedItems(recentDocs, ownedSet);

  // QUERY: populate the customer on the recent order snapshots.
  await Order.populate(recentDocs, { path: 'user', select: 'name email' });

  // QUERY: populate product details on the recent order lines.
  await Order.populate(recentDocs, { path: 'items.product', select: 'name images price' });

  res.json({
    success: true,
    stats: {
      totalProducts,
      activeProducts,
      inactiveProducts: totalProducts - activeProducts,
      lowStockProducts,
      lowStockThreshold: LOW_STOCK_THRESHOLD,
      totalOrders,
      itemsSold,
      revenue,
      averageRating: artisan.rating || 0,
      reviewCount: artisan.reviewCount || 0,
      isVerified: artisan.isVerified,
      recentOrders: shapeOwnedOrders(recentDocs, ownedItemIds),
      topSelling
    }
  });
});

// WHERE USED: GET /api/artisans/me/orders — /artisan/orders table.
// HOW USED: read-only list of orders containing the artisan's products with
// optional orderStatus filter and pagination; only owned lines are returned
// (order status itself stays with customer/admin rules in routes/orders.js
// and routes/admin.js).
export const getMyOrders = catchAsync(async (req, res) => {
  const artisan = await getOwnArtisan(req.user);
  const productIds = await ownProductIds(artisan._id);
  const ownedSet = new Set(productIds.map(String));

  const page = Number(req.query.page) > 0 ? Number(req.query.page) : 1;
  const limit = Number(req.query.limit) > 0 ? Number(req.query.limit) : 10;

  const query = { 'items.product': { $in: productIds } };
  if (req.query.orderStatus) query.orderStatus = req.query.orderStatus;

  // QUERY: main — count orders containing the artisan's products (pagination).
  const total = await Order.countDocuments(query);

  // QUERY: paginated artisan orders filtered by orderStatus when selected.
  const docs = await Order.find(query)
    .sort('-createdAt')
    .skip((page - 1) * limit)
    .limit(limit);

  const ownedItemIds = snapshotOwnedItems(docs, ownedSet);

  // QUERY: populate the customer on each order row.
  await Order.populate(docs, { path: 'user', select: 'name email' });

  // QUERY: populate product details (incl. artisan) on each order line.
  await Order.populate(docs, { path: 'items.product', select: 'name images price artisan' });

  res.json({
    success: true,
    orders: shapeOwnedOrders(docs, ownedItemIds),
    page,
    pages: Math.ceil(total / limit),
    total
  });
});
