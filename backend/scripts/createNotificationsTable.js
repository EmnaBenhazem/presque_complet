/**
 * Crée la table notifications si elle n'existe pas (idempotent).
 * À lancer une fois pour initialiser : node scripts/createNotificationsTable.js
 */
require("dotenv").config();
const { Pool } = require("pg");
const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || "db_siapet",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "",
});

async function run() {
  const client = await pool.connect();
  await client.query(`
    CREATE TABLE IF NOT EXISTS notifications (
      id_notification    SERIAL PRIMARY KEY,
      destinataire_role  VARCHAR(50),
      destinataire_user  VARCHAR(50),
      type               VARCHAR(50)  NOT NULL,
      titre              VARCHAR(255) NOT NULL,
      message            TEXT,
      lien               VARCHAR(255),
      icone              VARCHAR(20),
      lu                 BOOLEAN      DEFAULT FALSE,
      date_creation      TIMESTAMP    DEFAULT NOW()
    )
  `);
  await client.query(
    `CREATE INDEX IF NOT EXISTS idx_notifications_role ON notifications(destinataire_role)`,
  );
  await client.query(
    `CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(destinataire_user)`,
  );
  await client.query(
    `CREATE INDEX IF NOT EXISTS idx_notifications_date ON notifications(date_creation DESC)`,
  );
  console.log("✓ Table notifications prête");
  client.release();
  process.exit(0);
}
run().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
