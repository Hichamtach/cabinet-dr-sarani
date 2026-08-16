const express = require('express');
const router = express.Router();
const { isMySQL, getPool, getMemoryStore, saveMemoryStore } = require('../config/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

/**
 * GET /api/prescriptions/patient/:patient_id
 * Liste des ordonnances pour un patient
 */
router.get('/patient/:patient_id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const patientId = parseInt(req.params.patient_id, 10);

    if (isMySQL()) {
      const pool = getPool();
      const [rows] = await pool.query(`
        SELECT pr.*, u.full_name AS doctor_name
        FROM prescriptions pr
        LEFT JOIN users u ON pr.created_by = u.id
        WHERE pr.patient_id = ?
        ORDER BY pr.date_prescription DESC
      `, [patientId]);

      // Parser le JSON des médicaments
      const formatted = rows.map(r => ({
        ...r,
        medicaments_json: typeof r.medicaments_json === 'string' ? JSON.parse(r.medicaments_json) : r.medicaments_json
      }));

      return res.json({ success: true, data: formatted });
    } else {
      const store = getMemoryStore();
      const list = store.prescriptions
        .filter(p => p.patient_id === patientId)
        .map(p => {
          const doc = store.users.find(u => u.id === p.created_by);
          return {
            ...p,
            doctor_name: doc ? doc.full_name : 'Dr. Saghrani Afaf'
          };
        });

      list.sort((a, b) => new Date(b.date_prescription) - new Date(a.date_prescription));
      return res.json({ success: true, data: list });
    }
  } catch (error) {
    console.error('Erreur ordonnances patient:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/prescriptions/:id
 * Détail d'une ordonnance avec données du patient pour impression
 */
router.get('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const presId = parseInt(req.params.id, 10);

    if (isMySQL()) {
      const pool = getPool();
      const [rows] = await pool.query(`
        SELECT pr.*, 
               p.nom AS patient_nom, p.prenom AS patient_prenom, p.date_naissance, p.sexe, p.code_patient,
               u.full_name AS doctor_name
        FROM prescriptions pr
        JOIN patients p ON pr.patient_id = p.id
        LEFT JOIN users u ON pr.created_by = u.id
        WHERE pr.id = ?
      `, [presId]);

      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Ordonnance introuvable.' });
      }

      const ord = rows[0];
      ord.medicaments_json = typeof ord.medicaments_json === 'string' ? JSON.parse(ord.medicaments_json) : ord.medicaments_json;
      return res.json({ success: true, data: ord });
    } else {
      const store = getMemoryStore();
      const ord = store.prescriptions.find(p => p.id === presId);
      if (!ord) {
        return res.status(404).json({ success: false, message: 'Ordonnance introuvable.' });
      }

      const patient = store.patients.find(p => p.id === ord.patient_id);
      const doctor = store.users.find(u => u.id === ord.created_by);

      const enriched = {
        ...ord,
        patient_nom: patient ? patient.nom : '',
        patient_prenom: patient ? patient.prenom : '',
        date_naissance: patient ? patient.date_naissance : '',
        sexe: patient ? patient.sexe : '',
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
 * POST /api/prescriptions
 * Créer une nouvelle ordonnance
 */
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { patient_id, visit_id, date_prescription, medicaments, instructions, duree_traitement_globale } = req.body;

    if (!patient_id || !medicaments || !Array.isArray(medicaments) || medicaments.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Patient et au moins un médicament avec posologie sont requis.'
      });
    }

    const currentYear = new Date().getFullYear();
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const numero_ordonnance = `ORD-${currentYear}-${randomNum}`;
    const datePresc = date_prescription || new Date().toISOString().split('T')[0];

    if (isMySQL()) {
      const pool = getPool();
      const [result] = await pool.query(`
        INSERT INTO prescriptions (
          patient_id, visit_id, numero_ordonnance, date_prescription,
          medicaments_json, instructions, duree_traitement_globale, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        patient_id,
        visit_id || null,
        numero_ordonnance,
        datePresc,
        JSON.stringify(medicaments),
        instructions || null,
        duree_traitement_globale || '1 Mois',
        req.user.id
      ]);

      return res.status(201).json({
        success: true,
        message: `Ordonnance ${numero_ordonnance} créée avec succès.`,
        data: { id: result.insertId, numero_ordonnance }
      });
    } else {
      const store = getMemoryStore();
      const newId = store.prescriptions.length > 0 ? Math.max(...store.prescriptions.map(p => p.id)) + 1 : 1;
      const newPresc = {
        id: newId,
        patient_id: parseInt(patient_id, 10),
        visit_id: visit_id ? parseInt(visit_id, 10) : null,
        numero_ordonnance,
        date_prescription: datePresc,
        medicaments_json: medicaments,
        instructions: instructions || null,
        duree_traitement_globale: duree_traitement_globale || '1 Mois',
        created_by: req.user.id,
        created_at: new Date().toISOString()
      };

      store.prescriptions.push(newPresc);
      saveMemoryStore();

      return res.status(201).json({
        success: true,
        message: `Ordonnance ${numero_ordonnance} créée avec succès.`,
        data: newPresc
      });
    }
  } catch (error) {
    console.error('Erreur création ordonnance:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/prescriptions/:id
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const presId = parseInt(req.params.id, 10);

    if (isMySQL()) {
      const pool = getPool();
      await pool.query('DELETE FROM prescriptions WHERE id = ?', [presId]);
      return res.json({ success: true, message: 'Ordonnance supprimée.' });
    } else {
      const store = getMemoryStore();
      const index = store.prescriptions.findIndex(p => p.id === presId);
      if (index === -1) {
        return res.status(404).json({ success: false, message: 'Ordonnance introuvable.' });
      }
      store.prescriptions.splice(index, 1);
      saveMemoryStore();
      return res.json({ success: true, message: 'Ordonnance supprimée.' });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
