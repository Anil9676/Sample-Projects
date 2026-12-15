import { Router } from 'express';
import { z } from 'zod';
import type { AppDatabase } from '../db/database.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

const createAddressSchema = z.object({
  label: z.enum(['Home', 'Work', 'Other']).default('Home'),
  addressLine: z.string().trim().min(5).max(240),
  landmark: z.string().trim().max(120).optional().default(''),
  areaId: z.number().int().positive(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  isDefault: z.boolean().optional().default(false),
});

export function createAddressesRouter(db: AppDatabase): Router {
  const router = Router();
  router.use(requireAuth);

  router.get('/', (req: AuthenticatedRequest, res) => {
    const addresses = db.queryAll(
      `SELECT ua.id, ua.label, ua.address_line AS addressLine, ua.landmark,
              ua.area_id AS areaId, a.name AS areaName, a.pincode,
              ua.lat, ua.lng, ua.is_default AS isDefault
       FROM user_addresses ua
       JOIN areas a ON a.id = ua.area_id
       WHERE ua.user_id = ?
       ORDER BY ua.is_default DESC, ua.id DESC`,
      [req.user!.sub]
    );
    res.json({ addresses });
  });

  router.post('/', (req: AuthenticatedRequest, res) => {
    const parsed = createAddressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid address details.', details: parsed.error.flatten() });
      return;
    }

    const area = db.queryOne<{ id: number; center_lat: number; center_lng: number }>(
      'SELECT id, center_lat, center_lng FROM areas WHERE id = ? AND is_active = 1',
      [parsed.data.areaId]
    );
    if (!area) {
      res.status(404).json({ error: 'Selected area is unavailable.' });
      return;
    }

    const createdId = db.transaction(() => {
      if (parsed.data.isDefault) {
        db.run('UPDATE user_addresses SET is_default = 0 WHERE user_id = ?', [req.user!.sub], true);
      }
      const resInsert = db.run(
        `INSERT INTO user_addresses (user_id, label, address_line, landmark, area_id, lat, lng, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.user!.sub,
          parsed.data.label,
          parsed.data.addressLine,
          parsed.data.landmark,
          area.id,
          parsed.data.lat ?? Number((area.center_lat + 0.0025).toFixed(6)),
          parsed.data.lng ?? Number((area.center_lng + 0.0032).toFixed(6)),
          parsed.data.isDefault ? 1 : 0,
        ],
        true
      );
      return resInsert.lastInsertRowid;
    });

    const address = db.queryOne(
      `SELECT ua.id, ua.label, ua.address_line AS addressLine, ua.landmark,
              ua.area_id AS areaId, a.name AS areaName, a.pincode,
              ua.lat, ua.lng, ua.is_default AS isDefault
       FROM user_addresses ua
       JOIN areas a ON a.id = ua.area_id
       WHERE ua.id = ?`,
      [createdId]
    );
    res.status(201).json({ address });
  });

  router.delete('/:id', (req: AuthenticatedRequest, res) => {
    const addressId = Number(req.params.id);
    if (!Number.isFinite(addressId)) {
      res.status(400).json({ error: 'Invalid address id.' });
      return;
    }
    const result = db.run('DELETE FROM user_addresses WHERE id = ? AND user_id = ?', [
      addressId,
      req.user!.sub,
    ]);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Address not found.' });
      return;
    }
    res.json({ message: 'Address deleted.' });
  });

  return router;
}
