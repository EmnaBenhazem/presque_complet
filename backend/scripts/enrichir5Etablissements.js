/**
 * Crée des spécialités thématiques + matières « métier » pour les 5
 * établissements qui n'avaient aucune spécialité, puis réassigne leurs
 * étudiants (qui pointaient vers des spécialités d'autres établissements) sur
 * ces nouvelles spécialités locales.
 *
 * Ensuite, les scripts du pipeline complètent le reste :
 *   - enrichMatieresTransversales.js  → matières transversales jusqu'à 7/sem
 *   - completerEnseignantsToutesSpecialites.js → profs domaine + transversaux
 *   - affecterProfsSurnumeraires.js    → co-enseignement (aucun prof vide)
 *
 * Idempotent : ne recrée pas une spécialité dont le code existe déjà.
 *
 * Usage : node backend/scripts/enrichir5Etablissements.js
 */
const sequelize = require("../config/database");

const sem = (nom, coef) => ({ nom: `Séminaire de Spécialisation : ${nom}`, semestre: 2, coef });
// Construit les 7 matières cœur : 3 en S1, 3 en S2 + séminaire
const core = (nom, s1, s2) => [
  ...s1.map((m) => ({ nom: m[0], semestre: 1, coef: m[1] })),
  ...s2.map((m) => ({ nom: m[0], semestre: 2, coef: m[1] })),
  sem(nom, 1.5),
];

const DATA = [
  { etab: 154, specs: [
    { niveau: 916, code: "JRN", credits: 180, duree: "3 ans", nom: "Journalisme et Médias",
      core: core("Journalisme et Médias",
        [["Introduction au Journalisme",3.0],["Techniques de Rédaction Journalistique",2.5],["Histoire des Médias",2.0]],
        [["Reportage et Enquête",3.0],["Médias Audiovisuels",2.5],["Déontologie de l'Information",2.0]]) },
    { niveau: 917, code: "JIN", credits: 120, duree: "2 ans", nom: "Journalisme d'Investigation",
      core: core("Journalisme d'Investigation",
        [["Méthodes d'Investigation",3.0],["Journalisme de Données",2.5],["Droit des Médias",2.0]],
        [["Sources et Vérification de l'Information",3.0],["Récit et Long Format",2.5],["Sécurité Numérique du Journaliste",2.0]]) },
    { niveau: 919, code: "CRP", credits: 180, duree: "3 ans", nom: "Communication et Relations Publiques",
      core: core("Communication et Relations Publiques",
        [["Fondements de la Communication",3.0],["Relations Publiques",2.5],["Rédaction Professionnelle",2.0]],
        [["Communication de Crise",3.0],["Événementiel et Médiation",2.5],["Stratégies de Marque",2.0]]) },
    { niveau: 920, code: "CNS", credits: 120, duree: "2 ans", nom: "Communication Numérique et Stratégique",
      core: core("Communication Numérique et Stratégique",
        [["Stratégie de Communication Digitale",3.0],["Community Management",2.5],["Analyse d'Audience",2.0]],
        [["Marketing de Contenu",3.0],["Communication Institutionnelle",2.5],["Réputation et Influence en Ligne",2.0]]) },
    { niveau: 922, code: "DJN", credits: 120, duree: "2 ans", nom: "Data Journalisme et Médias Numériques",
      core: core("Data Journalisme et Médias Numériques",
        [["Datavisualisation",3.0],["Collecte et Traitement de Données",2.5],["Journalisme Web",2.0]],
        [["Cartographie de l'Information",3.0],["Open Data et Sources Ouvertes",2.5],["Récit Interactif et Multimédia",2.0]]) },
  ]},
  { etab: 5, specs: [
    { niveau: 43, code: "LSH", credits: 120, duree: "2 ans", nom: "Lettres et Sciences Humaines (Cycle Préparatoire)",
      core: core("Lettres et Sciences Humaines",
        [["Littérature Générale",3.0],["Philosophie",2.5],["Histoire des Idées",2.0]],
        [["Méthodologie de la Dissertation",3.0],["Culture Générale",2.5],["Stylistique et Analyse de Texte",2.0]]) },
    { niveau: 44, code: "LEA", credits: 120, duree: "2 ans", nom: "Langues Étrangères Appliquées (Cycle Préparatoire)",
      core: core("Langues Étrangères Appliquées",
        [["Langue et Grammaire",3.0],["Traduction Générale",2.5],["Phonétique",2.0]],
        [["Civilisation Étrangère",3.0],["Expression Écrite et Orale",2.5],["Linguistique Appliquée",2.0]]) },
  ]},
  { etab: 155, specs: [
    { niveau: 923, code: "STAPS", credits: 120, duree: "2 ans", nom: "Sciences et Techniques des Activités Physiques et Sportives",
      core: core("Sciences et Techniques des APS",
        [["Physiologie de l'Effort",3.0],["Biomécanique du Mouvement",2.5],["Théorie de l'Entraînement",2.0]],
        [["Préparation Physique",3.0],["Psychologie du Sport",2.5],["Évaluation de la Performance",2.0]]) },
    { niveau: 925, code: "MSL", credits: 180, duree: "3 ans", nom: "Management du Sport et des Loisirs",
      core: core("Management du Sport et des Loisirs",
        [["Introduction au Management du Sport",3.0],["Économie du Sport",2.5],["Sociologie du Sport",2.0]],
        [["Gestion des Équipements Sportifs",3.0],["Marketing Sportif",2.5],["Animation et Loisirs",2.0]]) },
    { niveau: 927, code: "MOS", credits: 120, duree: "2 ans", nom: "Management des Organisations Sportives",
      core: core("Management des Organisations Sportives",
        [["Stratégie des Organisations Sportives",3.0],["Droit du Sport",2.5],["Gestion de Projet Événementiel",2.0]],
        [["Sponsoring et Partenariats",3.0],["Gouvernance du Sport",2.5],["Management des Ressources Humaines",2.0]]) },
  ]},
  { etab: 157, specs: [
    { niveau: 929, code: "HCT", credits: 180, duree: "3 ans", nom: "Histoire Contemporaine de la Tunisie",
      core: core("Histoire Contemporaine de la Tunisie",
        [["Tunisie Précoloniale",3.0],["Le Mouvement National",2.5],["Sources de l'Histoire Contemporaine",2.0]],
        [["La Tunisie Indépendante",3.0],["Histoire Économique et Sociale",2.5],["Méthodologie Historique",2.0]]) },
    { niveau: 930, code: "PHT", credits: 120, duree: "2 ans", nom: "Patrimoine et Histoire du Temps Présent",
      core: core("Patrimoine et Histoire du Temps Présent",
        [["Histoire du Temps Présent",3.0],["Patrimoine et Mémoire",2.5],["Historiographie",2.0]],
        [["Valorisation du Patrimoine",3.0],["Histoire Orale",2.5],["Médiation Culturelle",2.0]]) },
    { niveau: 931, code: "AGD", credits: 180, duree: "3 ans", nom: "Archivistique et Gestion Documentaire",
      core: core("Archivistique et Gestion Documentaire",
        [["Introduction à l'Archivistique",3.0],["Records Management",2.5],["Diplomatique et Paléographie",2.0]],
        [["Archives Numériques",3.0],["Classement et Description",2.5],["Cadre Juridique des Archives",2.0]]) },
    { niveau: 932, code: "AMN", credits: 120, duree: "2 ans", nom: "Archives et Mémoire Nationale",
      core: core("Archives et Mémoire Nationale",
        [["Politique des Archives Nationales",3.0],["Conservation Préventive",2.5],["Mémoire et Identité Nationale",2.0]],
        [["Archives Audiovisuelles",3.0],["Numérisation du Patrimoine Documentaire",2.5],["Accès et Communicabilité",2.0]]) },
  ]},
  { etab: 156, specs: [
    { niveau: 926, code: "ESI", credits: 180, duree: "3 ans", nom: "Éducation Spécialisée et Inclusion",
      core: core("Éducation Spécialisée et Inclusion",
        [["Fondements de l'Éducation Spécialisée",3.0],["Psychologie du Développement",2.5],["Handicap et Société",2.0]],
        [["Pédagogie Adaptée",3.0],["Communication Alternative",2.5],["Projet Éducatif Individualisé",2.0]]) },
    { niveau: 928, code: "RAH", credits: 120, duree: "2 ans", nom: "Réhabilitation et Accompagnement du Handicap",
      core: core("Réhabilitation et Accompagnement du Handicap",
        [["Approches de la Réhabilitation",3.0],["Ergothérapie et Autonomie",2.5],["Neuropsychologie",2.0]],
        [["Accompagnement Social et Professionnel",3.0],["Technologies d'Assistance",2.5],["Évaluation Fonctionnelle",2.0]]) },
  ]},
];

async function run() {
  const [{ mx }] = await sequelize.query(`SELECT COALESCE(MAX(id_specialite),0)::int mx FROM specialite`, { type: sequelize.QueryTypes.SELECT });
  let nextId = mx + 1;

  let nbSpec = 0, nbMat = 0, nbStudents = 0;

  await sequelize.transaction(async (t) => {
    for (const { etab, specs } of DATA) {
      const newSpecIds = [];
      for (const sp of specs) {
        const code = `${sp.code}-${sp.niveau}`;
        // idempotence : si le code existe déjà, on le réutilise
        const exist = await sequelize.query(
          `SELECT id_specialite FROM specialite WHERE code_specialite = $1`,
          { bind: [code], type: sequelize.QueryTypes.SELECT, transaction: t }
        );
        let idSpec;
        if (exist.length > 0) {
          idSpec = exist[0].id_specialite;
        } else {
          idSpec = nextId++;
          await sequelize.query(
            `INSERT INTO specialite (id_specialite, nom_specialite, code_specialite, description, nombre_credits, duree_formation, id_niveau, archived)
             VALUES ($1,$2,$3,$4,$5,$6,$7,false)`,
            { bind: [idSpec, sp.nom, code, `Spécialité : ${sp.nom}`, sp.credits, sp.duree, sp.niveau],
              type: sequelize.QueryTypes.INSERT, transaction: t }
          );
          nbSpec++;
          // matières cœur
          let seq = 0;
          for (const m of sp.core) {
            seq++;
            await sequelize.query(
              `INSERT INTO matiere (nom_matiere, code_matiere, coefficient, id_specialite, semestre, annee_universitaire, description)
               VALUES ($1,$2,$3,$4,$5,'2025-2026',$6)`,
              { bind: [m.nom, `${sp.code}${seq}-${idSpec}`, m.coef, idSpec, m.semestre, `Matière de la spécialité ${sp.nom}`],
                type: sequelize.QueryTypes.INSERT, transaction: t }
            );
            nbMat++;
          }
        }
        newSpecIds.push(idSpec);
      }

      // Réassigner les étudiants de l'établissement sur les nouvelles spécialités (round-robin)
      const students = await sequelize.query(
        `SELECT numero_utilisateur FROM etudiant WHERE id_etablissement = $1 ORDER BY numero_utilisateur`,
        { bind: [etab], type: sequelize.QueryTypes.SELECT, transaction: t }
      );
      for (let i = 0; i < students.length; i++) {
        await sequelize.query(
          `UPDATE etudiant SET id_specialite = $1 WHERE numero_utilisateur = $2`,
          { bind: [newSpecIds[i % newSpecIds.length], students[i].numero_utilisateur],
            type: sequelize.QueryTypes.UPDATE, transaction: t }
        );
        nbStudents++;
      }
    }

    // Réaligner la séquence de specialite si elle existe
    await sequelize.query(
      `SELECT setval(pg_get_serial_sequence('specialite','id_specialite'),
              (SELECT MAX(id_specialite) FROM specialite))
       WHERE pg_get_serial_sequence('specialite','id_specialite') IS NOT NULL`,
      { transaction: t }
    ).catch(() => {});
  });

  console.log(`✓ Création terminée.`);
  console.log(`  Spécialités créées : ${nbSpec}`);
  console.log(`  Matières cœur créées : ${nbMat}`);
  console.log(`  Étudiants réassignés : ${nbStudents}`);
}

run()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("✗ Échec :", err.message);
    console.error(err);
    sequelize.close().finally(() => process.exit(1));
  });
