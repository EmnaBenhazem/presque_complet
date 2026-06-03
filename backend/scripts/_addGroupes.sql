-- 1. Ajouter colonne groupe
ALTER TABLE etudiant ADD COLUMN IF NOT EXISTS groupe VARCHAR(10) DEFAULT 'G1';

-- 2. Repartir specialite 1053 en 3 groupes (~33 chacun)
WITH numbered AS (
  SELECT numero_utilisateur,
         ROW_NUMBER() OVER (ORDER BY numero_utilisateur) AS rn
  FROM etudiant WHERE id_specialite = 1053
)
UPDATE etudiant e SET groupe =
  CASE WHEN n.rn <= 34 THEN 'G1'
       WHEN n.rn <= 67 THEN 'G2'
       ELSE 'G3' END
FROM numbered n WHERE e.numero_utilisateur = n.numero_utilisateur;

-- 3. Repartir specialite 1054 en 3 groupes (~33 chacun)
WITH numbered AS (
  SELECT numero_utilisateur,
         ROW_NUMBER() OVER (ORDER BY numero_utilisateur) AS rn
  FROM etudiant WHERE id_specialite = 1054
)
UPDATE etudiant e SET groupe =
  CASE WHEN n.rn <= 34 THEN 'G1'
       WHEN n.rn <= 67 THEN 'G2'
       ELSE 'G3' END
FROM numbered n WHERE e.numero_utilisateur = n.numero_utilisateur;

-- Verification
SELECT id_specialite, groupe, COUNT(*) as nb
FROM etudiant WHERE id_specialite IN (1053, 1054)
GROUP BY id_specialite, groupe ORDER BY id_specialite, groupe;
