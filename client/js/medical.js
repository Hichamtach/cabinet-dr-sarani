/**
 * Module Dossier Psychiatrique & Protocoles Thérapeutiques
 * Espace Confidentiel réservé au Dr. Saghrani Afaf (Admin)
 */

const MedicalModule = {
  currentPatientId: null,

  async openDossier(patientId) {
    if (!Auth.isAdmin()) {
      App.showToast('Accès confidentiel réservé au Dr. Saghrani Afaf.', 'warning');
      return;
    }

    this.currentPatientId = patientId;
    App.switchView('view-medical');

    const select = document.getElementById('medical-patient-select');
    if (select) select.value = patientId;

    await this.loadDossier(patientId);
  },

  async handlePatientSelectChange(patientId) {
    if (!patientId) {
      document.getElementById('medical-record-form-container').style.display = 'none';
      return;
    }
    this.currentPatientId = parseInt(patientId, 10);
    await this.loadDossier(this.currentPatientId);
  },

  async loadDossier(patientId) {
    const container = document.getElementById('medical-record-form-container');
    const patientInfoBanner = document.getElementById('medical-patient-info-banner');

    try {
      // Charger les infos du patient
      const patient = PatientsModule.currentPatients.find(p => p.id === patientId);
      if (patient && patientInfoBanner) {
        patientInfoBanner.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
            <div>
              <h3 style="font-size:18px; color:var(--primary-dark); font-weight:800;">
                Patient : ${patient.nom.toUpperCase()} ${patient.prenom}
              </h3>
              <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">
                Code: <strong>${patient.code_patient}</strong> | Sexe: <strong>${patient.sexe === 'M' ? 'Homme' : 'Femme'}</strong> | Tél: <strong>${patient.telephone}</strong>
              </div>
            </div>
            <div style="display:flex; gap:8px;">
              <button class="btn btn-sm btn-primary" onclick="PrescriptionsModule.openAddModalForPatient(${patient.id})">
                💊 Nouvelle Ordonnance
              </button>
              <button class="btn btn-sm btn-secondary" onclick="InvoicesModule.openAddModalForPatient(${patient.id})">
                🧾 Émettre Facture
              </button>
            </div>
          </div>
        `;
      }

      const response = await fetch(`/api/medical/patient/${patientId}`, {
        headers: Auth.getAuthHeaders()
      });

      const res = await response.json();
      if (res.success && res.data) {
        const d = res.data;
        document.getElementById('med-diagnostic-principal').value = d.diagnostic_principal || '';
        document.getElementById('med-diagnostic-secondaire').value = d.diagnostic_secondaire || '';
        document.getElementById('med-code-cim-dsm').value = d.code_cim_dsm || '';
        document.getElementById('med-antecedents-personnels').value = d.antecedents_personnels || '';
        document.getElementById('med-antecedents-familiaux').value = d.antecedents_familiaux_psy || '';
        document.getElementById('med-histoire-maladie').value = d.histoire_maladie || '';
        document.getElementById('med-protocole-therapeutique').value = d.protocole_therapeutique || '';
        document.getElementById('med-medicaments-actuels').value = d.medicaments_actuels || '';
        document.getElementById('med-observations-confidentielles').value = d.observations_confidentielles || '';
        document.getElementById('med-derniere-evaluation').value = d.derniere_evaluation || new Date().toISOString().split('T')[0];

        container.style.display = 'block';
      }
    } catch (e) {
      console.error('Erreur chargement dossier psychiatrique:', e);
      App.showToast('Erreur lors du chargement du dossier médical.', 'error');
    }
  },

  async handleSaveDossier(e) {
    e.preventDefault();
    if (!this.currentPatientId) {
      App.showToast('Veuillez sélectionner un patient.', 'warning');
      return;
    }

    const payload = {
      diagnostic_principal: document.getElementById('med-diagnostic-principal').value,
      diagnostic_secondaire: document.getElementById('med-diagnostic-secondaire').value,
      code_cim_dsm: document.getElementById('med-code-cim-dsm').value,
      antecedents_personnels: document.getElementById('med-antecedents-personnels').value,
      antecedents_familiaux_psy: document.getElementById('med-antecedents-familiaux').value,
      histoire_maladie: document.getElementById('med-histoire-maladie').value,
      protocole_therapeutique: document.getElementById('med-protocole-therapeutique').value,
      medicaments_actuels: document.getElementById('med-medicaments-actuels').value,
      observations_confidentielles: document.getElementById('med-observations-confidentielles').value,
      derniere_evaluation: document.getElementById('med-derniere-evaluation').value
    };

    try {
      const response = await fetch(`/api/medical/patient/${this.currentPatientId}`, {
        method: 'POST',
        headers: Auth.getAuthHeaders(),
        body: JSON.stringify(payload)
      });

      const res = await response.json();
      if (res.success) {
        App.showToast(res.message, 'success');
      } else {
        App.showToast(res.message, 'error');
      }
    } catch (err) {
      App.showToast('Erreur enregistrement protocole psychiatrique.', 'error');
    }
  }
};
