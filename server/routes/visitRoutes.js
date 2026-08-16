const express = require('express');
const router = express.Router();
const { isMySQL, getPool, getMemoryStore, saveMemoryStore } = require('../config/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

/**
 * GET /api/visits
 * Liste des visites et rendez-vous (avec filtres date et statut)
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { date, patient_id, statut } = req.query;

    if (isMySQL()) {
      const pool = getPool();
      let query = `
        SELECT v.*, 
               p.nom AS patient_nom, p.prenom AS patient_prenom, p.telephone AS patient_tel, p.code_patient,
               u.full_name AS created_by_name
        FROM visits v
        JOIN patients p ON v.patient_id = p.id
        LEFT JOIN users u ON v.created_by = u.id
      `;
      const conditions = [];
      const params = [];

      if (date) {
        conditions.push('v.date_visite = ?');
        params.push(date);
      }
      if (patient_id) {
        conditions.push('v.patient_id = ?');
        params.push(patient_id);
      }
      if (statut) {
        conditions.push('v.statut = ?');
        params.push(statut);
      }

      if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
      }

      query += ' ORDER BY v.date_visite ASC, v.heure_visite ASC';
      const [rows] = await pool.query(query, params);
      return res.json({ success: true, data: rows });
    } else {
      const store = getMemoryStore();
      let list = [...store.visits];

      if (date) list = list.filter(v => v.date_visite === date);
      if (patient_id) list = list.filter(v => v.patient_id === parseInt(patient_id, 10));
      if (statut) list = list.filter(v => v.statut === statut);

      const enriched = list.map(v => {
        const patient = store.patients.find(p => p.id === v.patient_id);
        const creator = store.users.find(u => u.id === v.created_by);
        return {
          ...v,
          patient_nom: patient ? patient.nom : 'Inconnu',
          patient_prenom: patient ? patient.prenom : '',
          patient_tel: patient ? patient.telephone : '',
          code_patient: patient ? patient.code_patient : '',
          created_by_name: creator ? creator.full_name : 'Système'
        };
      });

      enriched.sort((a, b) => {
        const dateA = new Date(`${a.date_visite}T${a.heure_visite || '00:00'}`);
        const dateB = new Date(`${b.date_visite}T${b.heure_visite || '00:00'}`);
        return dateA - dateB;
      });

      return res.json({ success: true, data: enriched });
    }
  } catch (error) {
    console.error('Erreur récupération visites:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/visits
 * Créer un nouveau rendez-vous / visite avec date et heure précises
 * Accessible : Admin ET Secrétaire
 */
router.post('/', authenticateToken, async (req, res) => {
  try {
    const { patient_id, date_visite, heure_visite, motif, notes_secretaire } = req.body;

    if (!patient_id || !date_visite || !heure_visite || !motif) {
      return res.status(400).json({
        success: false,
        message: 'Patient, Date de visite, Heure et Motif de consultation sont obligatoires.'
      });
    }

    if (isMySQL()) {
      const pool = getPool();
      const [result] = await pool.query(`
        INSERT INTO visits (patient_id, date_visite, heure_visite, motif, notes_secretaire, created_by)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [patient_id, date_visite, heure_visite, motif.trim(), notes_secretaire || null, req.user.id]);

      return res.status(201).json({
        success: true,
        message: `Rendez-vous fixé pour le ${date_visite} à ${heure_visite}.`,
        data: { id: result.insertId }
      });
    } else {
      const store = getMemoryStore();
      const newId = store.visits.length > 0 ? Math.max(...store.visits.map(v => v.id)) + 1 : 1;
      const newVisit = {
        id: newId,
        patient_id: parseInt(patient_id, 10),
        date_visite,
        heure_visite,
        motif: motif.trim(),
        statut: 'programme',
        notes_secretaire: notes_secretaire || null,
        created_by: req.user.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      store.visits.push(newVisit);
      saveMemoryStore();

      return res.status(201).json({
        success: true,
        message: `Rendez-vous fixé pour le ${date_visite} à ${heure_visite}.`,
        data: newVisit
      });
    }
  } catch (error) {
    console.error('Erreur création visite:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/visits/:id/status
 * Mettre à jour le statut d'une visite (ex: en attente, en consultation, terminé, annulé)
 */
router.put('/:id/status', authenticateToken, async (req, res) => {
  try {
    const visitId = parseInt(req.params.id, 10);
    const { statut } = req.body;

    const validStatus = ['programme', 'en_attente', 'en_consultation', 'termine', 'annule'];
    if (!validStatus.includes(statut)) {
      return res.status(400).json({ success: false, message: 'Statut invalide.' });
    }

    if (isMySQL()) {
      const pool = getPool();
      await pool.query('UPDATE visits SET statut = ? WHERE id = ?', [statut, visitId]);
      return res.json({ success: true, message: `Statut de la visite mis à jour : ${statut}` });
    } else {
      const store = getMemoryStore();
      const visit = store.visits.find(v => v.id === visitId);
      if (!visit) {
        return res.status(404).json({ success: false, message: 'Visite introuvable.' });
      }
      visit.statut = statut;
      visit.updated_at = new Date().toISOString();
      saveMemoryStore();
      return res.json({ success: true, message: `Statut de la visite mis à jour : ${statut}` });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/visits/:id
 * Supprimer un rendez-vous (Admin only)
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const visitId = parseInt(req.params.id, 10);

    if (isMySQL()) {
      const pool = getPool();
      await pool.query('DELETE FROM visits WHERE id = ?', [visitId]);
      return res.json({ success: true, message: 'Rendez-vous supprimé avec succès.' });
    } else {
      const store = getMemoryStore();
      const index = store.visits.findIndex(v => v.id === visitId);
      if (index === -1) {
        return res.status(404).json({ success: false, message: 'Visite introuvable.' });
      }
      store.visits.splice(index, 1);
      saveMemoryStore();
      return res.json({ success: true, message: 'Rendez-vous supprimé avec succès.' });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
