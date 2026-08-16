const express = require('express');
const router = express.Router();
const { isMySQL, getPool, getMemoryStore, saveMemoryStore } = require('../config/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

/**
 * GET /api/patients
 * Liste des patients avec recherche (Nom, Téléphone, Code)
 * Accessible : Admin et Assistant
 */
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { search } = req.query;

    if (isMySQL()) {
      const pool = getPool();
      let query = `
        SELECT p.*, u.full_name AS created_by_name 
        FROM patients p 
        LEFT JOIN users u ON p.created_by = u.id 
      `;
      const params = [];

      if (search && search.trim()) {
        query += ` WHERE p.nom LIKE ? OR p.prenom LIKE ? OR p.telephone LIKE ? OR p.code_patient LIKE ? `;
        const searchTerm = `%${search.trim()}%`;
        params.push(searchTerm, searchTerm, searchTerm, searchTerm);
      }

      query += ` ORDER BY p.created_at DESC`;
      const [rows] = await pool.query(query, params);
      return res.json({ success: true, data: rows });
    } else {
      const store = getMemoryStore();
      let list = [...store.patients];

      if (search && search.trim()) {
        const s = search.trim().toLowerCase();
        list = list.filter(p => 
          p.nom.toLowerCase().includes(s) ||
          p.prenom.toLowerCase().includes(s) ||
          p.telephone.includes(s) ||
          p.code_patient.toLowerCase().includes(s)
        );
      }

      const enriched = list.map(p => {
        const creator = store.users.find(u => u.id === p.created_by);
        return {
          ...p,
          created_by_name: creator ? creator.full_name : 'Système'
        };
      });

      enriched.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return res.json({ success: true, data: enriched });
    }
  } catch (error) {
    console.error('Erreur récupération patients:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * GET /api/patients/:id
 * Fiche détaillée d'un patient
 */
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const patientId = parseInt(req.params.id, 10);

    if (isMySQL()) {
      const pool = getPool();
      const [rows] = await pool.query('SELECT * FROM patients WHERE id = ?', [patientId]);
      if (rows.length === 0) {
        return res.status(404).json({ success: false, message: 'Patient introuvable.' });
      }
      return res.json({ success: true, data: rows[0] });
    } else {
      const store = getMemoryStore();
      const patient = store.patients.find(p => p.id === patientId);
      if (!patient) {
        return res.status(404).json({ success: false, message: 'Patient introuvable.' });
      }
      return res.json({ success: true, data: patient });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/patients
 * Création d'un nouveau patient
 * Accessible : Admin ET Utilisateur Simple (Secrétaire)
 */
router.post('/', authenticateToken, async (req, res) => {
  try {
    const {
      nom,
      prenom,
      date_naissance,
      sexe,
      telephone,
      email,
      adresse,
      profession,
      situation_familiale,
      contact_urgence,
      remarques_generales
    } = req.body;

    if (!nom || !prenom || !date_naissance || !sexe || !telephone) {
      return res.status(400).json({
        success: false,
        message: 'Nom, Prénom, Date de naissance, Sexe et Téléphone sont obligatoires.'
      });
    }

    const currentYear = new Date().getFullYear();
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const code_patient = `PAT-${currentYear}-${randomNum}`;

    if (isMySQL()) {
      const pool = getPool();
      const [result] = await pool.query(`
        INSERT INTO patients (
          code_patient, nom, prenom, date_naissance, sexe, telephone,
          email, adresse, profession, situation_familiale, contact_urgence,
          remarques_generales, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `, [
        code_patient, nom.trim(), prenom.trim(), date_naissance, sexe,
        telephone.trim(), email ? email.trim() : null, adresse ? adresse.trim() : null,
        profession ? profession.trim() : null, situation_familiale || null,
        contact_urgence || null, remarques_generales || null, req.user.id
      ]);

      return res.status(201).json({
        success: true,
        message: `Patient ${nom.toUpperCase()} ${prenom} enregistré avec succès (Code: ${code_patient}).`,
        data: { id: result.insertId, code_patient }
      });
    } else {
      const store = getMemoryStore();
      const newId = store.patients.length > 0 ? Math.max(...store.patients.map(p => p.id)) + 1 : 1;
      const newPatient = {
        id: newId,
        code_patient,
        nom: nom.trim(),
        prenom: prenom.trim(),
        date_naissance,
        sexe,
        telephone: telephone.trim(),
        email: email ? email.trim() : null,
        adresse: adresse ? adresse.trim() : null,
        profession: profession ? profession.trim() : null,
        situation_familiale: situation_familiale || null,
        contact_urgence: contact_urgence || null,
        remarques_generales: remarques_generales || null,
        created_by: req.user.id,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      store.patients.push(newPatient);
      saveMemoryStore();

      return res.status(201).json({
        success: true,
        message: `Patient ${nom.toUpperCase()} ${prenom} enregistré avec succès (Code: ${code_patient}).`,
        data: newPatient
      });
    }
  } catch (error) {
    console.error('Erreur création patient:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * PUT /api/patients/:id
 * Modification d'une fiche patient
 */
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    const patientId = parseInt(req.params.id, 10);
    const {
      nom,
      prenom,
      date_naissance,
      sexe,
      telephone,
      email,
      adresse,
      profession,
      situation_familiale,
      contact_urgence,
      remarques_generales
    } = req.body;

    if (isMySQL()) {
      const pool = getPool();
      await pool.query(`
        UPDATE patients SET
          nom = ?, prenom = ?, date_naissance = ?, sexe = ?,
          telephone = ?, email = ?, adresse = ?, profession = ?,
          situation_familiale = ?, contact_urgence = ?, remarques_generales = ?
        WHERE id = ?
      `, [
        nom, prenom, date_naissance, sexe,
        telephone, email, adresse, profession,
        situation_familiale, contact_urgence, remarques_generales,
        patientId
      ]);
      return res.json({ success: true, message: 'Fiche patient mise à jour avec succès.' });
    } else {
      const store = getMemoryStore();
      const patient = store.patients.find(p => p.id === patientId);
      if (!patient) {
        return res.status(404).json({ success: false, message: 'Patient introuvable.' });
      }

      Object.assign(patient, {
        nom: nom !== undefined ? nom.trim() : patient.nom,
        prenom: prenom !== undefined ? prenom.trim() : patient.prenom,
        date_naissance: date_naissance || patient.date_naissance,
        sexe: sexe || patient.sexe,
        telephone: telephone !== undefined ? telephone.trim() : patient.telephone,
        email: email !== undefined ? email : patient.email,
        adresse: adresse !== undefined ? adresse : patient.adresse,
        profession: profession !== undefined ? profession : patient.profession,
        situation_familiale: situation_familiale !== undefined ? situation_familiale : patient.situation_familiale,
        contact_urgence: contact_urgence !== undefined ? contact_urgence : patient.contact_urgence,
        remarques_generales: remarques_generales !== undefined ? remarques_generales : patient.remarques_generales,
        updated_at: new Date().toISOString()
      });

      saveMemoryStore();
      return res.json({ success: true, message: 'Fiche patient mise à jour avec succès.' });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/patients/:id
 * Suppression d'un patient
 * STRICTEMENT RÉSERVÉ À L'ADMINISTRATEUR (Dr. Saghrani Afaf)
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const patientId = parseInt(req.params.id, 10);

    if (isMySQL()) {
      const pool = getPool();
      const [result] = await pool.query('DELETE FROM patients WHERE id = ?', [patientId]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Patient introuvable.' });
      }
      return res.json({ success: true, message: 'Patient et dossier supprimés avec succès.' });
    } else {
      const store = getMemoryStore();
      const index = store.patients.findIndex(p => p.id === patientId);
      if (index === -1) {
        return res.status(404).json({ success: false, message: 'Patient introuvable.' });
      }

      // Supprimer les données en cascade dans le store local
      store.patients.splice(index, 1);
      store.visits = store.visits.filter(v => v.patient_id !== patientId);
      store.medical_records = store.medical_records.filter(m => m.patient_id !== patientId);
      store.prescriptions = store.prescriptions.filter(p => p.patient_id !== patientId);
      store.invoices = store.invoices.filter(i => i.patient_id !== patientId);

      saveMemoryStore();
      return res.json({ success: true, message: 'Patient et son historique supprimés avec succès.' });
    }
  } catch (error) {
    console.error('Erreur suppression patient:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
