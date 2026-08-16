const express = require('express');
const router = express.Router();
const { isMySQL, getPool, getMemoryStore, saveMemoryStore } = require('../config/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

/**
 * GET /api/invoices
 * Liste des factures
 */
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (isMySQL()) {
      const pool = getPool();
      const [rows] = await pool.query(`
        SELECT inv.*, 
               p.nom AS patient_nom, p.prenom AS patient_prenom, p.code_patient, p.telephone AS patient_tel
        FROM invoices inv
        JOIN patients p ON inv.patient_id = p.id
        ORDER BY inv.date_facture DESC, inv.id DESC
      `);
      return res.json({ success: true, data: rows });
    } else {
      const store = getMemoryStore();
      const list = store.invoices.map(inv => {
        const patient = store.patients.find(p => p.id === inv.patient_id);
        return {
          ...inv,
          patient_nom: patient ? patient.nom : 'Inconnu',
          patient_prenom: patient ? patient.prenom : '',
          code_patient: patient ? patient.code_patient : '',
          patient_tel: patient ? patient.telephone : ''
        };
      });
      list.sort((a, b) => new Date(b.date_facture) - new Date(a.date_facture));
      return res.json({ success: true, data: list });
    }
  } catch (error) {
    console.error('Erreur factures:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/invoices/:id
 * Fiche détaillée d'une facture pour impression
 */
router.get('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const invId = parseInt(req.params.id, 10);

    if (isMySQL()) {
      const pool = getPool();
      const [rows] = await pool.query(`
        SELECT inv.*, 
               p.nom AS patient_nom, p.prenom AS patient_prenom, p.adresse AS patient_adresse,
               p.telephone AS patient_tel, p.code_patient,
               u.full_name AS doctor_name
        FROM invoices inv
        JOIN patients p ON inv.patient_id = p.id
        LEFT JOIN users u ON inv.created_by = u.id
        WHERE inv.id = ?
      `, [invId]);

      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Facture introuvable.' });
      }

      return res.json({ success: true, data: rows[0] });
    } else {
      const store = getMemoryStore();
      const inv = store.invoices.find(i => i.id === invId);
      if (!inv) {
        return res.status(404).json({ success: false, message: 'Facture introuvable.' });
      }

      const patient = store.patients.find(p => p.id === inv.patient_id);
      const doctor = store.users.find(u => u.id === inv.created_by);

      const enriched = {
        ...inv,
        patient_nom: patient ? patient.nom : '',
        patient_prenom: patient ? patient.prenom : '',
        patient_adresse: patient ? patient.adresse : '',
        patient_tel: patient ? patient.telephone : '',
        code_patient: patient ? patient.code_patient : '',
        doctor_name: doctor ? doctor.full_name : 'Dr. Saghrani Afaf'
      };

      return res.json({ success: true, data: enriched });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/invoices
 * Créer une nouvelle facture
 */
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { patient_id, visit_id, date_facture, description_acte, montant_total, mode_paiement, statut_paiement, notes } = req.body;

    if (!patient_id || montant_total === undefined || montant_total === null) {
      return res.status(400).json({
        success: false,
        message: 'Patient et Montant de la consultation sont requis.'
      });
    }

    const currentYear = new Date().getFullYear();
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const numero_facture = `FAC-${currentYear}-${randomNum}`;
    const dateFact = date_facture || new Date().toISOString().split('T')[0];

    if (isMySQL()) {
      const pool = getPool();
      const [result] = await pool.query(`
        INSERT INTO invoices (
          patient_id, visit_id, numero_facture, date_facture,
          description_acte, montant_total, mode_paiement, statut_paiement, notes, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        patient_id,
        visit_id || null,
        numero_facture,
        dateFact,
        description_acte || 'Consultation Psychiatrique & Suivi Thérapeutique',
        parseFloat(montant_total),
        mode_paiement || 'especes',
        statut_paiement || 'paye',
        notes || null,
        req.user.id
      ]);

      return res.status(201).json({
        success: true,
        message: `Facture ${numero_facture} générée avec succès.`,
        data: { id: result.insertId, numero_facture }
      });
    } else {
      const store = getMemoryStore();
      const newId = store.invoices.length > 0 ? Math.max(...store.invoices.map(i => i.id)) + 1 : 1;
      const newInv = {
        id: newId,
        patient_id: parseInt(patient_id, 10),
        visit_id: visit_id ? parseInt(visit_id, 10) : null,
        numero_facture,
        date_facture: dateFact,
        description_acte: description_acte || 'Consultation Psychiatrique & Suivi Thérapeutique',
        montant_total: parseFloat(montant_total),
        mode_paiement: mode_paiement || 'especes',
        statut_paiement: statut_paiement || 'paye',
        notes: notes || null,
        created_by: req.user.id,
        created_at: new Date().toISOString()
      };

      store.invoices.push(newInv);
      saveMemoryStore();

      return res.status(201).json({
        success: true,
        message: `Facture ${numero_facture} générée avec succès.`,
        data: newInv
      });
    }
  } catch (error) {
    console.error('Erreur création facture:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/invoices/:id
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const invId = parseInt(req.params.id, 10);

    if (isMySQL()) {
      const pool = getPool();
      await pool.query('DELETE FROM invoices WHERE id = ?', [invId]);
      return res.json({ success: true, message: 'Facture supprimée.' });
    } else {
      const store = getMemoryStore();
      const index = store.invoices.findIndex(i => i.id === invId);
      if (index === -1) {
        return res.status(404).json({ success: false, message: 'Facture introuvable.' });
      }
      store.invoices.splice(index, 1);
      saveMemoryStore();
      return res.json({ success: true, message: 'Facture supprimée.' });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
