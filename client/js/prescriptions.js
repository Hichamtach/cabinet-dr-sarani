/**
 * Module Prescriptions & Ordonnances Médicales
 * Réservé au Dr. Saghrani Afaf (Admin)
 */

const PrescriptionsModule = {
  currentPrescriptions: [],

  async loadPrescriptions() {
    try {
      const response = await fetch('/api/patients', { headers: Auth.getAuthHeaders() });
      const res = await response.json();
      if (res.success) {
        this.renderPrescriptionList(res.data);
      }
    } catch (e) {
      console.error(e);
    }
  },

  renderPrescriptionList(patients) {
    const tbody = document.getElementById('prescriptions-table-body');
    if (!tbody) return;
    // Rendu dynamique selon sélection
  },

  openAddModal() {
    if (!Auth.isAdmin()) {
      App.showToast('Seul le Dr. Saghrani Afaf peut rédiger des ordonnances.', 'warning');
      return;
    }
    document.getElementById('form-add-prescription').reset();
    document.getElementById('prescription-date-input').value = new Date().toISOString().split('T')[0];
    
    // Réinitialiser les lignes de médicaments à 1 seule
    const container = document.getElementById('medications-dynamic-container');
    container.innerHTML = '';
    this.addMedicationRow();

    App.openModal('modal-add-prescription');
  },

  openAddModalForPatient(patientId) {
    this.openAddModal();
    const select = document.getElementById('prescription-patient-select');
    if (select) select.value = patientId;
  },

  openAddModalForVisit(patientId, visitId) {
    this.openAddModalForPatient(patientId);
    document.getElementById('prescription-visit-id').value = visitId;
  },

  addMedicationRow(nom = '', posologie = '', duree = '') {
    const container = document.getElementById('medications-dynamic-container');
    const rowId = Date.now() + Math.random().toString(36).substring(2, 6);

    const div = document.createElement('div');
    div.className = 'medication-row';
    div.id = `med-row-${rowId}`;
    div.style.cssText = 'background: #f8fafc; border: 1px solid var(--border-color); border-radius: 8px; padding: 12px; margin-bottom: 10px; position: relative;';

    div.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 8px;">
        <span style="font-size:12px; font-weight:700; color:var(--primary);">💊 Médicament / Psychotrope</span>
        <button type="button" class="btn btn-sm btn-outline" style="color:var(--danger); border-color:var(--danger); padding:2px 8px; font-size:11px;" onclick="PrescriptionsModule.removeMedicationRow('${rowId}')">
          ✖ Supprimer
        </button>
      </div>
      <div class="form-grid-3">
        <div>
          <label style="font-size:12px; font-weight:600;">Nom & Dosage *</label>
          <input type="text" class="form-control no-icon med-input-nom" placeholder="Ex: SEROPLEX 10 mg" value="${nom}" required>
        </div>
        <div>
          <label style="font-size:12px; font-weight:600;">Posologie quotidienne *</label>
          <input type="text" class="form-control no-icon med-input-posologie" placeholder="Ex: 1 cp le matin après repas" value="${posologie}" required>
        </div>
        <div>
          <label style="font-size:12px; font-weight:600;">Durée *</label>
          <input type="text" class="form-control no-icon med-input-duree" placeholder="Ex: 1 Mois (ou 30 jours)" value="${duree}" required>
        </div>
      </div>
    `;

    container.appendChild(div);
  },

  removeMedicationRow(rowId) {
    const el = document.getElementById(`med-row-${rowId}`);
    if (el) {
      const container = document.getElementById('medications-dynamic-container');
      if (container.children.length > 1) {
        el.remove();
      } else {
        App.showToast('L ordonnance doit contenir au moins 1 médicament.', 'warning');
      }
    }
  },

  async handleAddSubmit(e) {
    e.preventDefault();

    const patientId = document.getElementById('prescription-patient-select').value;
    const visitId = document.getElementById('prescription-visit-id').value;
    const datePresc = document.getElementById('prescription-date-input').value;
    const instructions = document.getElementById('prescription-instructions').value;
    const dureeGlobale = document.getElementById('prescription-duree-globale').value;

    if (!patientId) {
      App.showToast('Veuillez sélectionner un patient.', 'warning');
      return;
    }

    // Récupérer tous les médicaments
    const rows = document.querySelectorAll('.medication-row');
    const medicaments = [];

    rows.forEach(row => {
      const nom = row.querySelector('.med-input-nom').value.trim();
      const posologie = row.querySelector('.med-input-posologie').value.trim();
      const duree = row.querySelector('.med-input-duree').value.trim();
      if (nom && posologie) {
        medicaments.push({ nom, posologie, duree });
      }
    });

    if (medicaments.length === 0) {
      App.showToast('Veuillez renseigner au moins un médicament avec sa posologie.', 'warning');
      return;
    }

    try {
      const response = await fetch('/api/prescriptions', {
        method: 'POST',
        headers: Auth.getAuthHeaders(),
        body: JSON.stringify({
          patient_id: parseInt(patientId, 10),
          visit_id: visitId ? parseInt(visitId, 10) : null,
          date_prescription: datePresc,
          medicaments,
          instructions,
          duree_traitement_globale: dureeGlobale
        })
      });

      const res = await response.json();
      if (res.success) {
        App.showToast(res.message, 'success');
        App.closeModal('modal-add-prescription');
        
        // Proposer l'impression immédiate
        if (res.data && res.data.id) {
          this.printPrescription(res.data.id);
        }
      } else {
        App.showToast(res.message, 'error');
      }
    } catch (err) {
      App.showToast('Erreur création ordonnance', 'error');
    }
  },

  async printPrescription(presId) {
    try {
      const response = await fetch(`/api/prescriptions/${presId}`, {
        headers: Auth.getAuthHeaders()
      });

      const res = await response.json();
      if (!res.success || !res.data) {
        App.showToast('Impossible de charger l ordonnance pour impression.', 'error');
        return;
      }

      const ord = res.data;
      const printContainer = document.getElementById('printable-document-area');
      const formattedDate = ord.date_prescription ? new Date(ord.date_prescription).toLocaleDateString('fr-FR') : '-';
      const birthYear = ord.date_naissance ? new Date(ord.date_naissance).getFullYear() : null;
      const age = birthYear ? (new Date().getFullYear() - birthYear) + ' ans' : '';

      printContainer.innerHTML = `
        <div class="prescription-paper">
          <div class="prescription-header">
            <div class="doctor-branding">
              <h2>Dr. Saghrani Afaf</h2>
              <h3>Médecin Psychiatre & Psychothérapeute</h3>
              <p>
                Ancien Médecin des Hôpitaux<br>
                Spécialiste des Troubles de l'Humeur, Anxiété et Addictologie<br>
                Cabinet Médical : Dr. FF Sarani
              </p>
            </div>
            <div class="cabinet-contact-info">
              <strong>CABINET DE PSYCHIATRIE</strong><br>
              Tél : +212 (0) 522 00 00 00<br>
              Urgences : +212 (0) 600 00 00 00<br>
              Email : dr.sarani@cabinet.com<br>
              N° d'Ordre : PSY-2026-AF
            </div>
          </div>

          <div class="prescription-patient-box">
            <div>
              <strong>Patient(e) :</strong> ${ord.patient_nom ? ord.patient_nom.toUpperCase() : ''} ${ord.patient_prenom || ''}
              <span style="margin-left: 14px; color: #64748b;">(${ord.sexe === 'M' ? 'Homme' : 'Femme'}${age ? ', ' + age : ''})</span>
            </div>
            <div>
              <strong>Date :</strong> Le ${formattedDate} | <strong>Réf :</strong> ${ord.numero_ordonnance}
            </div>
          </div>

          <div class="prescription-body">
            <span class="rx-symbol">℞</span>
            <ul class="prescription-medicaments-list">
              ${(ord.medicaments_json || []).map((m, idx) => `
                <li class="prescription-med-item">
                  <div class="med-name">${idx + 1}. ${m.nom}</div>
                  <div class="med-posology">➔ Posologie : ${m.posologie}</div>
                  ${m.duree ? `<div class="med-duration">⏳ Durée : ${m.duree}</div>` : ''}
                </li>
              `).join('')}
            </ul>

            ${ord.instructions ? `
              <div class="prescription-notes">
                <strong>Recommandations médicales :</strong><br>
                ${ord.instructions}
              </div>
            ` : ''}
          </div>

          <div class="prescription-footer">
            <div style="font-size: 11px; color: #64748b; max-width: 350px;">
              * Ne pas dépasser les doses prescrites.<br>
              * Durée globale du traitement : <strong>${ord.duree_traitement_globale || 'Selon protocole'}</strong>
            </div>
            <div class="signature-box">
              <div style="font-size: 13px; font-weight: 700; color: #0c4a6e;">Dr. Saghrani Afaf</div>
              <div style="font-size: 11px; color: #64748b;">Signature & Cachet du Médecin</div>
              <div class="signature-line"></div>
            </div>
          </div>
        </div>
      `;

      // Lancer la boîte de dialogue d'impression native du navigateur
      setTimeout(() => {
        window.print();
      }, 250);

    } catch (e) {
      console.error(e);
      App.showToast('Erreur lors de l impression de l ordonnance.', 'error');
    }
  }
};
