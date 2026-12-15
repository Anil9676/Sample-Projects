import { Router } from 'express';
import type { AppDatabase, SqlParam } from '../db/database.js';
import { getDeliverySlots, getPublicCapabilities } from '../services/providers.js';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function createCatalogRouter(db: AppDatabase): Router {
  const router = Router();

  router.get('/config/public', (_req, res) => {
    res.json(getPublicCapabilities(db));
  });

  router.get('/areas', (_req, res) => {
    const areas = db.queryAll(
      `SELECT id, name, city, pincode, delivery_eta_mins AS deliveryEtaMins,
              center_lat AS centerLat, center_lng AS centerLng, surge_note AS surgeNote
       FROM areas WHERE is_active = 1 ORDER BY id`
    );
    res.json({ areas });
  });

  router.get('/areas/detect', (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const areas = db.queryAll<{
      id: number;
      name: string;
      city: string;
      pincode: string;
      deliveryEtaMins: number;
      centerLat: number;
      centerLng: number;
      surgeNote: string;
    }>(
      `SELECT id, name, city, pincode, delivery_eta_mins AS deliveryEtaMins,
              center_lat AS centerLat, center_lng AS centerLng, surge_note AS surgeNote
       FROM areas WHERE is_active = 1 ORDER BY id`
    );
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || areas.length === 0) {
      res.json({ area: areas[0] ?? null, distanceKm: 0.8 });
      return;
    }

    let nearest = areas[0];
    let minDistance = haversineKm(lat, lng, Number(nearest.centerLat), Number(nearest.centerLng));
    for (const a of areas.slice(1)) {
      const dist = haversineKm(lat, lng, Number(a.centerLat), Number(a.centerLng));
      if (dist < minDistance) {
        minDistance = dist;
        nearest = a;
      }
    }

    res.json({
      area: nearest,
      distanceKm: Math.round(minDistance * 10) / 10,
    });
  });

  router.get('/catalog/suggest', (req, res) => {
    const areaIdRaw = req.query.areaId ? Number(req.query.areaId) : 1;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const trending = ['Tomatoes', 'Milk', 'Onions', 'Paneer', 'Atta', 'Eggs', 'Cold Drink', 'Coriander'];

    if (!q) {
      res.json({ products: [], shops: [], trending });
      return;
    }

    const pat = `%${q}%`;
    const products = db.queryAll(
      `SELECT p.id, p.shop_id AS shopId, s.name AS shopName, s.delivery_eta_mins AS deliveryEtaMins,
              s.rating AS shopRating, s.cod_enabled AS shopCodEnabled,
              p.name, p.category, p.unit_label AS unitLabel,
              p.selling_price AS sellingPrice, p.mrp, p.stock_qty AS stockQty,
              p.image_url AS imageUrl, p.is_organic AS isOrganic, p.cod_eligible AS codEligible,
              p.sku_group AS skuGroup, p.brand, p.description, p.shelf_life AS shelfLife,
              p.badge, p.is_bestseller AS isBestseller
       FROM products p
       JOIN shops s ON s.id = p.shop_id
       WHERE s.area_id = ? AND s.is_open = 1 AND (LOWER(p.name) LIKE ? OR LOWER(p.category) LIKE ? OR LOWER(p.brand) LIKE ?)
       ORDER BY (p.stock_qty > 0) DESC, p.is_bestseller DESC, p.id ASC
       LIMIT 8`,
      [areaIdRaw, pat, pat, pat]
    );

    const shops = db.queryAll(
      `SELECT id, name, area_id AS areaId, category, rating, distance_km AS distanceKm,
              delivery_eta_mins AS deliveryEtaMins, cod_enabled AS codEnabled,
              upi_enabled AS upiEnabled, image_url AS imageUrl, is_open AS isOpen,
              lat, lng, badge
       FROM shops
       WHERE area_id = ? AND (LOWER(name) LIKE ? OR LOWER(category) LIKE ?)
       ORDER BY is_open DESC, rating DESC
       LIMIT 4`,
      [areaIdRaw, pat, pat]
    );

    res.json({ products, shops, trending });
  });

  router.get('/catalog', (req, res) => {
    const areaIdRaw = req.query.areaId ? Number(req.query.areaId) : null;
    const shopIdRaw = req.query.shopId ? Number(req.query.shopId) : null;
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const searchMode =
      req.query.searchMode === 'items' || req.query.searchMode === 'shops'
        ? req.query.searchMode
        : 'all';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const under50 = req.query.under50 === 'true';
    const codOnly = req.query.codOnly === 'true';
    const organicOnly = req.query.organicOnly === 'true';
    const bestsellerOnly = req.query.bestseller === 'true';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'relevance';

    const selectedArea = areaIdRaw
      ? db.queryOne<{
          id: number;
          name: string;
          city: string;
          pincode: string;
          deliveryEtaMins: number;
          centerLat: number;
          centerLng: number;
          surgeNote: string;
        }>(
          `SELECT id, name, city, pincode, delivery_eta_mins AS deliveryEtaMins,
                  center_lat AS centerLat, center_lng AS centerLng, surge_note AS surgeNote
           FROM areas WHERE id = ?`,
          [areaIdRaw]
        )
      : db.queryOne<{
          id: number;
          name: string;
          city: string;
          pincode: string;
          deliveryEtaMins: number;
          centerLat: number;
          centerLng: number;
          surgeNote: string;
        }>(
          `SELECT id, name, city, pincode, delivery_eta_mins AS deliveryEtaMins,
                  center_lat AS centerLat, center_lng AS centerLng, surge_note AS surgeNote
           FROM areas WHERE is_active = 1 ORDER BY id LIMIT 1`
        );

    if (!selectedArea) {
      res.status(404).json({ error: 'Delivery area not found.' });
      return;
    }

    const activeAreaId = Number(selectedArea.id);

    const shopWhere: string[] = ['s.area_id = ?'];
    const shopParams: SqlParam[] = [activeAreaId];

    if (q && searchMode === 'shops') {
      shopWhere.push('(LOWER(s.name) LIKE ? OR LOWER(s.category) LIKE ?)');
      const pat = `%${q.toLowerCase()}%`;
      shopParams.push(pat, pat);
    }

    const shops = db.queryAll(
      `SELECT id, name, area_id AS areaId, category, rating, distance_km AS distanceKm,
              delivery_eta_mins AS deliveryEtaMins, cod_enabled AS codEnabled,
              upi_enabled AS upiEnabled, image_url AS imageUrl, is_open AS isOpen,
              lat, lng, badge
       FROM shops s
       WHERE ${shopWhere.join(' AND ')}
       ORDER BY s.is_open DESC, s.rating DESC, s.distance_km ASC`,
      shopParams
    );

    const prodWhere: string[] = ['s.area_id = ?', 's.is_open = 1'];
    const prodParams: SqlParam[] = [activeAreaId];

    if (shopIdRaw && Number.isFinite(shopIdRaw)) {
      prodWhere.push('p.shop_id = ?');
      prodParams.push(shopIdRaw);
    }

    if (category && category !== 'All Items' && category !== 'Local Shops') {
      prodWhere.push('p.category = ?');
      prodParams.push(category);
    }

    if (under50) {
      prodWhere.push('p.selling_price <= 50');
    }

    if (codOnly) {
      prodWhere.push('p.cod_eligible = 1 AND s.cod_enabled = 1');
    }

    if (organicOnly) {
      prodWhere.push('p.is_organic = 1');
    }

    if (bestsellerOnly) {
      prodWhere.push('p.is_bestseller = 1');
    }

    if (q) {
      const pat = `%${q.toLowerCase()}%`;
      if (searchMode === 'items') {
        prodWhere.push('(LOWER(p.name) LIKE ? OR LOWER(p.category) LIKE ? OR LOWER(p.brand) LIKE ?)');
        prodParams.push(pat, pat, pat);
      } else if (searchMode === 'shops') {
        prodWhere.push('(LOWER(s.name) LIKE ? OR LOWER(s.category) LIKE ?)');
        prodParams.push(pat, pat);
      } else {
        prodWhere.push(
          '(LOWER(p.name) LIKE ? OR LOWER(p.category) LIKE ? OR LOWER(s.name) LIKE ? OR LOWER(p.brand) LIKE ?)'
        );
        prodParams.push(pat, pat, pat, pat);
      }
    }

    let orderBy = '(p.stock_qty > 0) DESC, p.is_bestseller DESC, p.id ASC';
    if (sort === 'price_asc') orderBy = '(p.stock_qty > 0) DESC, p.selling_price ASC';
    else if (sort === 'price_desc') orderBy = '(p.stock_qty > 0) DESC, p.selling_price DESC';
    else if (sort === 'eta') orderBy = '(p.stock_qty > 0) DESC, s.delivery_eta_mins ASC, p.id ASC';
    else if (sort === 'discount') {
      orderBy = '(p.stock_qty > 0) DESC, ((p.mrp - p.selling_price) * 1.0 / MAX(p.mrp, 1)) DESC';
    }

    const products = db.queryAll(
      `SELECT p.id, p.shop_id AS shopId, s.name AS shopName, s.delivery_eta_mins AS deliveryEtaMins,
              s.rating AS shopRating, s.cod_enabled AS shopCodEnabled,
              p.name, p.category, p.unit_label AS unitLabel,
              p.selling_price AS sellingPrice, p.mrp, p.stock_qty AS stockQty,
              p.image_url AS imageUrl, p.is_organic AS isOrganic, p.cod_eligible AS codEligible,
              p.sku_group AS skuGroup, p.brand, p.description, p.shelf_life AS shelfLife,
              p.badge, p.is_bestseller AS isBestseller
       FROM products p
       JOIN shops s ON s.id = p.shop_id
       WHERE ${prodWhere.join(' AND ')}
       ORDER BY ${orderBy}`,
      prodParams
    );

    const categories = db.queryAll<{ category: string; sampleImage: string; itemCount: number }>(
      `SELECT p.category, MIN(p.image_url) AS sampleImage, COUNT(*) AS itemCount
       FROM products p
       JOIN shops s ON s.id = p.shop_id
       WHERE s.area_id = ? AND s.is_open = 1 AND p.stock_qty > 0
       GROUP BY p.category
       ORDER BY itemCount DESC`,
      [activeAreaId]
    );

    const coupons = db.queryAll(
      `SELECT id, code, title, description, discount_type AS discountType,
              discount_value AS discountValue, max_discount AS maxDiscount,
              min_order_amount AS minOrderAmount
       FROM coupons WHERE is_active = 1 ORDER BY min_order_amount ASC`
    );

    res.json({
      area: selectedArea,
      shops,
      categories,
      products,
      slots: getDeliverySlots(Number(selectedArea.deliveryEtaMins)),
      coupons,
    });
  });

  return router;
}
