/**
 * Module Gestion des Patients
 * Cabinet Psychiatrique Dr. Saghrani Afaf (Dr. FF Sarani)
 */

const PatientsModule = {
  currentPatients: [],

  async loadPatients(searchQuery = '') {
    try {
      let url = '/api/patients';
      if (searchQuery) {
        url += `?search=${encodeURIComponent(searchQuery)}`;
      }

      const response = await fetch(url, {
        headers: Auth.getAuthHeaders()
      });

      if (response.status === 401 || response.status === 403) {
        Auth.logout();
        return;
      }

      const res = await response.json();
      if (res.success) {
        this.currentPatients = res.data;
        this.renderTable(res.data);
        this.updatePatientSelects(res.data);
      }
    } catch (e) {
      console.error('Erreur chargement patients:', e);
      App.showToast('Erreur de chargement des patients', 'error');
    }
  },

  renderTable(patients) {
    const tbody = document.getElementById('patients-table-body');
    const countBadge = document.getElementById('patients-count-badge');
    if (!tbody) return;

    if (countBadge) countBadge.textContent = `${patients.length} patient(s)`;

    if (patients.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center; padding: 40px; color: var(--text-muted);">
            <div style="font-size: 32px; margin-bottom: 8px;">📂</div>
            <strong>Aucun patient trouvé</strong>
            <p style="font-size: 12px; margin-top: 4px;">Utilisez le bouton "Nouveau Patient" pour enregistrer un dossier.</p>
          </td>
        </tr>
      `;
      return;
    }

    const isAdmin = Auth.isAdmin();

    tbody.innerHTML = patients.map(p => {
      const birthYear = p.date_naissance ? new Date(p.date_naissance).getFullYear() : null;
      const age = birthYear ? (new Date().getFullYear() - birthYear) + ' ans' : '-';
      const formattedBirth = p.date_naissance ? new Date(p.date_naissance).toLocaleDateString('fr-FR') : '-';

      return `
        <tr>
          <td><span class="badge badge-info font-mono">${p.code_patient}</span></td>
          <td><strong>${p.nom.toUpperCase()}</strong> ${p.prenom}</td>
          <td><span class="badge ${p.sexe === 'M' ? 'badge-secondary' : 'badge-warning'}">${p.sexe === 'M' ? 'Homme' : 'Femme'}</span></td>
          <td>${formattedBirth} <span style="color:var(--text-muted); font-size:11px;">(${age})</span></td>
          <td>📞 ${p.telephone}</td>
          <td><span style="font-size:12px; color:var(--text-muted);">${p.profession || 'Non renseignée'}</span></td>
          <td style="text-align: right; white-space: nowrap;">
            <button class="btn btn-sm btn-outline" onclick="PatientsModule.openViewModal(${p.id})" title="Consulter la fiche">
              👁️ Fiche
            </button>
            <button class="btn btn-sm btn-primary" onclick="VisitsModule.openAddModalForPatient(${p.id}, '${p.nom} ${p.prenom}')" title="Planifier une visite">
              📅 Visite
            </button>
            ${isAdmin ? `
              <button class="btn btn-sm btn-secondary" onclick="MedicalModule.openDossier(${p.id})" title="Protocole Psychiatrique & Soins">
                🧠 Protocole
              </button>
              <button class="btn btn-sm btn-danger" onclick="PatientsModule.confirmDelete(${p.id}, '${p.nom} ${p.prenom}')" title="Supprimer le patient">
                🗑️
              </button>
            ` : ''}
          </td>
        </tr>
      `;
    }).join('');
  },

  updatePatientSelects(patients) {
    const selects = ['visit-patient-select', 'prescription-patient-select', 'invoice-patient-select', 'medical-patient-select'];
    selects.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        const currentVal = el.value;
        el.innerHTML = '<option value="">-- Sélectionner un patient --</option>' +
          patients.map(p => `<option value="${p.id}">${p.code_patient} - ${p.nom.toUpperCase()} ${p.prenom} (${p.telephone})</option>`).join('');
        if (currentVal) el.value = currentVal;
      }
    });
  },

  openAddModal() {
    document.getElementById('form-add-patient').reset();
    App.openModal('modal-add-patient');
  },

  async handleAddSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    try {
      const response = await fetch('/api/patients', {
        method: 'POST',
        headers: Auth.getAuthHeaders(),
        body: JSON.stringify(data)
      });

      const res = await response.json();
      if (res.success) {
        App.showToast(res.message, 'success');
        App.closeModal('modal-add-patient');
        form.reset();
        await this.loadPatients();
        App.loadDashboardStats();
      } else {
        App.showToast(res.message, 'error');
      }
    } catch (err) {
      App.showToast('Erreur lors de la création du patient', 'error');
    }
  },

  openViewModal(patientId) {
    const patient = this.currentPatients.find(p => p.id === patientId);
    if (!patient) return;

    const modalBody = document.getElementById('view-patient-content');
    if (!modalBody) return;

    const formattedBirth = patient.date_naissance ? new Date(patient.date_naissance).toLocaleDateString('fr-FR') : '-';

    modalBody.innerHTML = `
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom: 20px; padding-bottom:12px; border-bottom: 1px solid var(--border-color);">
        <div>
          <h2 style="font-size: 20px; color: var(--primary-dark); font-weight: 800;">${patient.nom.toUpperCase()} ${patient.prenom}</h2>
          <span class="badge badge-info" style="margin-top:4px;">Code Dossier: ${patient.code_patient}</span>
        </div>
        <span class="badge ${patient.sexe === 'M' ? 'badge-secondary' : 'badge-warning'}" style="font-size: 13px; padding: 6px 14px;">
          ${patient.sexe === 'M' ? 'Homme' : 'Femme'}
        </span>
      </div>

      <div class="form-grid-2" style="margin-bottom: 16px;">
        <div style="background:#f8fafc; padding:12px 16px; border-radius:8px;">
          <small style="color:var(--text-muted); font-weight:700; text-transform:uppercase;">Date de Naissance</small>
          <div style="font-size:15px; font-weight:600; margin-top:2px;">${formattedBirth}</div>
        </div>
        <div style="background:#f8fafc; padding:12px 16px; border-radius:8px;">
          <small style="color:var(--text-muted); font-weight:700; text-transform:uppercase;">Téléphone</small>
          <div style="font-size:15px; font-weight:600; margin-top:2px;">📞 ${patient.telephone}</div>
        </div>
      </div>

      <div class="form-grid-2" style="margin-bottom: 16px;">
        <div style="background:#f8fafc; padding:12px 16px; border-radius:8px;">
          <small style="color:var(--text-muted); font-weight:700; text-transform:uppercase;">Profession</small>
          <div style="font-size:14px; font-weight:500; margin-top:2px;">${patient.profession || 'Non renseignée'}</div>
        </div>
        <div style="background:#f8fafc; padding:12px 16px; border-radius:8px;">
          <small style="color:var(--text-muted); font-weight:700; text-transform:uppercase;">Situation Familiale</small>
          <div style="font-size:14px; font-weight:500; margin-top:2px;">${patient.situation_familiale || 'Non renseignée'}</div>
        </div>
      </div>

      <div style="background:#f8fafc; padding:12px 16px; border-radius:8px; margin-bottom: 16px;">
        <small style="color:var(--text-muted); font-weight:700; text-transform:uppercase;">Adresse de résidence</small>
        <div style="font-size:14px; font-weight:500; margin-top:2px;">📍 ${patient.adresse || 'Non renseignée'}</div>
      </div>

      <div style="background:#fef2f2; border-left:4px solid var(--danger); padding:12px 16px; border-radius:8px; margin-bottom: 16px;">
        <small style="color:var(--danger); font-weight:700; text-transform:uppercase;">Contact en cas d'urgence</small>
        <div style="font-size:14px; font-weight:600; color:var(--text-main); margin-top:2px;">🚨 ${patient.contact_urgence || 'Non renseigné'}</div>
      </div>

      <div style="background:#f8fafc; padding:12px 16px; border-radius:8px;">
        <small style="color:var(--text-muted); font-weight:700; text-transform:uppercase;">Remarques Générales / Orientations</small>
        <div style="font-size:13px; color:var(--text-main); margin-top:4px;">${patient.remarques_generales || 'Aucune remarque générale enregistrée.'}</div>
      </div>
    `;

    App.openModal('modal-view-patient');
  },

  async confirmDelete(patientId, patientName) {
    if (!Auth.isAdmin()) {
      App.showToast('Privilèges Administrateur (Dr. Saghrani Afaf) requis pour supprimer un patient.', 'warning');
      return;
    }

    if (!confirm(`⚠️ Êtes-vous sûr de vouloir supprimer définitivement le dossier du patient ${patientName} ?\nCette action supprimera également l'ensemble de ses visites, protocoles, ordonnances et factures.`)) {
      return;
    }

    try {
      const response = await fetch(`/api/patients/${patientId}`, {
        method: 'DELETE',
        headers: Auth.getAuthHeaders()
      });

      const res = await response.json();
      if (res.success) {
        App.showToast(res.message, 'success');
        await this.loadPatients();
        App.loadDashboardStats();
      } else {
        App.showToast(res.message, 'error');
      }
    } catch (e) {
      App.showToast('Erreur lors de la suppression', 'error');
    }
  }
};
