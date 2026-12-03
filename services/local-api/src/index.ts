import path from 'node:path';
import { createDatabase } from './db.ts';
import { createLeadPilotServer } from './server.ts';

const port = Number(process.env.PORT || 8080);
const dbPath =
  process.env.LEADPILOT_SQLITE_PATH ||
  path.resolve(process.cwd(), 'data', 'leadpilot.sqlite');

const db = createDatabase(dbPath);
const server = createLeadPilotServer(db);

server.listen(port, () => {
  console.log(`LeadPilot Local API listening on http://localhost:${port}/api/v1 (DEMO mode, external outbound DISABLED)`);
});
