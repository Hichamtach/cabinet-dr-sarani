/**
 * Module Gestion des Visites et Rendez-vous
 * Cabinet Psychiatrique Dr. Saghrani Afaf (Dr. FF Sarani)
 */

const VisitsModule = {
  currentVisits: [],

  async loadVisits(filterDate = '', filterStatut = '') {
    try {
      let url = '/api/visits';
      const params = [];
      if (filterDate) params.push(`date=${encodeURIComponent(filterDate)}`);
      if (filterStatut) params.push(`statut=${encodeURIComponent(filterStatut)}`);
      if (params.length > 0) url += `?${params.join('&')}`;

      const response = await fetch(url, {
        headers: Auth.getAuthHeaders()
      });

      const res = await response.json();
      if (res.success) {
        this.currentVisits = res.data;
        this.renderTable(res.data);
      }
    } catch (e) {
      console.error('Erreur chargement visites:', e);
      App.showToast('Erreur de chargement des rendez-vous', 'error');
    }
  },

  renderTable(visits) {
    const tbody = document.getElementById('visits-table-body');
    const countBadge = document.getElementById('visits-count-badge');
    if (!tbody) return;

    if (countBadge) countBadge.textContent = `${visits.length} rendez-vous`;

    if (visits.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center; padding: 40px; color: var(--text-muted);">
            <div style="font-size: 32px; margin-bottom: 8px;">📅</div>
            <strong>Aucune visite planifiée</strong>
            <p style="font-size: 12px; margin-top: 4px;">Cliquez sur "Nouveau Rendez-vous" pour fixer une date et une heure.</p>
          </td>
        </tr>
      `;
      return;
    }

    const isAdmin = Auth.isAdmin();

    const statusMap = {
      'programme': { label: 'Programmé', class: 'badge-info' },
      'en_attente': { label: 'En salle d attente', class: 'badge-warning' },
      'en_consultation': { label: 'En consultation', class: 'badge-success' },
      'termine': { label: 'Terminé', class: 'badge-secondary' },
      'annule': { label: 'Annulé', class: 'badge-danger' }
    };

    tbody.innerHTML = visits.map(v => {
      const st = statusMap[v.statut] || { label: v.statut, class: 'badge-secondary' };
      const formattedDate = v.date_visite ? new Date(v.date_visite).toLocaleDateString('fr-FR') : '-';
      const formattedTime = v.heure_visite ? v.heure_visite.substring(0, 5) : '-';

      return `
        <tr>
          <td>
            <strong>📅 ${formattedDate}</strong>
            <div style="font-size: 13px; font-weight: 700; color: var(--primary); margin-top: 2px;">⏰ ${formattedTime}</div>
          </td>
          <td>
            <strong>${v.patient_nom ? v.patient_nom.toUpperCase() : ''} ${v.patient_prenom || ''}</strong>
            <div style="font-size: 11px; color: var(--text-muted);">Code: ${v.code_patient || '-'} | 📞 ${v.patient_tel || '-'}</div>
          </td>
          <td>
            <div style="font-weight: 600;">${v.motif}</div>
            ${v.notes_secretaire ? `<small style="color:var(--text-muted); display:block; margin-top:2px;">💬 Note: ${v.notes_secretaire}</small>` : ''}
          </td>
          <td>
            <span class="badge ${st.class}">${st.label}</span>
          </td>
          <td>
            <select class="form-control form-control-sm" style="padding: 4px 8px; font-size: 12px; height: auto;" onchange="VisitsModule.updateStatus(${v.id}, this.value)">
              <option value="programme" ${v.statut === 'programme' ? 'selected' : ''}>Programmé</option>
              <option value="en_attente" ${v.statut === 'en_attente' ? 'selected' : ''}>En attente</option>
              <option value="en_consultation" ${v.statut === 'en_consultation' ? 'selected' : ''}>En consultation</option>
              <option value="termine" ${v.statut === 'termine' ? 'selected' : ''}>Terminé</option>
              <option value="annule" ${v.statut === 'annule' ? 'selected' : ''}>Annulé</option>
            </select>
          </td>
          <td style="text-align: right; white-space: nowrap;">
            ${isAdmin ? `
              <button class="btn btn-sm btn-secondary" onclick="MedicalModule.openDossier(${v.patient_id})" title="Ouvrir le Protocole Médical">
                🧠 Consultation
              </button>
              <button class="btn btn-sm btn-outline" onclick="PrescriptionsModule.openAddModalForVisit(${v.patient_id}, ${v.id})" title="Rédiger une ordonnance">
                💊 Ordonnance
              </button>
              <button class="btn btn-sm btn-danger" onclick="VisitsModule.deleteVisit(${v.id})" title="Supprimer le rendez-vous">
                🗑️
              </button>
            ` : `
              <span style="font-size: 12px; color: var(--text-muted);">Enregistré par: ${v.created_by_name || 'Secrétariat'}</span>
            `}
          </td>
        </tr>
      `;
    }).join('');
  },

  openAddModal() {
    document.getElementById('form-add-visit').reset();
    // Définir la date du jour par défaut
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('visit-date-input').value = today;
    document.getElementById('visit-time-input').value = '10:00';
    App.openModal('modal-add-visit');
  },

  openAddModalForPatient(patientId, patientName) {
    this.openAddModal();
    const select = document.getElementById('visit-patient-select');
    if (select) select.value = patientId;
  },

  async handleAddSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    try {
      const response = await fetch('/api/visits', {
        method: 'POST',
        headers: Auth.getAuthHeaders(),
        body: JSON.stringify(data)
      });

      const res = await response.json();
      if (res.success) {
        App.showToast(res.message, 'success');
        App.closeModal('modal-add-visit');
        form.reset();
        await this.loadVisits();
        App.loadDashboardStats();
      } else {
        App.showToast(res.message, 'error');
      }
    } catch (err) {
      App.showToast('Erreur lors de la création du rendez-vous', 'error');
    }
  },

  async updateStatus(visitId, newStatus) {
    try {
      const response = await fetch(`/api/visits/${visitId}/status`, {
        method: 'PUT',
        headers: Auth.getAuthHeaders(),
        body: JSON.stringify({ statut: newStatus })
      });

      const res = await response.json();
      if (res.success) {
        App.showToast(res.message, 'success');
        App.loadDashboardStats();
      } else {
        App.showToast(res.message, 'error');
      }
    } catch (e) {
      App.showToast('Erreur de mise à jour du statut', 'error');
    }
  },

  async deleteVisit(visitId) {
    if (!Auth.isAdmin()) return;
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce rendez-vous ?')) return;

    try {
      const response = await fetch(`/api/visits/${visitId}`, {
        method: 'DELETE',
        headers: Auth.getAuthHeaders()
      });

      const res = await response.json();
      if (res.success) {
        App.showToast(res.message, 'success');
        await this.loadVisits();
        App.loadDashboardStats();
      } else {
        App.showToast(res.message, 'error');
      }
    } catch (e) {
      App.showToast('Erreur suppression visite', 'error');
    }
  }
};
