import { createApp } from './app.js';
import { config } from './config.js';
import { AppDatabase } from './db/database.js';
import { seedDatabase } from './db/seed.js';

async function main() {
  const db = await AppDatabase.create(config.dbPath);
  await seedDatabase(db);

  const app = createApp(db);
  const server = app.listen(config.port, () => {
    console.log(`QuickCart Express API listening on http://localhost:${config.port}`);
  });

  const shutdown = () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('Failed to start QuickCart API:', err);
  process.exit(1);
});
