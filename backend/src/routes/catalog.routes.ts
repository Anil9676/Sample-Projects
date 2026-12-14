import { Router } from 'express';
import type { AppDatabase, SqlParam } from '../db/database.js';

export function createCatalogRouter(db: AppDatabase): Router {
  const router = Router();

  router.get('/areas', (_req, res) => {
    const areas = db.queryAll(
      'SELECT id, name, city, pincode, delivery_eta_mins AS deliveryEtaMins FROM areas WHERE is_active = 1 ORDER BY id'
    );
    res.json({ areas });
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
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'relevance';

    const selectedArea = areaIdRaw
      ? db.queryOne('SELECT id, name, city, pincode, delivery_eta_mins AS deliveryEtaMins FROM areas WHERE id = ?', [areaIdRaw])
      : db.queryOne('SELECT id, name, city, pincode, delivery_eta_mins AS deliveryEtaMins FROM areas WHERE is_active = 1 ORDER BY id LIMIT 1');

    if (!selectedArea) {
      res.status(404).json({ error: 'Delivery area not found.' });
      return;
    }

    const activeAreaId = Number(selectedArea.id);

    const shopWhere: string[] = ['s.area_id = ?', 's.is_open = 1'];
    const shopParams: SqlParam[] = [activeAreaId];

    if (q && searchMode === 'shops') {
      shopWhere.push('(LOWER(s.name) LIKE ? OR LOWER(s.category) LIKE ?)');
      const pat = `%${q.toLowerCase()}%`;
      shopParams.push(pat, pat);
    }

    const shops = db.queryAll(
      `SELECT id, name, area_id AS areaId, category, rating, distance_km AS distanceKm,
              delivery_eta_mins AS deliveryEtaMins, cod_enabled AS codEnabled,
              upi_enabled AS upiEnabled, image_url AS imageUrl
       FROM shops s
       WHERE ${shopWhere.join(' AND ')}
       ORDER BY s.rating DESC, s.distance_km ASC`,
      shopParams
    );

    const prodWhere: string[] = ['s.area_id = ?', 's.is_open = 1', 'p.stock_qty > 0'];
    const prodParams: SqlParam[] = [activeAreaId];

    if (shopIdRaw && Number.isFinite(shopIdRaw)) {
      prodWhere.push('p.shop_id = ?');
      prodParams.push(shopIdRaw);
    }

    if (category && category !== 'All Items') {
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

    if (q) {
      const pat = `%${q.toLowerCase()}%`;
      if (searchMode === 'items') {
        prodWhere.push('(LOWER(p.name) LIKE ? OR LOWER(p.category) LIKE ?)');
        prodParams.push(pat, pat);
      } else if (searchMode === 'shops') {
        prodWhere.push('(LOWER(s.name) LIKE ? OR LOWER(s.category) LIKE ?)');
        prodParams.push(pat, pat);
      } else {
        prodWhere.push('(LOWER(p.name) LIKE ? OR LOWER(p.category) LIKE ? OR LOWER(s.name) LIKE ?)');
        prodParams.push(pat, pat, pat);
      }
    }

    let orderBy = 'p.id ASC';
    if (sort === 'price_asc') orderBy = 'p.selling_price ASC';
    else if (sort === 'price_desc') orderBy = 'p.selling_price DESC';
    else if (sort === 'eta') orderBy = 's.delivery_eta_mins ASC, p.id ASC';

    const products = db.queryAll(
      `SELECT p.id, p.shop_id AS shopId, s.name AS shopName, s.delivery_eta_mins AS deliveryEtaMins,
              s.rating AS shopRating, s.cod_enabled AS shopCodEnabled,
              p.name, p.category, p.unit_label AS unitLabel,
              p.selling_price AS sellingPrice, p.mrp, p.stock_qty AS stockQty,
              p.image_url AS imageUrl, p.is_organic AS isOrganic, p.cod_eligible AS codEligible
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

    res.json({
      area: selectedArea,
      shops,
      categories,
      products,
    });
  });

  return router;
}
