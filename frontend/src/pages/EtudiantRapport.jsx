import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Chip, Grid, IconButton, Tooltip,
  CircularProgress, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Divider,
} from '@mui/material';
import { ArrowBack, PictureAsPdf, FileDownload, EmojiEvents, School } from '@mui/icons-material';
import Papa from 'papaparse';
import api from '../services/api';

const C = {
  primary: '#1A3A6B', blue: '#4D9FFF', green: '#06D6A0',
  orange: '#FF6B35', purple: '#8B5CF6', warning: '#F59E0B', danger: '#EF4444',
};

const NIVEAU_LABELS = {
  LICENCE: 'Licence',
  LICENCE_APPLIQUEE: 'Licence Appliquée',
  MASTER: 'Master',
  MASTER_PROFESSIONNEL: 'Master Professionnel',
  INGENIEUR: 'Ingénieur',
  DOCTORAT: 'Doctorat',
  CYCLE_PREPARATOIRE: 'Cycle Préparatoire',
  MBA: 'MBA',
  RESIDANAT: 'Résidanat',
};
// Libellé long du cursus (ex. « Licence Appliquée »)
const niveauType = (n) => {
  if (!n) return '—';
  return NIVEAU_LABELS[n] || n.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
};
// Libellé court avec l'année dans le cursus (L1 / L2 / L3 / M1 / M2 …)
const niveauLabel = (type, annee) => {
  if (!type) return '—';
  if (!annee) return niveauType(type);
  switch (type) {
    case 'LICENCE':
    case 'LICENCE_APPLIQUEE':       return `L${annee}`;
    case 'MASTER':
    case 'MASTER_PROFESSIONNEL':
    case 'MBA':                     return `M${annee}`;
    case 'INGENIEUR':               return `Ing. ${annee}`;
    case 'CYCLE_PREPARATOIRE':      return `Prépa ${annee}`;
    case 'DOCTORAT':                return `Doctorat (année ${annee})`;
    case 'RESIDANAT':               return `Résidanat (année ${annee})`;
    default:                        return `${niveauType(type)} — année ${annee}`;
  }
};

const moyColor = (m) => m == null ? '#9CA3AF' : m >= 14 ? C.green : m >= 12 ? C.blue : m >= 10 ? C.warning : C.danger;
const decisionColor = (d) => d === 'Admis' ? C.green : d === 'Rattrapage' ? C.warning : d === 'Ajourné' ? C.danger : '#9CA3AF';

const InfoRow = ({ label, value }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between', py: 0.6, borderBottom: '1px dashed #EEF0F3' }}>
    <Typography sx={{ fontSize: '0.82rem', color: '#6B7280', fontWeight: 600 }}>{label}</Typography>
    <Typography sx={{ fontSize: '0.82rem', color: C.primary, fontWeight: 700, textAlign: 'right' }}>{value || '—'}</Typography>
  </Box>
);

export default function EtudiantRapport() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/etudiant/rapport')
      .then(r => setData(r.data.data))
      .catch(e => console.error('Erreur rapport:', e))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}><CircularProgress /></Box>;
  }
  if (!data) {
    return (
      <Box sx={{ py: 10, textAlign: 'center' }}>
        <Typography sx={{ fontSize: '3rem', mb: 1 }}>📑</Typography>
        <Typography sx={{ fontWeight: 700, color: C.primary }}>Rapport indisponible</Typography>
      </Box>
    );
  }

  const { etudiant: et, parcours = [], synthese: sy } = data;
  const dateStr = new Date().toLocaleDateString('fr-FR').replace(/\//g, '-');

  const downloadBlob = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  };

  const exportCSV = () => {
    const rows = [];
    parcours.forEach(yr => {
      rows.push({ Année: niveauLabel(et.niveau, yr.annee), 'Année univ.': yr.annee_universitaire,
        Matière: yr.courante ? '— Année en cours —' : '— Année validée —',
        Moyenne: yr.moyenne ?? '', Décision: yr.decision });
      yr.semestres.forEach(s => {
        if (s.matieres) {
          s.matieres.forEach(m => rows.push({
            Semestre: `S${s.semestre}`, Matière: m.nom_matiere, Coefficient: m.coefficient,
            Moyenne: m.moyenne ?? '', Décision: m.validee ? 'Validée' : 'Non validée',
          }));
        } else {
          rows.push({ Semestre: `S${s.semestre}`, Matière: 'Moyenne du semestre', Moyenne: s.moyenne ?? '' });
        }
      });
      rows.push({});
    });
    downloadBlob(new Blob(['﻿' + Papa.unparse(rows)], { type: 'text/csv;charset=utf-8;' }), `rapport_${dateStr}.csv`);
  };

  const exportPDF = () => {
    const win = window.open('', '_blank'); if (!win) return;
    const esc = (v) => String(v ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const semHtml = parcours.map(yr => {
      const head = `<h2>${esc(niveauLabel(et.niveau, yr.annee))} · ${esc(yr.annee_universitaire)} — Moyenne ${yr.moyenne ?? '—'}/20
        <span style="font-weight:600;color:${decisionColor(yr.decision)}">(${esc(yr.decision)})</span>${yr.courante ? ' · année en cours' : ''}</h2>`;
      if (yr.courante) {
        return head + yr.semestres.map(s => `
          <h3>Semestre ${esc(s.semestre)} — Moyenne : ${s.moyenne ?? '—'}/20
            <span style="font-weight:600;color:${decisionColor(s.decision)}"> (${esc(s.decision)})</span></h3>
          <table><thead><tr><th>Matière</th><th style="text-align:center">Coef.</th><th style="text-align:center">Moyenne</th><th>Appréciation</th></tr></thead>
          <tbody>${s.matieres.map(m => `<tr>
            <td>${esc(m.nom_matiere)}</td>
            <td style="text-align:center">${esc(m.coefficient)}</td>
            <td style="text-align:center;font-weight:700;color:${moyColor(m.moyenne)}">${m.moyenne ?? '—'}</td>
            <td>${esc(m.appreciation)}</td></tr>`).join('')}</tbody></table>`).join('');
      }
      const sems = yr.semestres.map(s => `Semestre ${s.semestre} : <b style="color:${moyColor(s.moyenne)}">${s.moyenne ?? '—'}/20</b>`).join(' &nbsp;·&nbsp; ');
      return head + `<p style="font-size:12px;color:#374151;margin:2px 0 10px">${sems} &nbsp;·&nbsp; ${yr.nb_validees}/${yr.nb_matieres} matières validées · Année validée.</p>`;
    }).join('');
    win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Rapport académique</title>
      <style>*{font-family:Arial,Helvetica,sans-serif}body{padding:30px;color:#1f2937}
      h1{font-size:21px;color:#1A3A6B;margin:0 0 2px}
      h2{font-size:15px;color:#fff;background:#1A3A6B;padding:6px 10px;border-radius:6px;margin:20px 0 8px}
      h3{font-size:13px;color:#1A3A6B;margin:12px 0 6px}
      .sub{color:#6b7280;font-size:12px;margin-bottom:12px}
      .id{font-size:12px;border:1px solid #e5e7eb;border-radius:8px;padding:10px 14px;margin:10px 0;display:grid;grid-template-columns:1fr 1fr;gap:4px 24px}
      .syn{display:flex;gap:12px;margin:12px 0}.scard{flex:1;border:1px solid #e5e7eb;border-radius:8px;padding:8px 12px;text-align:center}
      .scard .l{font-size:10px;color:#6b7280}.scard .v{font-size:17px;font-weight:800;color:#1A3A6B}
      table{width:100%;border-collapse:collapse;font-size:12px;margin-bottom:6px}th,td{border:1px solid #e5e7eb;padding:6px 9px;text-align:left}
      th{background:#f3f6fb;color:#374151}@media print{button{display:none}}</style></head><body>
      <h1>Rapport Académique</h1>
      <div class="sub">${esc(niveauLabel(et.niveau, et.annee_etude))} · ${esc(niveauType(et.niveau))}${et.nom_niveau ? ' — ' + esc(et.nom_niveau) : ''} · ${esc(et.specialite || '')} · Année ${esc(et.annee_universitaire)} — édité le ${new Date().toLocaleDateString('fr-FR')}</div>
      <div class="id">
        <div><b>Étudiant :</b> ${esc(et.prenom)} ${esc(et.nom)}</div>
        <div><b>Matricule :</b> ${esc(et.numero_etudiant || '—')}</div>
        <div><b>Établissement :</b> ${esc(et.etablissement || '—')}</div>
        <div><b>Groupe :</b> ${esc(et.groupe || '—')}</div>
      </div>
      <div class="syn">
        <div class="scard"><div class="l">Moyenne générale</div><div class="v">${sy.moyenne_generale ?? '—'}/20</div></div>
        <div class="scard"><div class="l">Mention</div><div class="v">${esc(sy.mention)}</div></div>
        <div class="scard"><div class="l">Rang</div><div class="v">${sy.rang ? sy.rang + '/' + sy.total_etudiants : '—'}</div></div>
        <div class="scard"><div class="l">Décision</div><div class="v" style="color:${decisionColor(sy.decision)}">${esc(sy.decision)}</div></div>
      </div>
      ${semHtml}
      <script>window.onload=function(){window.print();}<\/script></body></html>`);
    win.document.close();
  };

  return (
    <Box className="report-page" sx={{ pb: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 4, p: 3, borderRadius: 3, background: '#fff', border: '1px solid #E5E7EB',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 56, height: 56, borderRadius: 2, background: `${C.purple}15`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem' }}>📑</Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: C.primary, mb: 0.3 }}>Rapport Académique</Typography>
            <Typography variant="body2" sx={{ color: '#6B7280' }}>
              Bilan de votre parcours · {niveauLabel(et.niveau, et.annee_etude)} · Année {et.annee_universitaire}
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <Tooltip title="Exporter en CSV"><span>
            <IconButton onClick={exportCSV}
              sx={{ width: 44, height: 44, borderRadius: '14px', background: `${C.green}1A`, border: `2px solid ${C.green}40`, color: C.green,
                '&:hover': { background: `${C.green}28`, transform: 'translateY(-2px)' }, transition: 'all 0.3s' }}>
              <FileDownload sx={{ fontSize: 20 }} />
            </IconButton></span>
          </Tooltip>
          <Tooltip title="Exporter en PDF"><span>
            <IconButton onClick={exportPDF}
              sx={{ width: 44, height: 44, borderRadius: '14px', background: `${C.danger}14`, border: `2px solid ${C.danger}40`, color: C.danger,
                '&:hover': { background: `${C.danger}22`, transform: 'translateY(-2px)' }, transition: 'all 0.3s' }}>
              <PictureAsPdf sx={{ fontSize: 20 }} />
            </IconButton></span>
          </Tooltip>
          <Tooltip title="Retour au tableau de bord">
            <IconButton onClick={() => navigate('/dashboard/etudiant')}
              sx={{ width: 44, height: 44, borderRadius: '14px', background: '#F0F4FF', border: '2px solid #3B82F640', color: C.blue,
                '&:hover': { background: '#3B82F620', transform: 'translateY(-2px)' }, transition: 'all 0.3s' }}>
              <ArrowBack sx={{ fontSize: 20 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      <Grid container spacing={3}>
        {/* Identité */}
        <Grid item xs={12} md={4}>
          <Card sx={{ borderRadius: 3, border: '1px solid #E5E7EB', height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <School sx={{ color: C.primary }} />
                <Typography sx={{ fontWeight: 800, color: C.primary }}>Identité</Typography>
              </Box>
              <InfoRow label="Étudiant" value={`${et.prenom} ${et.nom}`} />
              <InfoRow label="Matricule" value={et.numero_etudiant} />
              <InfoRow label="Niveau" value={niveauLabel(et.niveau, et.annee_etude)} />
              <InfoRow label="Cursus" value={niveauType(et.niveau)} />
              {et.nom_niveau && <InfoRow label="Diplôme" value={et.nom_niveau} />}
              <InfoRow label="Spécialité" value={et.specialite} />
              <InfoRow label="Établissement" value={et.etablissement} />
              <InfoRow label="Groupe" value={et.groupe} />
              <InfoRow label="Année" value={et.annee_universitaire} />
            </CardContent>
          </Card>
        </Grid>

        {/* Synthèse */}
        <Grid item xs={12} md={8}>
          <Card sx={{ borderRadius: 3, border: '1px solid #E5E7EB', height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
                <EmojiEvents sx={{ color: C.warning }} />
                <Typography sx={{ fontWeight: 800, color: C.primary }}>Synthèse annuelle</Typography>
              </Box>
              <Grid container spacing={2}>
                {[
                  { label: 'Moyenne générale', value: sy.moyenne_generale != null ? `${sy.moyenne_generale}/20` : '—', color: moyColor(sy.moyenne_generale) },
                  { label: 'Mention', value: sy.mention, color: C.purple },
                  { label: 'Rang', value: sy.rang ? `${sy.rang}/${sy.total_etudiants}` : '—', color: C.blue },
                  { label: 'Décision', value: sy.decision, color: decisionColor(sy.decision) },
                  { label: 'Matières validées', value: `${sy.nb_validees}/${sy.nb_matieres}`, color: C.green },
                  { label: 'Absences', value: `${sy.nb_absences} (${sy.nb_absences_justifiees} just.)`, color: C.orange },
                ].map((s, i) => (
                  <Grid item xs={6} sm={4} key={i}>
                    <Box sx={{ p: 2, borderRadius: 2, border: `1.5px solid ${s.color}25`, background: `${s.color}08`, textAlign: 'center' }}>
                      <Typography sx={{ fontSize: '0.72rem', color: '#6B7280', fontWeight: 600, mb: 0.5 }}>{s.label}</Typography>
                      <Typography className="tone" style={{ '--tone': s.color }} sx={{ fontWeight: 900, fontSize: '1.2rem', color: s.color, lineHeight: 1.1 }}>{s.value}</Typography>
                    </Box>
                  </Grid>
                ))}
              </Grid>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Parcours : une section par année (L1 → année en cours) */}
      {parcours.map(yr => (
        <Box key={yr.annee} sx={{ mt: 4 }}>
          {/* En-tête d'année */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ px: 1.6, py: 0.7, borderRadius: '10px', fontWeight: 900, fontSize: '1rem',
                background: yr.courante ? C.primary : '#E5E7EB', color: yr.courante ? '#fff' : '#6B7280' }}>
                {niveauLabel(et.niveau, yr.annee)}
              </Box>
              <Box>
                <Typography sx={{ fontWeight: 800, color: C.primary, fontSize: '1rem' }}>
                  Année universitaire {yr.annee_universitaire}
                </Typography>
                <Typography sx={{ fontSize: '0.78rem', color: '#9CA3AF' }}>
                  {yr.courante ? 'Année en cours' : 'Année validée'}
                </Typography>
              </Box>
            </Box>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
              <Chip label={`Moyenne ${yr.moyenne != null ? yr.moyenne + '/20' : '—'}`}
                sx={{ fontWeight: 800, background: `${moyColor(yr.moyenne)}15`, color: moyColor(yr.moyenne) }} />
              <Chip label={yr.mention} sx={{ fontWeight: 700, background: `${C.purple}15`, color: C.purple }} />
              <Chip label={yr.decision} sx={{ fontWeight: 800, background: `${decisionColor(yr.decision)}15`, color: decisionColor(yr.decision) }} />
            </Box>
          </Box>

          {yr.courante ? (
            /* Année en cours → bulletins détaillés par semestre */
            yr.semestres.map(s => (
              <Card key={s.semestre} sx={{ borderRadius: 3, border: '1px solid #E5E7EB', mb: 2 }}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, flexWrap: 'wrap', gap: 1 }}>
                    <Typography sx={{ fontWeight: 800, color: C.primary, fontSize: '1.02rem' }}>
                      📘 Bulletin — Semestre {s.semestre}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                      <Chip label={`Moyenne ${s.moyenne != null ? s.moyenne + '/20' : '—'}`}
                        sx={{ fontWeight: 800, background: `${moyColor(s.moyenne)}15`, color: moyColor(s.moyenne) }} />
                      <Chip label={s.decision} sx={{ fontWeight: 800, background: `${decisionColor(s.decision)}15`, color: decisionColor(s.decision) }} />
                      <Chip label={`${s.nb_validees}/${s.nb_matieres} validées`} size="small"
                        sx={{ fontWeight: 700, background: '#EFF6FF', color: C.primary }} />
                    </Box>
                  </Box>
                  <Divider sx={{ mb: 1 }} />
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell sx={{ fontWeight: 700 }}>Matière</TableCell>
                          <TableCell align="center" sx={{ fontWeight: 700 }}>Coef.</TableCell>
                          <TableCell align="center" sx={{ fontWeight: 700 }}>Moyenne</TableCell>
                          <TableCell sx={{ fontWeight: 700 }}>Appréciation</TableCell>
                          <TableCell align="center" sx={{ fontWeight: 700 }}>Statut</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {(s.matieres || []).map((m, i) => (
                          <TableRow key={i} sx={{ '&:hover': { background: '#F8FAFC' } }}>
                            <TableCell sx={{ fontWeight: 600 }}>{m.nom_matiere}</TableCell>
                            <TableCell align="center">{m.coefficient}</TableCell>
                            <TableCell align="center" className="tone" style={{ '--tone': moyColor(m.moyenne) }} sx={{ fontWeight: 800, color: moyColor(m.moyenne) }}>
                              {m.moyenne != null ? `${m.moyenne}/20` : '—'}
                            </TableCell>
                            <TableCell sx={{ color: '#6B7280', fontSize: '0.83rem' }}>{m.appreciation}</TableCell>
                            <TableCell align="center">
                              <Chip label={m.validee ? 'Validée' : (m.moyenne == null ? 'En attente' : 'Non validée')} size="small"
                                sx={{ fontWeight: 700, fontSize: '0.7rem',
                                  background: m.validee ? '#D1FAE5' : (m.moyenne == null ? '#F3F4F6' : '#FEE2E2'),
                                  color: m.validee ? '#065F46' : (m.moyenne == null ? '#9CA3AF' : '#991B1B') }} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </CardContent>
              </Card>
            ))
          ) : (
            /* Année passée → synthèse (validée) */
            <Card sx={{ borderRadius: 3, border: '1px solid #E5E7EB' }}>
              <CardContent sx={{ p: 3 }}>
                <Grid container spacing={2}>
                  {yr.semestres.map(s => (
                    <Grid item xs={6} sm={4} key={s.semestre}>
                      <Box sx={{ p: 2, borderRadius: 2, border: `1.5px solid ${moyColor(s.moyenne)}25`, background: `${moyColor(s.moyenne)}08`, textAlign: 'center' }}>
                        <Typography sx={{ fontSize: '0.74rem', color: '#6B7280', fontWeight: 600 }}>Semestre {s.semestre}</Typography>
                        <Typography className="tone" style={{ '--tone': moyColor(s.moyenne) }} sx={{ fontWeight: 900, fontSize: '1.3rem', color: moyColor(s.moyenne) }}>{s.moyenne}/20</Typography>
                        <Typography sx={{ fontSize: '0.7rem', color: '#9CA3AF' }}>{s.nb_validees}/{s.nb_matieres} validées</Typography>
                      </Box>
                    </Grid>
                  ))}
                  <Grid item xs={12} sm={4}>
                    <Box sx={{ p: 2, borderRadius: 2, border: `1.5px solid ${C.green}25`, background: `${C.green}08`, textAlign: 'center', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                      <Typography sx={{ fontSize: '0.74rem', color: '#6B7280', fontWeight: 600 }}>Année validée</Typography>
                      <Typography className="tone" style={{ '--tone': C.green }} sx={{ fontWeight: 900, fontSize: '1.3rem', color: C.green }}>{yr.nb_validees}/{yr.nb_matieres}</Typography>
                      <Typography sx={{ fontSize: '0.7rem', color: '#9CA3AF' }}>matières validées</Typography>
                    </Box>
                  </Grid>
                </Grid>
              </CardContent>
            </Card>
          )}
        </Box>
      ))}
    </Box>
  );
}
