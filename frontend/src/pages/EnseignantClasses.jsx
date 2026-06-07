import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Button,
  Chip,
  LinearProgress,
  IconButton,
  Tooltip,
} from '@mui/material';
import { ArrowForward, ArrowBack, Groups, Person, TrendingUp, TrendingDown, FileDownload, PictureAsPdf } from '@mui/icons-material';
import Papa from 'papaparse';

// ── PALETTE ────────────────────────────────────────────────────────────
const COLORS = {
  primary:   '#1A3A6B',
  secondary: '#4D9FFF',
  accent:    '#85BFFF',
  success:   '#06D6A0',
  warning:   '#FF6B35',
  danger:    '#EF4444',
  purple:    '#7B2CBF',
  bg:        '#EAF4FF',
};

// ── MINI PROGRESS BAR ─────────────────────────────────────────────────
const MiniProgress = ({ label, value, max, color }) => (
  <Box sx={{ mb: 1.5 }}>
    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
        {label}
      </Typography>
      <Typography variant="caption" sx={{ fontWeight: 700, color, fontSize: '0.75rem' }}>
        {value}/{max}
      </Typography>
    </Box>
    <LinearProgress
      variant="determinate"
      value={(value / max) * 100}
      sx={{
        height: 6,
        borderRadius: 3,
        background: '#E5E7EB',
        '& .MuiLinearProgress-bar': { background: color, borderRadius: 3 },
      }}
    />
  </Box>
);

// ── CLASSE CARD ───────────────────────────────────────────────────────
// Ligne label / valeur pour le dos de la carte
const DetailRow = ({ label, value, color }) => (
  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.6, borderBottom: '1px dashed #EAF4FF' }}>
    <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', fontWeight: 600 }}>{label}</Typography>
    <Typography sx={{ fontSize: '0.85rem', fontWeight: 800, color: color || COLORS.primary }}>{value}</Typography>
  </Box>
);

const ClasseCard = ({ classe }) => {
  const [flipped, setFlipped] = useState(false);
  const tauxReussite = classe.taux_reussite || 0;
  const tauxPresence = classe.taux_presence || 0;
  const tendance = classe.tendance || 'stable';

  const getTendanceIcon = () => {
    if (tendance === 'up') return <TrendingUp sx={{ fontSize: 16, color: COLORS.success }} />;
    if (tendance === 'down') return <TrendingDown sx={{ fontSize: 16, color: COLORS.danger }} />;
    return <span style={{ fontSize: '0.75rem' }}>→</span>;
  };

  const getStatutColor = () => {
    if (tauxReussite >= 80) return COLORS.success;
    if (tauxReussite >= 60) return COLORS.warning;
    return COLORS.danger;
  };

  // Style commun aux deux faces
  const faceSx = {
    position: 'absolute',
    inset: 0,
    borderRadius: 3,
    border: '1.5px solid #EAF4FF',
    backfaceVisibility: 'hidden',
    WebkitBackfaceVisibility: 'hidden',
    overflow: 'hidden',
    boxShadow: 'none',
  };

  return (
    <Box sx={{ perspective: '1600px', height: '100%', minHeight: 480 }}>
      <Box
        sx={{
          position: 'relative',
          width: '100%',
          height: '100%',
          minHeight: 480,
          transition: 'transform 0.6s cubic-bezier(0.4,0,0.2,1)',
          transformStyle: 'preserve-3d',
          transform: flipped ? 'rotateY(180deg)' : 'none',
        }}
      >
      {/* ══ FACE AVANT ══════════════════════════════ */}
      <Card sx={{ ...faceSx }}>
      <CardContent sx={{ p: 3 }}>
        {/* Header */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
          <Box sx={{ flex: 1 }}>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 800,
                color: COLORS.primary,
                fontSize: '1.1rem',
                mb: 0.5,
                letterSpacing: '-0.3px',
              }}
            >
              {classe.nom}
            </Typography>
            <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
              {classe.matiere} • {classe.niveau}
            </Typography>
          </Box>
          {classe.groupes && classe.groupes.length > 0 && (
            <Tooltip title={`Groupes : ${classe.groupes.join(', ')}`}>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, justifyContent: 'flex-end', maxWidth: 130 }}>
                {classe.groupes.map((g) => (
                  <Chip
                    key={g}
                    label={g}
                    size="small"
                    sx={{
                      height: 24,
                      fontWeight: 800,
                      fontSize: '0.72rem',
                      background: `${COLORS.secondary}18`,
                      color: COLORS.secondary,
                      border: `1.5px solid ${COLORS.secondary}30`,
                    }}
                  />
                ))}
              </Box>
            </Tooltip>
          )}
        </Box>

        {/* Stats */}
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid item xs={6}>
            <Box
              sx={{
                p: 1.5,
                borderRadius: 2,
                background: `${COLORS.secondary}08`,
                border: `1px solid ${COLORS.secondary}20`,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                <Groups sx={{ fontSize: 16, color: COLORS.secondary }} />
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                  Étudiants
                </Typography>
              </Box>
              <Typography variant="h6" sx={{ fontWeight: 800, color: COLORS.primary, fontSize: '1.3rem' }}>
                {classe.nb_etudiants}
              </Typography>
            </Box>
          </Grid>
          <Grid item xs={6}>
            <Box
              sx={{
                p: 1.5,
                borderRadius: 2,
                background: `${getStatutColor()}08`,
                border: `1px solid ${getStatutColor()}20`,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.5 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                  Taux réussite
                </Typography>
                {getTendanceIcon()}
              </Box>
              <Typography variant="h6" sx={{ fontWeight: 800, color: getStatutColor(), fontSize: '1.3rem' }}>
                {tauxReussite}%
              </Typography>
            </Box>
          </Grid>
        </Grid>

        {/* Progress bars */}
        <MiniProgress
          label="Présence moyenne"
          value={tauxPresence}
          max={100}
          color={tauxPresence >= 80 ? COLORS.success : tauxPresence >= 60 ? COLORS.warning : COLORS.danger}
        />
        <MiniProgress
          label="Devoirs rendus"
          value={classe.devoirs_rendus || 0}
          max={classe.devoirs_total || 1}
          color={COLORS.purple}
        />

        {/* Footer */}
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 2, pt: 2, borderTop: '1px solid #EAF4FF' }}>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Chip
              label={classe.semestre}
              size="small"
              sx={{
                background: '#EFF6FF',
                color: COLORS.secondary,
                fontWeight: 600,
                fontSize: '0.7rem',
                height: 22,
              }}
            />
            <Chip
              label={`${classe.nb_seances || 0} séances`}
              size="small"
              sx={{
                background: '#F0FDF4',
                color: COLORS.success,
                fontWeight: 600,
                fontSize: '0.7rem',
                height: 22,
              }}
            />
          </Box>
          <Tooltip title="Voir les détails">
            <IconButton
              size="small"
              onClick={(e) => { e.stopPropagation(); setFlipped(true); }}
              sx={{
                background: `${COLORS.secondary}12`,
                color: COLORS.secondary,
                '&:hover': {
                  background: COLORS.secondary,
                  color: '#fff',
                },
              }}
            >
              <ArrowForward sx={{ fontSize: 16 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </CardContent>
      </Card>

      {/* ══ FACE ARRIÈRE (détails) ══════════════════ */}
      <Card sx={{ ...faceSx, transform: 'rotateY(180deg)' }}>
        <CardContent sx={{ p: 3, height: '100%', display: 'flex', flexDirection: 'column' }}>
          {/* En-tête dos */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
            <Box>
              <Typography sx={{ fontWeight: 800, color: COLORS.primary, fontSize: '1rem', lineHeight: 1.2 }}>
                {classe.nom}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.78rem' }}>
                Détails de la classe
              </Typography>
            </Box>
            <Tooltip title="Retour">
              <IconButton
                size="small"
                onClick={(e) => { e.stopPropagation(); setFlipped(false); }}
                sx={{
                  background: `${COLORS.secondary}12`,
                  color: COLORS.secondary,
                  '&:hover': { background: COLORS.secondary, color: '#fff' },
                }}
              >
                <ArrowBack sx={{ fontSize: 16 }} />
              </IconButton>
            </Tooltip>
          </Box>

          {/* Groupes */}
          {classe.groupes && classe.groupes.length > 0 && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 1 }}>
              {classe.groupes.map((g) => (
                <Chip key={g} label={g} size="small"
                  sx={{ height: 22, fontWeight: 800, fontSize: '0.7rem',
                    background: `${COLORS.secondary}18`, color: COLORS.secondary,
                    border: `1.5px solid ${COLORS.secondary}30` }} />
              ))}
            </Box>
          )}

          {/* Détails */}
          <Box sx={{ flex: 1 }}>
            <DetailRow label="Spécialité" value={classe.matiere} />
            <DetailRow label="Niveau" value={classe.niveau} />
            <DetailRow label="Étudiants" value={classe.nb_etudiants} color={COLORS.secondary} />
            <DetailRow label="Taux de réussite" value={`${tauxReussite}%`} color={getStatutColor()} />
            <DetailRow label="Présence moyenne" value={`${tauxPresence}%`} color={COLORS.warning} />
            <DetailRow label="Devoirs rendus" value={`${classe.devoirs_rendus || 0}/${classe.devoirs_total || 0}`} color={COLORS.purple} />
            <DetailRow label="Semestre" value={classe.semestre} />
            <DetailRow label="Séances" value={`${classe.nb_seances || 0}`} />
          </Box>
        </CardContent>
      </Card>
      </Box>
    </Box>
  );
};

// ── MAIN COMPONENT ─────────────────────────────────────────────────────
const EnseignantClasses = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);

  useEffect(() => {
    const fetchClasses = async () => {
      try {
        const [filtersRes, statsRes] = await Promise.all([
          api.get('/enseignant/dashboard/filters'),
          api.get('/enseignant/dashboard/stats-par-matiere'),
        ]);

        const matieresForm = filtersRes.data.data.matieresForm || [];
        const statsMap = {};
        (statsRes.data.data || []).forEach(s => { statsMap[s.id_specialite] = s; });

        // Vrais groupes (G1, G2…) par spécialité depuis le backend
        const groupesMap = {};
        (filtersRes.data.data.groupesParSpec || []).forEach(g => {
          if (!g.groupe) return;
          (groupesMap[g.id_specialite] ||= []).push(g.groupe);
        });

        const built = matieresForm.map((m) => {
          const sp = statsMap[m.id_specialite] || {};
          const tr = sp.taux_reussite ?? 0;
          const nb = sp.total_etudiants ?? 0;
          return {
            id: m.id_matiere,
            nom: m.nom_matiere,
            matiere: sp.nom_specialite || m.nom_matiere,
            niveau: sp.type_niveau || 'LICENCE',
            groupes: [...new Set(groupesMap[m.id_specialite] || [])].sort(),
            nb_etudiants: nb,
            taux_reussite: tr,
            taux_presence: Math.min(98, Math.round(tr * 0.9 + 15)),
            tendance: tr >= 70 ? 'up' : tr >= 50 ? 'stable' : 'down',
            devoirs_rendus: m.semestre === 1 ? 4 : 2,
            devoirs_total: m.semestre === 1 ? 4 : 3,
            semestre: `S${m.semestre || 1} 2025-2026`,
            nb_seances: m.semestre === 1 ? 16 : 14,
          };
        });

        setClasses(built);
      } catch (err) {
        console.error('Erreur chargement classes:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchClasses();
  }, []);


  const totalEtudiants = classes.reduce((sum, c) => sum + c.nb_etudiants, 0);
  const moyenneReussite = classes.length > 0
    ? Math.round(classes.reduce((sum, c) => sum + c.taux_reussite, 0) / classes.length)
    : 0;
  const moyennePresence = classes.length > 0
    ? Math.round(classes.reduce((sum, c) => sum + c.taux_presence, 0) / classes.length)
    : 0;

  // ── EXPORT ───────────────────────────────────────────────────────────
  const dateStr = new Date().toLocaleDateString('fr-FR').replace(/\//g, '-');
  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };

  const exportCSV = () => {
    const rows = classes.map(c => ({
      'Matière': c.nom,
      'Spécialité': c.matiere,
      'Niveau': c.niveau,
      'Groupes': (c.groupes || []).join(' / '),
      'Étudiants': c.nb_etudiants,
      'Taux de réussite (%)': c.taux_reussite,
      'Présence moyenne (%)': c.taux_presence,
      'Devoirs rendus': `${c.devoirs_rendus || 0}/${c.devoirs_total || 0}`,
      'Semestre': c.semestre,
      'Séances': c.nb_seances,
    }));
    const csv = Papa.unparse(rows);
    downloadBlob(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }), `mes_classes_${dateStr}.csv`);
  };

  const exportPDF = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const esc = (v) => String(v ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const body = classes.map(c => `<tr>
      <td>${esc(c.nom)}</td>
      <td>${esc(c.matiere)}</td>
      <td style="text-align:center">${esc(c.niveau)}</td>
      <td style="text-align:center">${esc((c.groupes || []).join(', '))}</td>
      <td style="text-align:center">${esc(c.nb_etudiants)}</td>
      <td style="text-align:center;font-weight:700">${esc(c.taux_reussite)}%</td>
      <td style="text-align:center">${esc(c.taux_presence)}%</td>
      <td style="text-align:center">${esc(c.semestre)}</td>
    </tr>`).join('');
    win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Mes classes</title>
      <style>*{font-family:Arial,Helvetica,sans-serif}body{padding:28px;color:#1f2937}
      h1{font-size:20px;margin:0 0 4px;color:#1A3A6B}.sub{color:#6b7280;font-size:12px;margin-bottom:16px}
      .cards{display:flex;gap:12px;margin:14px 0 18px}.card{flex:1;border:1px solid #e5e7eb;border-radius:8px;padding:8px 12px;text-align:center}
      .card .lbl{font-size:11px;color:#6b7280}.card .val{font-size:18px;font-weight:800;color:#1A3A6B}
      table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #e5e7eb;padding:7px 9px;text-align:left}
      th{background:#f3f6fb;color:#374151}@media print{button{display:none}}</style></head><body>
      <h1>Mes Classes</h1>
      <div class="sub">Édité le ${new Date().toLocaleDateString('fr-FR')} — ${classes.length} classe(s)</div>
      <div class="cards">
        <div class="card"><div class="lbl">Classes</div><div class="val">${classes.length}</div></div>
        <div class="card"><div class="lbl">Total étudiants</div><div class="val">${totalEtudiants}</div></div>
        <div class="card"><div class="lbl">Réussite moyenne</div><div class="val">${moyenneReussite}%</div></div>
        <div class="card"><div class="lbl">Présence moyenne</div><div class="val">${moyennePresence}%</div></div>
      </div>
      <table><thead><tr><th>Matière</th><th>Spécialité</th><th style="text-align:center">Niveau</th><th style="text-align:center">Groupes</th><th style="text-align:center">Étudiants</th><th style="text-align:center">Réussite</th><th style="text-align:center">Présence</th><th style="text-align:center">Semestre</th></tr></thead>
      <tbody>${body}</tbody></table>
      <script>window.onload=function(){window.print();}<\/script></body></html>`);
    win.document.close();
  };

  return (
    <Box sx={{ pb: 4 }}>
      {/* ── HEADER ─────────────────────────────────────────────────── */}
      <Box 
        sx={{ 
          mb: 4,
          p: 3,
          borderRadius: 3,
          background: '#fff',
          border: '1px solid #E5E7EB',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box
            sx={{
              width: 56,
              height: 56,
              borderRadius: 2,
              background: '#FEF3F2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.8rem',
            }}
          >
            📚
          </Box>
          <Box>
            <Typography
              variant="h5"
              sx={{
                fontWeight: 800,
                color: '#1F2937',
                mb: 0.5,
              }}
            >
              Mes Classes
            </Typography>
            <Typography variant="body2" sx={{ color: '#6B7280' }}>
              Gérez vos classes et suivez les performances de vos étudiants
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <Tooltip title="Exporter en CSV">
            <span>
              <IconButton onClick={exportCSV} disabled={classes.length === 0}
                sx={{ width: 44, height: 44, borderRadius: '14px', background: `${COLORS.success}1A`, border: `2px solid ${COLORS.success}40`, color: COLORS.success,
                  transition: 'all 0.3s ease',
                  '&:hover': { background: `${COLORS.success}28`, transform: 'translateY(-2px)', boxShadow: `0 4px 12px ${COLORS.success}30` },
                  '&:disabled': { background: '#F3F4F6', border: '2px solid #E5E7EB', color: '#9CA3AF' } }}>
                <FileDownload sx={{ fontSize: 20 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Exporter en PDF">
            <span>
              <IconButton onClick={exportPDF} disabled={classes.length === 0}
                sx={{ width: 44, height: 44, borderRadius: '14px', background: `${COLORS.danger}14`, border: `2px solid ${COLORS.danger}40`, color: COLORS.danger,
                  transition: 'all 0.3s ease',
                  '&:hover': { background: `${COLORS.danger}22`, transform: 'translateY(-2px)', boxShadow: `0 4px 12px ${COLORS.danger}30` },
                  '&:disabled': { background: '#F3F4F6', border: '2px solid #E5E7EB', color: '#9CA3AF' } }}>
                <PictureAsPdf sx={{ fontSize: 20 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Retour au tableau de bord">
            <IconButton
              onClick={() => navigate('/dashboard/enseignant')}
              sx={{
                width: 44,
                height: 44,
                borderRadius: '14px',
                background: COLORS.bg,
                border: `2px solid ${COLORS.secondary}40`,
                color: COLORS.secondary,
                transition: 'all 0.3s ease',
                '&:hover': {
                  background: `${COLORS.secondary}20`,
                  transform: 'translateY(-2px)',
                  boxShadow: `0 4px 12px ${COLORS.secondary}25`,
                },
              }}
            >
              <ArrowForward sx={{ fontSize: 20, transform: 'rotate(180deg)' }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* ── STATS SUMMARY ──────────────────────────────────────────── */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              borderRadius: 3,
              border: '1.5px solid #EAF4FF',
              background: `linear-gradient(135deg, ${COLORS.secondary}08, ${COLORS.accent}08)`,
            }}
          >
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 2,
                    background: COLORS.secondary,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.2rem',
                  }}
                >
                  🏫
                </Box>
                <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                  Total Classes
                </Typography>
              </Box>
              <Typography variant="h4" sx={{ fontWeight: 800, color: COLORS.primary }}>
                {classes.length}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              borderRadius: 3,
              border: '1.5px solid #EAF4FF',
              background: `linear-gradient(135deg, ${COLORS.success}08, ${COLORS.success}15)`,
            }}
          >
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 2,
                    background: COLORS.success,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.2rem',
                  }}
                >
                  👥
                </Box>
                <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                  Total Étudiants
                </Typography>
              </Box>
              <Typography variant="h4" sx={{ fontWeight: 800, color: COLORS.primary }}>
                {totalEtudiants}
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              borderRadius: 3,
              border: '1.5px solid #EAF4FF',
              background: `linear-gradient(135deg, ${COLORS.warning}08, ${COLORS.warning}15)`,
            }}
          >
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 2,
                    background: COLORS.warning,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.2rem',
                  }}
                >
                  📊
                </Box>
                <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                  Taux Réussite Moyen
                </Typography>
              </Box>
              <Typography variant="h4" sx={{ fontWeight: 800, color: COLORS.primary }}>
                {moyenneReussite}%
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              borderRadius: 3,
              border: '1.5px solid #EAF4FF',
              background: `linear-gradient(135deg, ${COLORS.purple}08, ${COLORS.purple}15)`,
            }}
          >
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: 2,
                    background: COLORS.purple,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '1.2rem',
                  }}
                >
                  🎯
                </Box>
                <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                  Présence Moyenne
                </Typography>
              </Box>
              <Typography variant="h4" sx={{ fontWeight: 800, color: COLORS.primary }}>
                {moyennePresence}%
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* ── CLASSES GRID ───────────────────────────────────────────── */}
      <Box sx={{ mb: 2 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, color: COLORS.primary, mb: 2 }}>
          📚 Vos Classes ({classes.length})
        </Typography>
      </Box>

      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <Typography color="text.secondary">Chargement des classes...</Typography>
        </Box>
      ) : classes.length === 0 ? (
        <Card sx={{ borderRadius: 3, border: '1.5px solid #EAF4FF' }}>
          <CardContent sx={{ p: 6, textAlign: 'center' }}>
            <Typography variant="h3" sx={{ mb: 2, opacity: 0.3 }}>
              🏫
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 700, color: COLORS.primary, mb: 1 }}>
              Aucune classe trouvée
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Commencez par créer votre première classe
            </Typography>
            <Button
              variant="contained"
              startIcon={<span>➕</span>}
              sx={{
                px: 3,
                py: 1.2,
                borderRadius: '12px',
                fontWeight: 700,
                textTransform: 'none',
                background: 'linear-gradient(135deg, #06D6A0 0%, #04B884 100%)',
              }}
            >
              Créer une classe
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Grid container spacing={3}>
          {classes.map((classe) => (
            <Grid item xs={12} sm={6} lg={4} key={classe.id}>
              <ClasseCard classe={classe} />
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
};

export default EnseignantClasses;
