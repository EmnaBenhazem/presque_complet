/**
 * Remplit la table objectif_etudiant avec quelques objectifs réalistes et
 * personnalisés par étudiant, pour que la page « Mes Objectifs » ne soit pas
 * vide :
 *   1. Objectif de moyenne (adapté à la moyenne_generale réelle).
 *   2. Valider tous les modules du semestre.
 *   3. Un objectif personnel / projet / santé (varié, certains déjà terminés).
 *
 * Idempotent : ne seede que les étudiants qui n'ont encore AUCUN objectif.
 * Variété déterministe via md5(numero_utilisateur) (stable et reproductible).
 *
 * Usage : node backend/scripts/seedObjectifs.js
 */
const sequelize = require("../config/database");

async function run() {
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS objectif_etudiant (
      id_objectif        SERIAL PRIMARY KEY,
      numero_utilisateur VARCHAR(50) NOT NULL REFERENCES utilisateur(numero_utilisateur) ON DELETE CASCADE,
      titre              VARCHAR(300) NOT NULL,
      categorie          VARCHAR(50) DEFAULT 'Académique',
      description        TEXT,
      echeance           DATE,
      progression        INTEGER DEFAULT 0,
      termine            BOOLEAN DEFAULT false,
      date_creation      TIMESTAMP DEFAULT NOW()
    )
  `);

  console.log("→ Insertion des objectifs (3 par étudiant sans objectif)…");
  await sequelize.query(
    `INSERT INTO objectif_etudiant (numero_utilisateur, titre, categorie, description, echeance, progression, termine)
     SELECT e.numero_utilisateur, t.titre, t.categorie, t.description, t.echeance::date, t.progression, t.termine
     FROM etudiant e
     CROSS JOIN LATERAL (VALUES
       (
         CASE WHEN COALESCE(e.moyenne_generale,10) < 10 THEN 'Atteindre la moyenne générale (10/20)'
              WHEN COALESCE(e.moyenne_generale,10) < 14 THEN 'Atteindre une moyenne générale de 14/20'
              ELSE 'Maintenir une moyenne d''excellence (≥ 16/20)' END,
         'Académique',
         'Moyenne actuelle : ' || round(COALESCE(e.moyenne_generale,10), 2) || '/20.',
         '2026-06-30',
         LEAST(90, GREATEST(10, round(COALESCE(e.moyenne_generale,10) / 20.0 * 100)::int)),
         false
       ),
       (
         'Valider tous les modules du semestre',
         'Académique',
         'Obtenir la moyenne dans toutes les matières et ne rater aucun examen.',
         '2026-06-15',
         LEAST(95, GREATEST(20, round(COALESCE(e.moyenne_generale,10) / 20.0 * 100)::int + 10)),
         false
       ),
       (
         CASE get_byte(decode(md5(e.numero_utilisateur), 'hex'), 0) % 3
           WHEN 0 THEN 'Réaliser un projet personnel'
           WHEN 1 THEN 'Lire 2 livres ce semestre'
           ELSE 'Pratiquer une activité sportive régulière' END,
         CASE get_byte(decode(md5(e.numero_utilisateur), 'hex'), 0) % 3
           WHEN 0 THEN 'Projet' WHEN 1 THEN 'Personnel' ELSE 'Santé' END,
         CASE get_byte(decode(md5(e.numero_utilisateur), 'hex'), 0) % 3
           WHEN 0 THEN 'Mettre en pratique mes compétences sur un projet concret.'
           WHEN 1 THEN 'Développer ma culture et mes connaissances générales.'
           ELSE '3 séances par semaine pour garder la forme et l''équilibre.' END,
         '2026-07-15',
         CASE WHEN get_byte(decode(md5(e.numero_utilisateur), 'hex'), 1) % 5 = 0
              THEN 100
              ELSE (get_byte(decode(md5(e.numero_utilisateur), 'hex'), 2) % 70) + 15 END,
         get_byte(decode(md5(e.numero_utilisateur), 'hex'), 1) % 5 = 0
       )
     ) AS t(titre, categorie, description, echeance, progression, termine)
     WHERE NOT EXISTS (SELECT 1 FROM objectif_etudiant o WHERE o.numero_utilisateur = e.numero_utilisateur)`,
    { type: sequelize.QueryTypes.INSERT }
  );

  const [{ tot }] = await sequelize.query(`SELECT COUNT(*)::int tot FROM objectif_etudiant`, { type: sequelize.QueryTypes.SELECT });
  const [{ nbs }] = await sequelize.query(`SELECT COUNT(DISTINCT numero_utilisateur)::int nbs FROM objectif_etudiant`, { type: sequelize.QueryTypes.SELECT });
  const [{ term }] = await sequelize.query(`SELECT COUNT(*)::int term FROM objectif_etudiant WHERE termine`, { type: sequelize.QueryTypes.SELECT });
  console.log(`✓ Terminé.`);
  console.log(`  Objectifs totaux : ${tot} | étudiants couverts : ${nbs} | dont terminés : ${term}`);
}

run()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("✗ Échec :", err.message);
    console.error(err);
    sequelize.close().finally(() => process.exit(1));
  });
