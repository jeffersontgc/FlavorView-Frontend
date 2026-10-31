import pg from 'pg';
import { E2E_EMAIL_DOMAIN, E2E_PREFIX } from './constants';
import { getE2eDatabaseName, readE2eDatabaseSettings, readServerDatabaseSettings } from './web-be-env';

// Direct access to the E2E database (<POSTGRES_DB>_e2e on the local Postgres): creating it, checking rows the UI
// cannot show, and the teardown. The user's own database is never opened

const MAINTENANCE_DATABASE = 'postgres';
const VALID_DATABASE_NAME = /^[a-z0-9_]+$/;

const connect = async (database: string): Promise<pg.Client> => {
  const settings = readServerDatabaseSettings();
  const client = new pg.Client({ ...settings, database });
  await client.connect();
  return client;
};

export const ensureE2eDatabase = async (): Promise<void> => {
  const name = getE2eDatabaseName();
  if (!VALID_DATABASE_NAME.test(name)) throw new Error('Unexpected E2E database name');
  const client = await connect(MAINTENANCE_DATABASE);
  try {
    const existing = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (existing.rowCount === 0) await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }
};

let pool: pg.Pool | null = null;

export const getE2ePool = (): pg.Pool => {
  pool ??= new pg.Pool({ ...readE2eDatabaseSettings(), max: 4 });
  return pool;
};

export const closeE2ePool = async (): Promise<void> => {
  await pool?.end();
  pool = null;
};

export const queryRows = async <Row extends pg.QueryResultRow>(sql: string, params: unknown[] = []): Promise<Row[]> =>
  (await getE2ePool().query<Row>(sql, params)).rows;

export type ScanRow = {
  status: string;
  photos_count: number;
  provider_job_id: string | null;
  submitted_at: Date | null;
  updated_at: Date;
  failure_reason: string | null;
};

export const readScanRow = async (scanUuid: string): Promise<ScanRow> => {
  const [row] = await queryRows<ScanRow>(
    'SELECT status, photos_count, provider_job_id, submitted_at, updated_at, failure_reason FROM dish_scans WHERE uuid = $1',
    [scanUuid],
  );
  if (!row) throw new Error(`Scan ${scanUuid} not in the database`);
  return row;
};

export const countScanPhotoRows = async (scanUuid: string): Promise<number> => {
  const [row] = await queryRows<{ count: string }>(
    'SELECT COUNT(*) AS count FROM dish_scan_photos p JOIN dish_scans s ON s.id = p.scan_id WHERE s.uuid = $1',
    [scanUuid],
  );
  return Number(row?.count ?? 0);
};

// Deletes every row the suite created. Only e2e- prefixed restaurants and owners (and their cascades), plus the
// root sessions opened since the suite started
export const deleteE2eRows = async (rootEmail: string, since: Date | null): Promise<{ restaurants: number; users: number; sessions: number }> => {
  const client = getE2ePool();
  const users = await client.query(
    `DELETE FROM users WHERE email LIKE $1 AND email LIKE $2`,
    [`${E2E_PREFIX}%`, `%@${E2E_EMAIL_DOMAIN}`],
  );
  // Menu restaurants keep real names for the diner, so they are found by their slug
  const restaurants = await client.query(`DELETE FROM restaurants WHERE name LIKE $1 OR slug LIKE $1`, [`${E2E_PREFIX}%`]);
  const sessions = since
    ? await client.query(
        `DELETE FROM user_sessions WHERE created_at >= $2 AND user_id IN (SELECT id FROM users WHERE email = $1)`,
        [rootEmail, since],
      )
    : { rowCount: 0 };
  return { restaurants: restaurants.rowCount ?? 0, users: users.rowCount ?? 0, sessions: sessions.rowCount ?? 0 };
};
