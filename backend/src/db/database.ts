import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database as SqlJsDatabase, type SqlValue } from 'sql.js';

export type SqlParam = SqlValue;

/**
 * Lightweight persisted SQLite wrapper using sql.js (WebAssembly SQLite).
 * Runs with zero native C++ build dependencies on Windows/Linux/macOS while
 * supporting parameterized SQL queries, foreign keys, and atomic transactions.
 */
export class AppDatabase {
  private db: SqlJsDatabase;
  private readonly dbPath: string;
  private inTransaction = false;

  private constructor(db: SqlJsDatabase, dbPath: string) {
    this.db = db;
    this.dbPath = dbPath;
    this.db.run('PRAGMA foreign_keys = ON;');
  }

  static async create(dbPath: string): Promise<AppDatabase> {
    const SQL = await initSqlJs();
    let db: SqlJsDatabase;

    if (dbPath !== ':memory:' && fs.existsSync(dbPath)) {
      const fileBuffer = fs.readFileSync(dbPath);
      db = new SQL.Database(fileBuffer);
    } else {
      if (dbPath !== ':memory:') {
        fs.mkdirSync(path.dirname(dbPath), { recursive: true });
      }
      db = new SQL.Database();
    }

    const instance = new AppDatabase(db, dbPath);
    instance.initSchema();
    instance.persist();
    return instance;
  }

  private initSchema(): void {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS areas (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        city TEXT NOT NULL,
        pincode TEXT NOT NULL UNIQUE,
        delivery_eta_mins INTEGER NOT NULL DEFAULT 15,
        is_active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT UNIQUE,
        mobile TEXT UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'CUSTOMER' CHECK (role IN ('CUSTOMER', 'ADMIN')),
        default_area_id INTEGER REFERENCES areas(id),
        default_address TEXT DEFAULT '',
        is_verified INTEGER NOT NULL DEFAULT 0,
        failed_attempts INTEGER NOT NULL DEFAULT 0,
        locked_until TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS otp_codes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        identifier TEXT NOT NULL,
        code_hash TEXT NOT NULL,
        purpose TEXT NOT NULL CHECK (purpose IN ('LOGIN', 'REGISTER')),
        expires_at TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        consumed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS refresh_tokens (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at TEXT NOT NULL,
        revoked INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS shops (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        area_id INTEGER NOT NULL REFERENCES areas(id),
        category TEXT NOT NULL,
        rating REAL NOT NULL DEFAULT 4.6,
        distance_km REAL NOT NULL DEFAULT 1.2,
        delivery_eta_mins INTEGER NOT NULL DEFAULT 15,
        commission_rate REAL NOT NULL DEFAULT 0.15,
        cod_enabled INTEGER NOT NULL DEFAULT 1,
        upi_enabled INTEGER NOT NULL DEFAULT 1,
        image_url TEXT NOT NULL,
        is_open INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        shop_id INTEGER NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        unit_label TEXT NOT NULL,
        selling_price REAL NOT NULL,
        mrp REAL NOT NULL,
        stock_qty INTEGER NOT NULL DEFAULT 50,
        image_url TEXT NOT NULL,
        is_organic INTEGER NOT NULL DEFAULT 0,
        cod_eligible INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_number TEXT NOT NULL UNIQUE,
        user_id INTEGER NOT NULL REFERENCES users(id),
        shop_id INTEGER NOT NULL REFERENCES shops(id),
        area_id INTEGER NOT NULL REFERENCES areas(id),
        delivery_address TEXT NOT NULL,
        contact_mobile TEXT NOT NULL,
        payment_method TEXT NOT NULL CHECK (payment_method IN ('COD', 'UPI', 'CARD')),
        payment_status TEXT NOT NULL CHECK (payment_status IN ('PENDING_COD', 'PAID', 'FAILED')),
        payment_ref TEXT,
        order_status TEXT NOT NULL CHECK (order_status IN ('PLACED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED')),
        rider_name TEXT NOT NULL,
        rider_phone TEXT NOT NULL,
        eta_mins INTEGER NOT NULL,
        items_subtotal REAL NOT NULL,
        delivery_fee REAL NOT NULL,
        platform_fee REAL NOT NULL,
        total_amount REAL NOT NULL,
        shop_payout REAL NOT NULL,
        commission_earned REAL NOT NULL,
        rider_payout REAL NOT NULL,
        gateway_fee REAL NOT NULL,
        net_profit REAL NOT NULL,
        source TEXT NOT NULL DEFAULT 'WEB' CHECK (source IN ('WEB', 'MOBILE', 'CALL_ORDER')),
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
        product_id INTEGER NOT NULL REFERENCES products(id),
        product_name TEXT NOT NULL,
        unit_label TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        unit_price REAL NOT NULL,
        line_total REAL NOT NULL,
        shop_payout_line REAL NOT NULL,
        commission_line REAL NOT NULL
      );

      CREATE TABLE IF NOT EXISTS call_orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        ticket_number TEXT NOT NULL UNIQUE,
        user_id INTEGER REFERENCES users(id),
        customer_name TEXT NOT NULL,
        contact_mobile TEXT NOT NULL,
        area_id INTEGER NOT NULL REFERENCES areas(id),
        preferred_shop_id INTEGER REFERENCES shops(id),
        requested_items_text TEXT NOT NULL,
        payment_preference TEXT NOT NULL DEFAULT 'COD' CHECK (payment_preference IN ('COD', 'UPI')),
        status TEXT NOT NULL DEFAULT 'PENDING_CALLBACK' CHECK (status IN ('PENDING_CALLBACK', 'CALLED', 'CONVERTED', 'CANCELLED')),
        linked_order_id INTEGER REFERENCES orders(id),
        notes TEXT DEFAULT '',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        action TEXT NOT NULL,
        ip TEXT,
        details TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS user_addresses (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        label TEXT NOT NULL DEFAULT 'Home',
        address_line TEXT NOT NULL,
        landmark TEXT DEFAULT '',
        area_id INTEGER NOT NULL REFERENCES areas(id),
        lat REAL,
        lng REAL,
        is_default INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );

      CREATE TABLE IF NOT EXISTS coupons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        code TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        discount_type TEXT NOT NULL CHECK (discount_type IN ('FLAT', 'PERCENT', 'FREE_DELIVERY')),
        discount_value REAL NOT NULL,
        max_discount REAL DEFAULT 0,
        min_order_amount REAL NOT NULL DEFAULT 0,
        is_active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS riders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL UNIQUE,
        vehicle_number TEXT NOT NULL,
        rating REAL NOT NULL DEFAULT 4.8,
        area_id INTEGER NOT NULL REFERENCES areas(id),
        status TEXT NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'BUSY', 'OFFLINE')),
        current_lat REAL NOT NULL,
        current_lng REAL NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_shops_area ON shops(area_id);
      CREATE INDEX IF NOT EXISTS idx_products_shop ON products(shop_id);
      CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
      CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at);
      CREATE INDEX IF NOT EXISTS idx_addresses_user ON user_addresses(user_id);
    `);

    this.runMigrations();
  }

  private ensureColumn(table: string, column: string, definition: string): void {
    const cols = this.queryAll<{ name: string }>(`PRAGMA table_info(${table})`);
    if (!cols.some((c) => c.name === column)) {
      this.db.run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition};`);
    }
  }

  private runMigrations(): void {
    this.ensureColumn('areas', 'center_lat', 'REAL NOT NULL DEFAULT 12.9716');
    this.ensureColumn('areas', 'center_lng', 'REAL NOT NULL DEFAULT 77.6412');
    this.ensureColumn('areas', 'surge_note', "TEXT NOT NULL DEFAULT ''");

    this.ensureColumn('shops', 'lat', 'REAL NOT NULL DEFAULT 12.9716');
    this.ensureColumn('shops', 'lng', 'REAL NOT NULL DEFAULT 77.6412');
    this.ensureColumn('shops', 'badge', "TEXT NOT NULL DEFAULT 'Express Partner'");

    this.ensureColumn('products', 'sku_group', "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn('products', 'brand', "TEXT NOT NULL DEFAULT 'Farm Fresh'");
    this.ensureColumn('products', 'description', "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn('products', 'shelf_life', "TEXT NOT NULL DEFAULT '2-3 days'");
    this.ensureColumn('products', 'badge', "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn('products', 'is_bestseller', 'INTEGER NOT NULL DEFAULT 0');

    this.ensureColumn('orders', 'sub_status', "TEXT NOT NULL DEFAULT 'CONFIRMED'");
    this.ensureColumn('orders', 'delivery_mode', "TEXT NOT NULL DEFAULT 'EXPRESS'");
    this.ensureColumn('orders', 'delivery_slot', "TEXT NOT NULL DEFAULT 'Express 10-12 mins'");
    this.ensureColumn('orders', 'delivery_instructions', "TEXT NOT NULL DEFAULT ''");
    this.ensureColumn('orders', 'rider_tip', 'REAL NOT NULL DEFAULT 0');
    this.ensureColumn('orders', 'coupon_code', 'TEXT');
    this.ensureColumn('orders', 'discount_amount', 'REAL NOT NULL DEFAULT 0');
    this.ensureColumn('orders', 'rider_id', 'INTEGER');
    this.ensureColumn('orders', 'rider_progress', 'INTEGER NOT NULL DEFAULT 10');
    this.ensureColumn('orders', 'rider_lat', 'REAL');
    this.ensureColumn('orders', 'rider_lng', 'REAL');
    this.ensureColumn('orders', 'shop_lat', 'REAL');
    this.ensureColumn('orders', 'shop_lng', 'REAL');
    this.ensureColumn('orders', 'dest_lat', 'REAL');
    this.ensureColumn('orders', 'dest_lng', 'REAL');
    this.ensureColumn('orders', 'delivery_otp', "TEXT NOT NULL DEFAULT '4821'");
    this.ensureColumn('orders', 'auto_progress', 'INTEGER NOT NULL DEFAULT 1');
  }

  queryAll<T extends Record<string, unknown>>(sql: string, params: SqlParam[] = []): T[] {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(params);
      const rows: T[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T);
      }
      return rows;
    } finally {
      stmt.free();
    }
  }

  queryOne<T extends Record<string, unknown>>(sql: string, params: SqlParam[] = []): T | undefined {
    const rows = this.queryAll<T>(sql, params);
    return rows[0];
  }

  run(sql: string, params: SqlParam[] = [], skipPersist = false): { lastInsertRowid: number; changes: number } {
    const stmt = this.db.prepare(sql);
    try {
      stmt.bind(params);
      stmt.step();
    } finally {
      stmt.free();
    }

    const rowIdRow = this.queryOne<{ id: number }>('SELECT last_insert_rowid() AS id');
    const changesRow = this.queryOne<{ cnt: number }>('SELECT changes() AS cnt');
    if (!this.inTransaction && !skipPersist) {
      this.persist();
    }
    return {
      lastInsertRowid: Number(rowIdRow?.id ?? 0),
      changes: Number(changesRow?.cnt ?? 0),
    };
  }

  transaction<T>(fn: () => T): T {
    if (this.inTransaction) {
      return fn();
    }
    this.inTransaction = true;
    this.db.run('BEGIN TRANSACTION;');
    try {
      const result = fn();
      this.db.run('COMMIT;');
      this.inTransaction = false;
      this.persist();
      return result;
    } catch (err) {
      this.db.run('ROLLBACK;');
      this.inTransaction = false;
      throw err;
    }
  }

  persist(): void {
    if (this.dbPath === ':memory:') {
      return;
    }
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    const buffer = Buffer.from(this.db.export());
    const tmpPath = `${this.dbPath}.tmp`;
    try {
      fs.writeFileSync(tmpPath, buffer);
      fs.renameSync(tmpPath, this.dbPath);
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code;
      if (code === 'EPERM' || code === 'EBUSY' || code === 'EACCES') {
        // Fallback when Windows Defender / OneDrive holds a brief lock during renameSync
        fs.writeFileSync(this.dbPath, buffer);
        try {
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
        } catch {
          // Ignore temp cleanup failure
        }
      } else {
        throw err;
      }
    }
  }

  close(): void {
    this.persist();
    this.db.close();
  }
}
