/**
 * Resynchronise TOUTES les séquences auto-incrément (SERIAL) sur MAX(colonne).
 *
 * Nécessaire après un import SQL en masse : les lignes sont insérées avec des
 * ids explicites mais les séquences ne sont pas mises à jour → la prochaine
 * insertion réutilise un id existant → erreur « clé dupliquée (..._pkey) ».
 *
 * Idempotent et sans risque : ne modifie aucune donnée, ajuste seulement le
 * compteur des séquences.
 *
 * Usage : node backend/scripts/resyncSequences.js
 */
const sequelize = require("../config/database");

async function run() {
  // Toutes les colonnes alimentées par une séquence (nextval)
  const cols = await sequelize.query(
    `SELECT c.table_name, c.column_name,
            pg_get_serial_sequence(quote_ident(c.table_name), c.column_name) AS seq
     FROM information_schema.columns c
     WHERE c.table_schema = 'public'
       AND c.column_default LIKE 'nextval(%'`,
    { type: sequelize.QueryTypes.SELECT }
  );

  let fixed = 0;
  for (const { table_name, column_name, seq } of cols) {
    if (!seq) continue;
    try {
      // is_called = false si la table est vide → la prochaine valeur sera 1
      const [r] = await sequelize.query(
        `SELECT setval('${seq}',
           COALESCE((SELECT MAX(${column_name}) FROM ${table_name}), 1),
           (SELECT MAX(${column_name}) FROM ${table_name}) IS NOT NULL) AS val`,
        { type: sequelize.QueryTypes.SELECT }
      );
      console.log(`  ${table_name}.${column_name} → ${r.val}`);
      fixed++;
    } catch (e) {
      console.log(`  ⚠️  ${table_name}.${column_name} ignoré (${e.message})`);
    }
  }

  console.log(`\n🎉 ${fixed} séquence(s) resynchronisée(s).`);
}

run()
  .then(() => sequelize.close())
  .catch((err) => { console.error("❌", err.message); sequelize.close(); process.exit(1); });
