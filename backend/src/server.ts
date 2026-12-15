import { createAppWithRealtime } from './app.js';
import { config } from './config.js';
import { AppDatabase } from './db/database.js';
import { seedDatabase } from './db/seed.js';

async function main() {
  const db = await AppDatabase.create(config.dbPath);
  await seedDatabase(db);

  const { app, broker, simulator } = createAppWithRealtime(db);
  simulator.start();

  const server = app.listen(config.port, () => {
    console.log(
      `QuickCart Express Real-Time API listening on http://localhost:${config.port} (autoSim=${simulator.isRunning()})`
    );
  });

  const shutdown = () => {
    simulator.stop();
    broker.closeAll();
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
