-- Swap: matières actuellement dans Réseaux & Sécurité (1053) → Systèmes Embarqués IoT (1054)
UPDATE matiere SET id_specialite = 1054 WHERE id_matiere IN (25, 26, 27, 28);

-- Swap: matières actuellement dans Systèmes Embarqués IoT (1054) → Réseaux & Sécurité (1053)
UPDATE matiere SET id_specialite = 1053 WHERE id_matiere IN (29, 30, 31);

-- Renommer les 4 matières de Systèmes Embarqués & IoT
UPDATE matiere SET nom_matiere = 'Systemes Embarques et Microcontroleurs', code_matiere = 'SEM-301' WHERE id_matiere = 25;
UPDATE matiere SET nom_matiere = 'Programmation Temps Reel',               code_matiere = 'PTR-302' WHERE id_matiere = 26;
UPDATE matiere SET nom_matiere = 'IoT et Protocoles de Communication',     code_matiere = 'IOT-303' WHERE id_matiere = 27;
UPDATE matiere SET nom_matiere = 'Electronique Numerique et Capteurs',     code_matiere = 'ENC-304' WHERE id_matiere = 28;

-- Ajouter une 4e matiere pour Reseaux & Securite (3 seulement apres le swap)
INSERT INTO matiere (nom_matiere, code_matiere, coefficient, id_specialite, semestre, annee_universitaire)
SELECT 'Cryptographie et Protocoles Securises', 'CPS-302', 1.5, 1053, 2, '2025-2026'
WHERE NOT EXISTS (SELECT 1 FROM matiere WHERE code_matiere = 'CPS-302');

-- Verification finale
SELECT s.nom_specialite, m.id_matiere, m.nom_matiere, m.code_matiere, m.semestre
FROM matiere m
JOIN specialite s ON s.id_specialite = m.id_specialite
WHERE m.id_specialite IN (1053, 1054)
ORDER BY s.nom_specialite, m.semestre, m.nom_matiere;
