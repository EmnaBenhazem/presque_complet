/**
 * Régénère les emails des étudiants au format réaliste : prenom.nom@gmail.com
 *
 * - minuscules, sans accents, caractères spéciaux/espaces supprimés
 * - gestion des doublons : prenom.nom, prenom.nom1, prenom.nom2, …
 * - ne touche QUE les comptes ETUDIANT (les emails des admins / recteurs /
 *   directeurs / enseignants sont préservés et réservés pour éviter les collisions)
 * - met aussi à jour la table `etudiant.email_etudiant` si la colonne existe
 *
 * ⚠️ L'email est l'identifiant de connexion : après exécution, les étudiants
 *    se connectent avec leur nouvel email.
 *
 * Usage :
 *   node backend/scripts/fixEmailsEtudiants.js          (applique)
 *   node backend/scripts/fixEmailsEtudiants.js --dry    (simulation, n'écrit rien)
 */
const sequelize = require("../config/database");

const DRY_RUN = process.argv.includes("--dry");
const DOMAIN = "gmail.com";

// nettoie une chaîne pour un email : minuscule, sans accents, alphanumérique
const slug = (s) =>
  (s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

async function columnExists(table, column) {
  const rows = await sequelize.query(
    `SELECT 1 FROM information_schema.columns WHERE table_name = $1 AND column_name = $2`,
    { bind: [table, column], type: sequelize.QueryTypes.SELECT }
  );
  return rows.length > 0;
}

async function run() {
  // Cibler UNIQUEMENT les étudiants dont l'email n'est pas déjà un @gmail.com
  // propre (ex. les comptes récents en ...ETU...@etudiant.tn). Les autres
  // (prenom.nom@gmail.com déjà existants) ne sont pas touchés et sont réservés.
  const isBad = (email) => !email || !/@gmail\.com$/i.test(email.trim());

  // 1. Tous les emails déjà attribués (tous rôles) → réservés pour éviter les collisions
  const all = await sequelize.query(
    `SELECT numero_utilisateur, type_utilisateur, email FROM utilisateur WHERE email IS NOT NULL`,
    { type: sequelize.QueryTypes.SELECT }
  );
  const taken = new Set(
    all
      .filter((u) => !(u.type_utilisateur === "ETUDIANT" && isBad(u.email)))
      .map((u) => u.email.toLowerCase())
  );

  // 2. Étudiants à corriger (email manquant ou non-@gmail.com), ordre stable
  const etudiants = await sequelize.query(
    `SELECT numero_utilisateur, nom, prenom, email
     FROM utilisateur
     WHERE type_utilisateur = 'ETUDIANT'
       AND (email IS NULL OR email NOT ILIKE '%@gmail.com')
     ORDER BY numero_utilisateur`,
    { type: sequelize.QueryTypes.SELECT }
  );

  const hasEmailEtudiant = await columnExists("etudiant", "email_etudiant");

  let changed = 0, unchanged = 0;
  const updates = [];

  for (const e of etudiants) {
    let base = `${slug(e.prenom)}.${slug(e.nom)}`;
    if (base === ".") base = slug(e.numero_utilisateur) || "etudiant";

    // Trouver une variante libre
    let candidate = `${base}@${DOMAIN}`;
    let n = 1;
    while (taken.has(candidate.toLowerCase())) {
      candidate = `${base}${n}@${DOMAIN}`;
      n++;
    }
    taken.add(candidate.toLowerCase());

    if ((e.email || "").toLowerCase() === candidate.toLowerCase()) {
      unchanged++;
      continue;
    }
    updates.push({ numero: e.numero_utilisateur, old: e.email, neu: candidate });
  }

  console.log(`👨‍🎓 Étudiants ciblés (email non-@gmail.com) : ${etudiants.length}`);
  console.log(`✅ Déjà corrects : ${unchanged}`);
  console.log(`✏️  À mettre à jour : ${updates.length}`);
  updates.slice(0, 15).forEach((u) =>
    console.log(`   ${u.old || "(vide)"}  →  ${u.neu}`)
  );
  if (updates.length > 15) console.log(`   … (+${updates.length - 15})`);

  if (DRY_RUN) {
    console.log("\n🔎 Mode simulation (--dry) : aucune modification enregistrée.");
    return;
  }

  // Écriture par lots groupés (rapide) dans une transaction unique
  const CHUNK = 500;
  const bulkUpdate = async (table, col, t) => {
    for (let i = 0; i < updates.length; i += CHUNK) {
      const slice = updates.slice(i, i + CHUNK);
      const values = slice.map((_, k) => `($${k * 2 + 1}, $${k * 2 + 2})`).join(", ");
      const binds = slice.flatMap((u) => [u.numero, u.neu]);
      await sequelize.query(
        `UPDATE ${table} AS x SET ${col} = v.email
         FROM (VALUES ${values}) AS v(numero, email)
         WHERE x.numero_utilisateur = v.numero`,
        { bind: binds, transaction: t }
      );
    }
  };

  const t = await sequelize.transaction();
  try {
    await bulkUpdate("utilisateur", "email", t);
    if (hasEmailEtudiant) await bulkUpdate("etudiant", "email_etudiant", t);
    await t.commit();
    changed = updates.length;
  } catch (err) {
    await t.rollback();
    throw err;
  }

  console.log(`\n🎉 Terminé : ${changed} email(s) mis à jour.`);
}

run()
  .then(() => sequelize.close())
  .catch((err) => {
    console.error("❌ Erreur :", err);
    sequelize.close();
    process.exit(1);
  });
