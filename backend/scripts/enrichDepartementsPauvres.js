/**
 * Enrichit les départements "pauvres" (< 3 spécialités) des établissements actifs.
 *
 * Pour chaque département concerné :
 *   - garantit 3 niveaux (Licence Appliquée / Licence Fondamentale / Mastère Pro),
 *     en RÉUTILISANT les niveaux existants par type (pas de doublon).
 *   - garantit 4 spécialités au total (réutilise l'existant, complète avec des
 *     noms réalistes selon le domaine).
 *   - répartit les ÉTUDIANTS EXISTANTS du département sur les spécialités de
 *     niveau LICENCE (round-robin déterministe). Le mastère reste une filière
 *     structurelle (0 étudiant) — AUCUN étudiant fictif n'est créé.
 *
 * Idempotent. Les éléments créés portent la description « auto-enrichi »
 * (permet un nettoyage/réversibilité ciblés).
 *
 * Usage :
 *   node scripts/enrichDepartementsPauvres.js          # tous les établissements actifs
 *   node scripts/enrichDepartementsPauvres.js 58       # un seul établissement (test)
 */
require("dotenv").config();
const { Pool } = require("pg");

const pool = new Pool({
  host: process.env.DB_HOST || "localhost",
  port: parseInt(process.env.DB_PORT || "5432"),
  database: process.env.DB_NAME || "db_siapet",
  user: process.env.DB_USER || "postgres",
  password: process.env.DB_PASSWORD || "",
});

const TAG = "auto-enrichi";

// Spécialités réalistes par domaine (mot-clé trouvé dans le nom du département)
const FIELD_SPECIALITES = {
  informatique: ["Développement des Systèmes d'Information", "Réseaux et Services Informatiques", "Génie Logiciel", "Multimédia et Développement Web"],
  télécom: ["Réseaux et Télécommunications", "Systèmes de Transmission", "Réseaux Mobiles", "Objets Connectés"],
  gestion: ["Gestion des Entreprises", "Comptabilité et Finance", "Marketing et Action Commerciale", "Gestion des Ressources Humaines"],
  mécanique: ["Conception et Fabrication Mécanique", "Maintenance Industrielle", "Énergétique et Thermique", "Construction Mécanique"],
  électrique: ["Électronique et Électrotechnique", "Automatique et Informatique Industrielle", "Systèmes Embarqués", "Énergies Renouvelables"],
  électronique: ["Électronique Industrielle", "Systèmes Embarqués", "Instrumentation et Mesures", "Microélectronique"],
  civil: ["Bâtiment", "Travaux Publics", "Topographie", "Géotechnique"],
  économie: ["Économie Appliquée", "Analyse Économique", "Économie Internationale", "Économie du Développement"],
  droit: ["Droit Privé", "Droit Public", "Droit des Affaires", "Droit International"],
  commerce: ["Commerce International", "Distribution et Vente", "E-Commerce", "Négociation Commerciale"],
  finance: ["Finance d'Entreprise", "Banque et Assurance", "Finance de Marché", "Audit et Contrôle"],
  marketing: ["Marketing Digital", "Communication d'Entreprise", "Études de Marché", "Marketing International"],
  chimie: ["Génie Chimique", "Procédés Industriels", "Contrôle Qualité", "Chimie Analytique"],
  biologie: ["Biotechnologie", "Microbiologie Appliquée", "Biochimie", "Biologie Moléculaire"],
  langue: ["Langues Appliquées aux Affaires", "Traduction", "Communication Interculturelle", "Anglais des Affaires"],
  mathématiques: ["Mathématiques Appliquées", "Statistique et Analyse de Données", "Modélisation", "Recherche Opérationnelle"],
  physique: ["Physique Appliquée", "Énergétique", "Matériaux", "Instrumentation"],
  agro: ["Productions Végétales", "Productions Animales", "Agro-Industrie", "Agronomie"],
  textile: ["Génie Textile", "Habillement et Mode", "Maille et Confection", "Matériaux Textiles"],
  tourisme: ["Gestion Hôtelière", "Animation Touristique", "Guidage et Patrimoine", "E-Tourisme"],
};

function domaine(nomDept) {
  return (
    nomDept
      .replace(/^(d[ée]partement|dpt\.?|génie|sciences?)\s+(de\s+|des\s+|du\s+|d['’])?/i, "")
      .trim() || nomDept
  );
}

function specialitesPour(nomDept) {
  const n = nomDept.toLowerCase();
  for (const [k, v] of Object.entries(FIELD_SPECIALITES)) {
    if (n.includes(k)) return v.slice();
  }
  const d = domaine(nomDept);
  return [
    `${d} — Parcours Général`,
    `${d} — Parcours Professionnel`,
    `${d} — Parcours Approfondi`,
    `${d} — Parcours International`,
  ];
}

function abbr(nom) {
  const stop = new Set(["et", "de", "des", "du", "la", "le", "les", "aux", "en", "d", "l"]);
  const mots = nom.replace(/[—'’\-]/g, " ").split(/\s+/).filter((m) => m && !stop.has(m.toLowerCase()));
  return (mots.map((m) => m[0]).join("").toUpperCase() || "SP").slice(0, 4);
}

// Réutilise un niveau du département par TYPE, sinon le crée.
async function ensureNiveau(client, idDept, type, nomCreate, counters) {
  const r = await client.query(
    `SELECT id_niveau FROM niveau WHERE id_departement=$1 AND type_niveau=$2 ORDER BY id_niveau LIMIT 1`,
    [idDept, type]
  );
  if (r.rows.length) return r.rows[0].id_niveau;
  const ins = await client.query(
    `INSERT INTO niveau (type_niveau, nom_niveau, duree_annees, description, id_departement, archived)
     VALUES ($1, $2, $3, $4, $5, false) RETURNING id_niveau`,
    [type, nomCreate, type.startsWith("MASTER") ? 2 : 3, TAG, idDept]
  );
  counters.niveaux++;
  return ins.rows[0].id_niveau;
}

async function main() {
  const onlyEtab = process.argv[2] ? parseInt(process.argv[2]) : null;
  const client = await pool.connect();
  const counters = { depts: 0, niveaux: 0, specs: 0, students: 0 };

  try {
    const { rows: depts } = await client.query(
      `WITH dep_spec AS (
         SELECT d.id_departement, d.id_etablissement, d.nom_departement, d.code_departement,
                COUNT(DISTINCT s.id_specialite) nb_spec
         FROM departement d
         JOIN directeur_etablissement de ON de.id_etablissement = d.id_etablissement
         LEFT JOIN niveau n ON n.id_departement = d.id_departement
         LEFT JOIN specialite s ON s.id_niveau = n.id_niveau
         WHERE (d.archived IS NULL OR d.archived = false)
           ${onlyEtab ? "AND d.id_etablissement = " + onlyEtab : ""}
         GROUP BY d.id_departement, d.id_etablissement, d.nom_departement, d.code_departement
       )
       SELECT * FROM dep_spec WHERE nb_spec < 3 ORDER BY id_etablissement, id_departement`
    );

    console.log(`Départements pauvres à enrichir : ${depts.length}${onlyEtab ? " (étab " + onlyEtab + ")" : ""}\n`);

    for (const d of depts) {
      await client.query("BEGIN");
      const dom = domaine(d.nom_departement);

      // 3 niveaux (réutilisés par type)
      const nA = await ensureNiveau(client, d.id_departement, "LICENCE_APPLIQUEE", `Licence Appliquée en ${dom}`, counters);
      const nB = await ensureNiveau(client, d.id_departement, "LICENCE", `Licence Fondamentale en ${dom}`, counters);
      const nC = await ensureNiveau(client, d.id_departement, "MASTER_PROFESSIONNEL", `Mastère Professionnel en ${dom}`, counters);
      const slots = [nA, nA, nB, nC]; // 2 licence appliquée, 1 licence, 1 mastère

      // Spécialités existantes
      const { rows: exSpecs } = await client.query(
        `SELECT lower(s.nom_specialite) nom FROM specialite s
         JOIN niveau n ON s.id_niveau = n.id_niveau WHERE n.id_departement = $1`,
        [d.id_departement]
      );
      const existingNames = new Set(exSpecs.map((s) => s.nom));
      const existingCount = exSpecs.length;

      // Compléter jusqu'à 4 spécialités au total
      const pool = specialitesPour(d.nom_departement).filter((nm) => !existingNames.has(nm.toLowerCase()));
      let pi = 0;
      for (let k = existingCount; k < 4; k++) {
        const nom = pool[pi++] || `${dom} — Spécialité ${k + 1}`;
        const code = `${d.code_departement}-${abbr(nom)}-${k + 1}`.slice(0, 30);
        const exists = await client.query(`SELECT 1 FROM specialite WHERE code_specialite=$1`, [code]);
        if (exists.rows.length) continue;
        await client.query(
          `INSERT INTO specialite (nom_specialite, code_specialite, description, nombre_credits, duree_formation, id_niveau, archived)
           VALUES ($1, $2, $3, 180, '3 ans', $4, false)`,
          [nom, code, TAG, slots[k]]
        );
        counters.specs++;
      }

      // Spécialités de niveau LICENCE (existantes + créées) → pool de répartition
      const { rows: licSpecs } = await client.query(
        `SELECT s.id_specialite FROM specialite s
         JOIN niveau n ON s.id_niveau = n.id_niveau
         WHERE n.id_departement = $1 AND n.type_niveau IN ('LICENCE_APPLIQUEE','LICENCE')
         ORDER BY s.id_specialite`,
        [d.id_departement]
      );
      const licIds = licSpecs.map((r) => r.id_specialite);

      // Répartir les étudiants existants du département sur ces spécialités licence
      if (licIds.length) {
        const { rows: studs } = await client.query(
          `SELECT et.numero_utilisateur FROM etudiant et
           JOIN specialite s ON et.id_specialite = s.id_specialite
           JOIN niveau n ON s.id_niveau = n.id_niveau
           WHERE n.id_departement = $1 ORDER BY et.numero_utilisateur`,
          [d.id_departement]
        );
        for (let i = 0; i < studs.length; i++) {
          await client.query(`UPDATE etudiant SET id_specialite = $1 WHERE numero_utilisateur = $2`, [
            licIds[i % licIds.length],
            studs[i].numero_utilisateur,
          ]);
        }
        counters.students += studs.length;
      }

      counters.depts++;
      await client.query("COMMIT");
      if (onlyEtab || counters.depts % 25 === 0) {
        console.log(`  [${counters.depts}/${depts.length}] ${d.nom_departement} (étab ${d.id_etablissement})`);
      }
    }

    console.log(
      `\n✓ Terminé : ${counters.depts} départements | +${counters.niveaux} niveaux | +${counters.specs} spécialités | ${counters.students} étudiants répartis`
    );
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Erreur:", e.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();
