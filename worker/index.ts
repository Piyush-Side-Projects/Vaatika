// Worker entry: /api/* goes to the API, everything else to the static app in ./dist.
import { handle } from './api.ts';
import type { Env } from './types.ts';
import init from '../migrations/0001_init.sql';
import photoFiles from '../migrations/0002_photo_files.sql';
import deadPlantsUnits from '../migrations/0003_dead_plants_units.sql';
import unifiedInventory from '../migrations/0004_unified_inventory.sql';
import dropDeletedItemPurchases from '../migrations/0005_drop_deleted_item_purchases.sql';
import careBatches from '../migrations/0006_care_batches.sql';

// Add new migration files here as well as in ./migrations, in order.
const MIGRATIONS = [
  { name: '0001_init.sql', sql: init },
  { name: '0002_photo_files.sql', sql: photoFiles },
  { name: '0003_dead_plants_units.sql', sql: deadPlantsUnits },
  { name: '0004_unified_inventory.sql', sql: unifiedInventory },
  { name: '0005_drop_deleted_item_purchases.sql', sql: dropDeletedItemPurchases },
  { name: '0006_care_batches.sql', sql: careBatches },
];

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api' || pathname.startsWith('/api/')) return handle(request, env, MIGRATIONS);
    return env.ASSETS ? env.ASSETS.fetch(request) : new Response('Not found', { status: 404 });
  },
};
