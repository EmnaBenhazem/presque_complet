# ya_choumi

Projet SIAPET — Sprint 3 (ML).

Stack : backend Node.js/Express + PostgreSQL, frontend React (MUI), service ML Python.

## Base de données

Un export complet PostgreSQL est fourni : `db_siapet_export.sql`.

Restauration :

```bash
createdb db_siapet
psql -U postgres -d db_siapet -f db_siapet_export.sql
```

Configurer ensuite `backend/.env` (non versionné) :

```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=db_siapet
DB_USER=postgres
DB_PASSWORD=<votre_mot_de_passe>
JWT_SECRET=<votre_secret>
```
# presque_complet
