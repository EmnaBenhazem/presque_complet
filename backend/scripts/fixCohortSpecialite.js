require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'db_siapet',
  user: process.env.DB_USER || 'postgres',
  password: String(process.env.DB_PASSWORD || ''),
});

// Réaligne les étudiants déclarés en spécialité 1053 (Réseaux et Sécurité)
// mais dont TOUTES les notes portent sur des matières de la spécialité 1054
// (Systèmes Embarqués et IoT). Sans cette correction, la moyenne de classe du
// radar est calculée sur la spécialité déclarée (1053) et ne correspond à
// aucune matière de l'étudiant → ligne "Moyenne classe" à 0.
async function fix() {
  const client = await pool.connect();
  try {
    const { rows } = await client.query(`
      UPDATE etudiant e
      SET id_specialite = 1054
      WHERE e.id_specialite = 1053
        AND e.numero_utilisateur IN (
          SELECT ne.numero_utilisateur
          FROM note_etudiant ne
          JOIN evaluation ev ON ev.id_evaluation = ne.id_evaluation
          JOIN matiere m ON m.id_matiere = ev.id_matiere
          GROUP BY ne.numero_utilisateur
          HAVING bool_and(m.id_specialite = 1054)
        )
      RETURNING e.numero_utilisateur
    `);
    console.log(`✓ ${rows.length} étudiant(s) réaligné(s) de la spécialité 1053 vers 1054`);
    rows.forEach(r => console.log(`  - ${r.numero_utilisateur}`));
  } finally {
    client.release();
    pool.end();
  }
}

fix();
