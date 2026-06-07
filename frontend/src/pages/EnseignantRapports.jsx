import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Grid, IconButton, Tooltip, CircularProgress,
  Chip, Button, Divider, TextField, MenuItem,
} from '@mui/material';
import { ArrowBack, FileDownload, PictureAsPdf, Description, FilterList } from '@mui/icons-material';
import Papa from 'papaparse';
import api from '../services/api';

const C = {
  primary:   '#1A3A6B',
  secondary: '#4D9FFF',
  success:   '#06D6A0',
  warning:   '#FF6B35',
  danger:    '#EF4444',
  purple:    '#7B2CBF',
};

const moyColor = (m) => m >= 14 ? C.success : m >= 12 ? C.secondary : m >= 10 ? C.warning : C.danger;
const tauxColor = (t) => t >= 70 ? C.success : t >= 50 ? C.warning : C.danger;

const esc = (v) => String(v ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

const EMPTY_FILTERS = { spec: '', niveau: '', groupe: '' };

export default function EnseignantRapports() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [stats, setStats] = useState(null);
  const [classes, setClasses] = useState([]);
  const [aRisque, setARisque] = useState([]);

  // Options de filtre
  const [specOptions, setSpecOptions] = useState([]);   // [{ id_specialite, nom_specialite, type_niveau }]
  const [groupesParSpec, setGroupesParSpec] = useState([]); // [{ id_specialite, groupe, nb_etudiants }]

  // Filtres saisis (brouillon) et périmètre appliqué
  const [draft, setDraft] = useState(EMPTY_FILTERS);
  const [scope, setScope] = useState(EMPTY_FILTERS);

  // Charge stats / classes / à-risque selon les filtres f
  const load = async (f) => {
    const params = new URLSearchParams();
    if (f.spec)   params.set('id_specialite', f.spec);
    if (f.niveau) params.set('type_niveau', f.niveau);
    if (f.groupe) params.set('groupe', f.groupe);
    const pmQuery = f.niveau ? `?type_niveau=${encodeURIComponent(f.niveau)}` : '';

    const [s, p, r] = await Promise.all([
      api.get(`/enseignant/dashboard/stats?${params.toString()}`),
      api.get(`/enseignant/dashboard/stats-par-matiere${pmQuery}`),
      api.get(`/enseignant/dashboard/etudiants-a-risque?${params.toString()}`),
    ]);
    let cls = (p.data.data || []).filter(x => x.total_etudiants > 0);
    if (f.spec) cls = cls.filter(c => String(c.id_specialite) === String(f.spec));
    setStats(s.data.data || null);
    setClasses(cls);
    setARisque(r.data.data || []);
    setScope(f);
  };

  useEffect(() => {
    (async () => {
      try {
        const filtersRes = await api.get('/enseignant/dashboard/filters');
        setSpecOptions(filtersRes.data.data?.matieres || []);
        setGroupesParSpec(filtersRes.data.data?.groupesParSpec || []);
        await load(EMPTY_FILTERS);
      } catch (err) {
        console.error('Erreur chargement rapports:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleGenerate = async () => {
    setGenerating(true);
    try { await load(draft); }
    catch (err) { console.error('Erreur génération rapport:', err); }
    finally { setGenerating(false); }
  };

  const handleReset = async () => {
    setDraft(EMPTY_FILTERS);
    setGenerating(true);
    try { await load(EMPTY_FILTERS); }
    finally { setGenerating(false); }
  };

  // Niveaux disponibles (valeurs distinctes de type_niveau)
  const niveauOptions = [...new Set(specOptions.map(s => s.type_niveau).filter(Boolean))].sort();
  // Groupes disponibles pour la spécialité choisie (sinon tous)
  const groupeOptions = [...new Set(
    groupesParSpec
      .filter(g => !draft.spec || String(g.id_specialite) === String(draft.spec))
      .map(g => g.groupe)
      .filter(Boolean)
  )].sort();

  const filtersDirty = draft.spec !== scope.spec || draft.niveau !== scope.niveau || draft.groupe !== scope.groupe;
  const hasScope = scope.spec || scope.niveau || scope.groupe;

  // Libellé du périmètre (pour titres / noms de fichiers)
  const specName = (id) => specOptions.find(s => String(s.id_specialite) === String(id))?.nom_specialite || '';
  const scopeParts = [
    scope.spec ? specName(scope.spec) : null,
    scope.niveau || null,
    scope.groupe ? `Groupe ${scope.groupe}` : null,
  ].filter(Boolean);
  const scopeLabel = scopeParts.length ? scopeParts.join(' · ') : 'Toutes les classes';
  const scopeSlug = scopeParts.length ? scopeParts.join('_').replace(/\s+/g, '-') : 'global';

  const dateStr = new Date().toLocaleDateString('fr-FR').replace(/\//g, '-');
  const dateLong = new Date().toLocaleDateString('fr-FR');

  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };

  const risquePourClasse = (nomSpec) => aRisque.filter(r => r.specialite === nomSpec);

  // ── Export global (toutes les classes) ──────────────────────────────
  const exportGlobalCSV = () => {
    const rows = classes.map(c => ({
      'Classe': c.nom_specialite,
      'Code': c.code_specialite || '',
      'Niveau': c.type_niveau || '',
      'Étudiants': c.total_etudiants,
      'Moyenne /20': c.moyenne,
      'Taux de réussite (%)': c.taux_reussite,
      'À risque (<10)': c.nb_a_risque,
    }));
    const csv = Papa.unparse(rows);
    downloadBlob(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }), `rapport_${scopeSlug}_${dateStr}.csv`);
  };

  const exportGlobalPDF = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const body = classes.map(c => `<tr>
      <td>${esc(c.nom_specialite)}</td>
      <td style="text-align:center">${esc(c.type_niveau || '')}</td>
      <td style="text-align:center">${esc(c.total_etudiants)}</td>
      <td style="text-align:center;font-weight:700;color:${c.moyenne >= 10 ? '#047857' : '#b91c1c'}">${esc(c.moyenne)}/20</td>
      <td style="text-align:center">${esc(c.taux_reussite)}%</td>
      <td style="text-align:center;color:${c.nb_a_risque > 0 ? '#b91c1c' : '#047857'}">${esc(c.nb_a_risque)}</td>
    </tr>`).join('');
    win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Rapport global</title>
      <style>*{font-family:Arial,Helvetica,sans-serif}body{padding:28px;color:#1f2937}
      h1{font-size:20px;margin:0 0 4px;color:#1A3A6B}.sub{color:#6b7280;font-size:12px;margin-bottom:16px}
      .cards{display:flex;gap:12px;margin:14px 0 18px}.card{flex:1;border:1px solid #e5e7eb;border-radius:8px;padding:8px 12px;text-align:center}
      .card .lbl{font-size:11px;color:#6b7280}.card .val{font-size:18px;font-weight:800;color:#1A3A6B}
      table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #e5e7eb;padding:7px 9px;text-align:left}
      th{background:#f3f6fb;color:#374151}@media print{button{display:none}}</style></head><body>
      <h1>Rapport — ${esc(scopeLabel)}</h1>
      <div class="sub">Édité le ${dateLong} — ${classes.length} classe(s)</div>
      <div class="cards">
        <div class="card"><div class="lbl">Étudiants</div><div class="val">${esc(stats?.total_etudiants ?? 0)}</div></div>
        <div class="card"><div class="lbl">Moyenne générale</div><div class="val">${esc(stats?.moyenne_classe ?? 0)}/20</div></div>
        <div class="card"><div class="lbl">Taux de réussite</div><div class="val">${esc(stats?.taux_reussite ?? 0)}%</div></div>
        <div class="card"><div class="lbl">À risque</div><div class="val">${esc(stats?.nb_a_risque ?? 0)}</div></div>
      </div>
      <table><thead><tr><th>Classe</th><th style="text-align:center">Niveau</th><th style="text-align:center">Étudiants</th><th style="text-align:center">Moyenne</th><th style="text-align:center">Réussite</th><th style="text-align:center">À risque</th></tr></thead>
      <tbody>${body}</tbody></table>
      <script>window.onload=function(){window.print();}<\/script></body></html>`);
    win.document.close();
  };

  // ── Export par classe ───────────────────────────────────────────────
  const exportClasseCSV = (c) => {
    const rows = [{
      'Classe': c.nom_specialite, 'Niveau': c.type_niveau || '',
      'Étudiants': c.total_etudiants, 'Moyenne /20': c.moyenne,
      'Taux de réussite (%)': c.taux_reussite, 'À risque': c.nb_a_risque,
    }];
    const risque = risquePourClasse(c.nom_specialite);
    risque.forEach(r => rows.push({ 'Classe': '— Étudiant à risque', 'Niveau': r.nom, 'Étudiants': '', 'Moyenne /20': r.moyenne, 'Taux de réussite (%)': '', 'À risque': r.statut }));
    const csv = Papa.unparse(rows);
    downloadBlob(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }), `rapport_${(c.code_specialite || c.nom_specialite).replace(/\s+/g, '_')}_${dateStr}.csv`);
  };

  const exportClassePDF = (c) => {
    const win = window.open('', '_blank');
    if (!win) return;
    const risque = risquePourClasse(c.nom_specialite);
    const risqueRows = risque.length
      ? risque.map(r => `<tr><td>${esc(r.nom)}</td><td style="text-align:center;font-weight:700;color:#b91c1c">${esc(r.moyenne)}/20</td><td style="text-align:center">${esc(r.statut)}</td></tr>`).join('')
      : `<tr><td colspan="3" style="text-align:center;color:#6b7280">Aucun étudiant à risque 🎉</td></tr>`;
    win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Rapport — ${esc(c.nom_specialite)}</title>
      <style>*{font-family:Arial,Helvetica,sans-serif}body{padding:28px;color:#1f2937}
      h1{font-size:19px;margin:0 0 4px;color:#1A3A6B}h2{font-size:14px;color:#1A3A6B;margin:18px 0 8px}
      .sub{color:#6b7280;font-size:12px;margin-bottom:16px}
      .cards{display:flex;gap:12px;margin:14px 0 8px}.card{flex:1;border:1px solid #e5e7eb;border-radius:8px;padding:8px 12px;text-align:center}
      .card .lbl{font-size:11px;color:#6b7280}.card .val{font-size:18px;font-weight:800;color:#1A3A6B}
      table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #e5e7eb;padding:7px 9px;text-align:left}
      th{background:#f3f6fb;color:#374151}@media print{button{display:none}}</style></head><body>
      <h1>Rapport de classe — ${esc(c.nom_specialite)}</h1>
      <div class="sub">${esc(c.type_niveau || '')}${c.code_specialite ? ' · ' + esc(c.code_specialite) : ''} · Édité le ${dateLong}</div>
      <div class="cards">
        <div class="card"><div class="lbl">Étudiants</div><div class="val">${esc(c.total_etudiants)}</div></div>
        <div class="card"><div class="lbl">Moyenne</div><div class="val">${esc(c.moyenne)}/20</div></div>
        <div class="card"><div class="lbl">Taux de réussite</div><div class="val">${esc(c.taux_reussite)}%</div></div>
        <div class="card"><div class="lbl">À risque</div><div class="val">${esc(c.nb_a_risque)}</div></div>
      </div>
      <h2>Étudiants à risque (moyenne &lt; 10/20)</h2>
      <table><thead><tr><th>Étudiant</th><th style="text-align:center">Moyenne</th><th style="text-align:center">Statut</th></tr></thead>
      <tbody>${risqueRows}</tbody></table>
      <script>window.onload=function(){window.print();}<\/script></body></html>`);
    win.document.close();
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ pb: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 4, p: 3, borderRadius: 3, background: '#fff', border: '1px solid #E5E7EB',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 56, height: 56, borderRadius: 2, background: `${C.purple}15`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem' }}>
            📑
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: '#1F2937', mb: 0.3 }}>Rapports</Typography>
            <Typography variant="body2" sx={{ color: '#6B7280' }}>
              Générez et exportez les bilans de vos classes (CSV / PDF)
            </Typography>
          </Box>
        </Box>
        <Tooltip title="Retour au tableau de bord">
          <IconButton onClick={() => navigate('/dashboard/enseignant')}
            sx={{ width: 44, height: 44, borderRadius: '14px', background: '#F0F4FF', border: '2px solid #3B82F640', color: C.secondary,
              transition: 'all 0.3s ease', '&:hover': { background: '#3B82F620', transform: 'translateY(-2px)' } }}>
            <ArrowBack sx={{ fontSize: 20 }} />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Filtres — rapport ciblé */}
      <Box sx={{ mb: 3, p: 2.5, borderRadius: '14px', background: '#F8FAFF', border: '1.5px solid #E0E7FF' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
          <FilterList sx={{ fontSize: 18, color: C.primary }} />
          <Typography sx={{ fontWeight: 800, color: C.primary, fontSize: '0.9rem' }}>
            Cibler le rapport
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField select size="small" label="Spécialité (classe)" sx={{ minWidth: 220 }}
            value={draft.spec}
            onChange={e => setDraft(d => ({ ...d, spec: e.target.value, groupe: '' }))}>
            <MenuItem value="">Toutes</MenuItem>
            {specOptions.map(s => (
              <MenuItem key={s.id_specialite} value={s.id_specialite}>{s.nom_specialite}</MenuItem>
            ))}
          </TextField>

          <TextField select size="small" label="Niveau" sx={{ minWidth: 150 }}
            value={draft.niveau}
            onChange={e => setDraft(d => ({ ...d, niveau: e.target.value }))}>
            <MenuItem value="">Tous</MenuItem>
            {niveauOptions.map(n => <MenuItem key={n} value={n}>{n}</MenuItem>)}
          </TextField>

          <TextField select size="small" label="Groupe" sx={{ minWidth: 130 }}
            value={draft.groupe}
            disabled={groupeOptions.length === 0}
            onChange={e => setDraft(d => ({ ...d, groupe: e.target.value }))}>
            <MenuItem value="">Tous</MenuItem>
            {groupeOptions.map(g => <MenuItem key={g} value={g}>{g}</MenuItem>)}
          </TextField>

          <Button
            variant="contained"
            onClick={handleGenerate}
            disabled={generating}
            startIcon={generating ? <CircularProgress size={16} color="inherit" /> : <Description sx={{ fontSize: 18 }} />}
            sx={{
              borderRadius: '12px', textTransform: 'none', fontWeight: 700, px: 2.5, height: 40,
              background: 'linear-gradient(135deg, #1A3A6B 0%, #4D9FFF 100%)',
              boxShadow: filtersDirty ? '0 3px 14px rgba(26,58,107,0.45)' : '0 3px 12px rgba(26,58,107,0.25)',
              '&:hover': { boxShadow: '0 5px 18px rgba(26,58,107,0.4)', transform: 'translateY(-1px)' },
              '&:disabled': { background: '#E5E7EB', color: '#9CA3AF', boxShadow: 'none' },
              transition: 'all 0.2s',
            }}
          >
            {generating ? 'Génération…' : (filtersDirty ? 'Générer le rapport' : 'Actualiser')}
          </Button>

          {(draft.spec || draft.niveau || draft.groupe) && (
            <Button size="small" variant="text" onClick={handleReset}
              sx={{ textTransform: 'none', fontSize: '0.78rem', color: C.danger, fontWeight: 700 }}>
              Réinitialiser
            </Button>
          )}
        </Box>

        {/* Périmètre actif */}
        <Box sx={{ display: 'flex', gap: 1, mt: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <Typography sx={{ fontSize: '0.75rem', color: '#6B7280', fontWeight: 600 }}>Périmètre :</Typography>
          <Chip label={scopeLabel} size="small"
            sx={{ fontWeight: 700, fontSize: '0.72rem', background: hasScope ? `${C.secondary}15` : '#EFF6FF', color: C.secondary }} />
          {filtersDirty && (
            <Typography sx={{ fontSize: '0.72rem', color: C.warning, fontWeight: 700 }}>
              ⚠️ Cliquez sur « Générer le rapport » pour appliquer
            </Typography>
          )}
        </Box>
      </Box>

      {/* Rapport global */}
      <Card sx={{ borderRadius: 3, border: '1.5px solid #EAF4FF', mb: 4 }}>
        <CardContent sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Description sx={{ color: C.primary }} />
              <Box>
                <Typography sx={{ fontWeight: 800, color: C.primary, fontSize: '1rem' }}>
                  {hasScope ? 'Rapport ciblé' : 'Rapport global'}
                </Typography>
                <Typography sx={{ fontSize: '0.78rem', color: '#6B7280' }}>
                  {scopeLabel} — {classes.length} classe(s)
                </Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 1.5 }}>
              <Button onClick={exportGlobalCSV} disabled={classes.length === 0} startIcon={<FileDownload />}
                sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '12px', px: 2,
                  background: `${C.success}15`, color: C.success, border: `2px solid ${C.success}40`,
                  '&:hover': { background: `${C.success}25` }, '&:disabled': { background: '#F3F4F6', color: '#9CA3AF', border: '2px solid #E5E7EB' } }}>
                CSV
              </Button>
              <Button onClick={exportGlobalPDF} disabled={classes.length === 0} startIcon={<PictureAsPdf />}
                sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '12px', px: 2,
                  background: `${C.danger}14`, color: C.danger, border: `2px solid ${C.danger}40`,
                  '&:hover': { background: `${C.danger}22` }, '&:disabled': { background: '#F3F4F6', color: '#9CA3AF', border: '2px solid #E5E7EB' } }}>
                PDF
              </Button>
            </Box>
          </Box>

          {/* KPI résumé */}
          <Grid container spacing={2} sx={{ mb: 1 }}>
            {[
              { label: 'Étudiants', value: stats?.total_etudiants ?? 0, color: C.secondary },
              { label: 'Moyenne générale', value: `${stats?.moyenne_classe ?? 0}/20`, color: C.primary },
              { label: 'Taux de réussite', value: `${stats?.taux_reussite ?? 0}%`, color: C.success },
              { label: 'À risque', value: stats?.nb_a_risque ?? 0, color: C.danger },
            ].map((k, i) => (
              <Grid item xs={6} sm={3} key={i}>
                <Box sx={{ p: 2, borderRadius: 2, textAlign: 'center', background: `${k.color}08`, border: `1.5px solid ${k.color}25` }}>
                  <Typography sx={{ fontWeight: 900, fontSize: '1.4rem', color: k.color, lineHeight: 1 }}>{k.value}</Typography>
                  <Typography sx={{ fontSize: '0.72rem', color: '#6B7280', fontWeight: 600, mt: 0.4 }}>{k.label}</Typography>
                </Box>
              </Grid>
            ))}
          </Grid>
        </CardContent>
      </Card>

      {/* Rapports par classe */}
      <Typography sx={{ fontWeight: 800, color: C.primary, fontSize: '1rem', mb: 2 }}>
        Rapports par classe
      </Typography>

      {classes.length === 0 ? (
        <Box sx={{ py: 8, textAlign: 'center' }}>
          <Typography sx={{ fontSize: '3rem', mb: 1 }}>📭</Typography>
          <Typography sx={{ fontWeight: 700, color: C.primary, mb: 1 }}>Aucune classe à rapporter</Typography>
          <Typography sx={{ color: '#6B7280' }}>Les rapports apparaîtront dès que vos classes auront des étudiants.</Typography>
        </Box>
      ) : (
        <Grid container spacing={2.5}>
          {classes.map((c) => {
            const nbRisque = risquePourClasse(c.nom_specialite).length;
            return (
              <Grid item xs={12} sm={6} md={4} key={c.id_specialite}>
                <Card sx={{ borderRadius: 3, border: '1.5px solid #EAF4FF', height: '100%',
                  transition: 'all 0.25s', '&:hover': { transform: 'translateY(-3px)', boxShadow: '0 8px 24px rgba(77,159,255,0.12)' } }}>
                  <CardContent sx={{ p: 2.5 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5, gap: 1 }}>
                      <Typography sx={{ fontWeight: 800, color: C.primary, fontSize: '0.95rem', lineHeight: 1.25 }}>
                        {c.nom_specialite}
                      </Typography>
                      <Chip label={c.type_niveau || '—'} size="small"
                        sx={{ fontWeight: 700, fontSize: '0.7rem', background: `${C.secondary}15`, color: C.secondary }} />
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1, mb: 1.5, flexWrap: 'wrap' }}>
                      <Chip label={`${c.total_etudiants} étudiants`} size="small"
                        sx={{ fontWeight: 700, fontSize: '0.7rem', background: '#EFF6FF', color: C.secondary }} />
                      <Chip label={`Moy. ${c.moyenne}/20`} size="small"
                        sx={{ fontWeight: 700, fontSize: '0.7rem', background: `${moyColor(c.moyenne)}15`, color: moyColor(c.moyenne) }} />
                      <Chip label={`${c.taux_reussite}% réussite`} size="small"
                        sx={{ fontWeight: 700, fontSize: '0.7rem', background: `${tauxColor(c.taux_reussite)}15`, color: tauxColor(c.taux_reussite) }} />
                      {nbRisque > 0 && (
                        <Chip label={`${nbRisque} à risque`} size="small"
                          sx={{ fontWeight: 700, fontSize: '0.7rem', background: '#FEE2E2', color: '#991B1B' }} />
                      )}
                    </Box>

                    <Divider sx={{ mb: 1.5 }} />

                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Button fullWidth onClick={() => exportClasseCSV(c)} startIcon={<FileDownload sx={{ fontSize: 18 }} />}
                        sx={{ textTransform: 'none', fontWeight: 700, fontSize: '0.78rem', borderRadius: '10px',
                          background: `${C.success}12`, color: C.success, border: `1.5px solid ${C.success}30`,
                          '&:hover': { background: `${C.success}22` } }}>
                        CSV
                      </Button>
                      <Button fullWidth onClick={() => exportClassePDF(c)} startIcon={<PictureAsPdf sx={{ fontSize: 18 }} />}
                        sx={{ textTransform: 'none', fontWeight: 700, fontSize: '0.78rem', borderRadius: '10px',
                          background: `${C.danger}10`, color: C.danger, border: `1.5px solid ${C.danger}30`,
                          '&:hover': { background: `${C.danger}20` } }}>
                        PDF
                      </Button>
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}
    </Box>
  );
}
