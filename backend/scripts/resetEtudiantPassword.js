require('dotenv').config();
const bcrypt = require('bcrypt');
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'db_siapet',
  user: process.env.DB_USER || 'postgres',
  password: String(process.env.DB_PASSWORD || ''),
});

// Étudiant déjà rempli (notes + matières + absences) → dashboard peuplé
const account = {
  email: 'amira.gharbi@etud.isetrades.tn',
  password: 'Etudiant2024',
  role: 'ETUDIANT (Réseaux et Sécurité Informatique)',
};

async function reset() {
  const client = await pool.connect();
  try {
    const hash = await bcrypt.hash(account.password, 10);
    const res = await client.query(
      "UPDATE utilisateur SET mot_de_passe = $1 WHERE email = $2 AND type_utilisateur = 'ETUDIANT'",
      [hash, account.email]
    );
    if (res.rowCount > 0) {
      console.log(`✓ ${account.role}`);
      console.log(`  Email:    ${account.email}`);
      console.log(`  Password: ${account.password}\n`);
    } else {
      console.log(`✗ Étudiant introuvable: ${account.email}\n`);
    }
  } finally {
    client.release();
    pool.end();
  }
}

reset();
