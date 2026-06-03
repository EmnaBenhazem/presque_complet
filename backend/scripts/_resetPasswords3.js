const bcrypt = require('bcrypt');
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({ host: 'localhost', port: 5432, database: 'db_siapet', user: 'postgres', password: '123456' });

async function run() {
  const client = await pool.connect();
  try {
    const accounts = [
      { id: 'DIR-069',               pwd: 'Directeur2024'  },
      { id: 'USR-ENS-1777928650061', pwd: 'Enseignant2024' },
      { id: 'ETU-001',               pwd: 'Etudiant2024'   },
    ];
    for (const a of accounts) {
      const hash = await bcrypt.hash(a.pwd, 10);
      const res = await client.query(
        'UPDATE utilisateur SET mot_de_passe = $1 WHERE numero_utilisateur = $2',
        [hash, a.id]
      );
      console.log('OK ' + a.id + ' (' + res.rowCount + ' row) -> ' + a.pwd);
    }
  } finally {
    client.release();
    pool.end();
  }
}
run();
