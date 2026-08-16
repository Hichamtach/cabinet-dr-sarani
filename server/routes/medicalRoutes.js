const express = require('express');
const router = express.Router();
const { isMySQL, getPool, getMemoryStore, saveMemoryStore } = require('../config/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

/**
 * GET /api/medical/patient/:patient_id
 * Consulter le dossier psychiatrique, protocoles et antécédents
 * CONFIDENTIEL : Réservé exclusivement à l'Administrateur (Dr. Saghrani Afaf)
 */
router.get('/patient/:patient_id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const patientId = parseInt(req.params.patient_id, 10);

    if (isMySQL()) {
      const pool = getPool();
      const [rows] = await pool.query(
        'SELECT * FROM medical_records WHERE patient_id = ?',
        [patientId]
      );

      if (rows.length === 0) {
        return res.json({
          success: true,
          data: {
            patient_id: patientId,
            diagnostic_principal: '',
            diagnostic_secondaire: '',
            code_cim_dsm: '',
            antecedents_personnels: '',
            antecedents_familiaux_psy: '',
            histoire_maladie: '',
            protocole_therapeutique: '',
            medicaments_actuels: '',
            observations_confidentielles: '',
            derniere_evaluation: null
          }
        });
      }

      return res.json({ success: true, data: rows[0] });
    } else {
      const store = getMemoryStore();
      const record = store.medical_records.find(m => m.patient_id === patientId);

      if (!record) {
        return res.json({
          success: true,
          data: {
            patient_id: patientId,
            diagnostic_principal: '',
            diagnostic_secondaire: '',
            code_cim_dsm: '',
            antecedents_personnels: '',
            antecedents_familiaux_psy: '',
            histoire_maladie: '',
            protocole_therapeutique: '',
            medicaments_actuels: '',
            observations_confidentielles: '',
            derniere_evaluation: null
          }
        });
      }

      return res.json({ success: true, data: record });
    }
  } catch (error) {
    console.error('Erreur récupération dossier médical:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/medical/patient/:patient_id
 * Enregistrer ou mettre à jour le protocole et les médicaments du patient
 * CONFIDENTIEL : Réservé exclusivement à l'Administrateur (Dr. Saghrani Afaf)
 */
router.post('/patient/:patient_id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const patientId = parseInt(req.params.patient_id, 10);
    const {
      diagnostic_principal,
      diagnostic_secondaire,
      code_cim_dsm,
      antecedents_personnels,
      antecedents_familiaux_psy,
      histoire_maladie,
      protocole_therapeutique,
      medicaments_actuels,
      observations_confidentielles,
      derniere_evaluation
    } = req.body;

    const evalDate = derniere_evaluation || new Date().toISOString().split('T')[0];

    if (isMySQL()) {
      const pool = getPool();
      await pool.query(`
        INSERT INTO medical_records (
          patient_id, diagnostic_principal, diagnostic_secondaire, code_cim_dsm,
          antecedents_personnels, antecedents_familiaux_psy, histoire_maladie,
          protocole_therapeutique, medicaments_actuels, observations_confidentielles,
          derniere_evaluation
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          diagnostic_principal = VALUES(diagnostic_principal),
          diagnostic_secondaire = VALUES(diagnostic_secondaire),
          code_cim_dsm = VALUES(code_cim_dsm),
          antecedents_personnels = VALUES(antecedents_personnels),
          antecedents_familiaux_psy = VALUES(antecedents_familiaux_psy),
          histoire_maladie = VALUES(histoire_maladie),
          protocole_therapeutique = VALUES(protocole_therapeutique),
          medicaments_actuels = VALUES(medicaments_actuels),
          observations_confidentielles = VALUES(observations_confidentielles),
          derniere_evaluation = VALUES(derniere_evaluation)
      `, [
        patientId, diagnostic_principal, diagnostic_secondaire, code_cim_dsm,
        antecedents_personnels, antecedents_familiaux_psy, histoire_maladie,
        protocole_therapeutique, medicaments_actuels, observations_confidentielles,
        evalDate
      ]);

      return res.json({
        success: true,
        message: 'Protocole thérapeutique et dossier psychiatrique enregistrés avec succès.'
      });
    } else {
      const store = getMemoryStore();
      let record = store.medical_records.find(m => m.patient_id === patientId);

      if (!record) {
        const newId = store.medical_records.length > 0 ? Math.max(...store.medical_records.map(m => m.id)) + 1 : 1;
        record = {
          id: newId,
          patient_id: patientId,
          diagnostic_principal: diagnostic_principal || '',
          diagnostic_secondaire: diagnostic_secondaire || '',
          code_cim_dsm: code_cim_dsm || '',
          antecedents_personnels: antecedents_personnels || '',
          antecedents_familiaux_psy: antecedents_familiaux_psy || '',
          histoire_maladie: histoire_maladie || '',
          protocole_therapeutique: protocole_therapeutique || '',
          medicaments_actuels: medicaments_actuels || '',
          observations_confidentielles: observations_confidentielles || '',
          derniere_evaluation: evalDate,
          updated_at: new Date().toISOString()
        };
        store.medical_records.push(record);
      } else {
        Object.assign(record, {
          diagnostic_principal,
          diagnostic_secondaire,
          code_cim_dsm,
          antecedents_personnels,
          antecedents_familiaux_psy,
          histoire_maladie,
          protocole_therapeutique,
          medicaments_actuels,
          observations_confidentielles,
          derniere_evaluation: evalDate,
          updated_at: new Date().toISOString()
        });
      }

      saveMemoryStore();
      return res.json({
        success: true,
        message: 'Protocole thérapeutique et dossier psychiatrique enregistrés avec succès.'
      });
    }
  } catch (error) {
    console.error('Erreur enregistrement dossier médical:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
