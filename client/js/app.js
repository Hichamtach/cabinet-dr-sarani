/**
 * Application Principale - SPA Controller
 * Cabinet Psychiatrique Dr. Saghrani Afaf (Dr. FF Sarani)
 */

const App = {
  currentView: 'view-dashboard',

  async init() {
    this.bindEvents();
    this.checkStatus();

    if (Auth.isAuthenticated()) {
      this.showAppLayout();
      await this.loadInitialData();
    } else {
      this.showAuthLayout();
    }
  },

  bindEvents() {
    // Connexion
    const loginForm = document.getElementById('form-login');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const userField = document.getElementById('login-username').value;
        const passField = document.getElementById('login-password').value;
        const submitBtn = document.getElementById('btn-login-submit');

        try {
          submitBtn.disabled = true;
          submitBtn.innerHTML = '⌛ Connexion sécurisée (SHA-256)...';

          const user = await Auth.login(userField, passField);
          this.showToast(`Bienvenue, ${user.full_name}`, 'success');
          this.showAppLayout();
          await this.loadInitialData();
        } catch (err) {
          this.showToast(err.message, 'error');
        } finally {
          submitBtn.disabled = false;
          submitBtn.innerHTML = '🔒 Se Connecter';
        }
      });
    }

    // Déconnexion
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => Auth.logout());
    }

    // Navigation SPA
    document.querySelectorAll('.nav-link').forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetView = link.getAttribute('data-view');
        if (targetView) {
          this.switchView(targetView);
        }
      });
    });

    // Formulaires de soumission
    const formAddPatient = document.getElementById('form-add-patient');
    if (formAddPatient) {
      formAddPatient.addEventListener('submit', (e) => PatientsModule.handleAddSubmit(e));
    }

    const formAddVisit = document.getElementById('form-add-visit');
    if (formAddVisit) {
      formAddVisit.addEventListener('submit', (e) => VisitsModule.handleAddSubmit(e));
    }

    const formMedical = document.getElementById('form-medical-record');
    if (formMedical) {
      formMedical.addEventListener('submit', (e) => MedicalModule.handleSaveDossier(e));
    }

    const formAddPrescription = document.getElementById('form-add-prescription');
    if (formAddPrescription) {
      formAddPrescription.addEventListener('submit', (e) => PrescriptionsModule.handleAddSubmit(e));
    }

    const formAddInvoice = document.getElementById('form-add-invoice');
    if (formAddInvoice) {
      formAddInvoice.addEventListener('submit', (e) => InvoicesModule.handleAddSubmit(e));
    }

    const formAddUser = document.getElementById('form-add-user');
    if (formAddUser) {
      formAddUser.addEventListener('submit', (e) => UsersModule.handleAddSubmit(e));
    }

    // Recherche de patients
    const patientSearch = document.getElementById('patient-search-input');
    if (patientSearch) {
      let timeout = null;
      patientSearch.addEventListener('input', (e) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => {
          PatientsModule.loadPatients(e.target.value);
        }, 300);
      });
    }

    // Filtre des rendez-vous par date
    const visitDateFilter = document.getElementById('visit-date-filter');
    if (visitDateFilter) {
      visitDateFilter.addEventListener('change', (e) => {
        VisitsModule.loadVisits(e.target.value);
      });
    }
  },

  async checkStatus() {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();
      const statusEl = document.getElementById('topbar-db-status');
      if (statusEl) {
        statusEl.textContent = data.db_status.includes('MySQL') ? 'MySQL Connecté (SHA-256 Actif)' : 'Moteur Sécurisé Actif (SHA-256)';
      }
    } catch (e) {
      console.warn('Statut serveur non disponible');
    }
  },

  showAuthLayout() {
    document.getElementById('auth-section').style.display = 'flex';
    document.getElementById('app-section').style.display = 'none';
  },

  showAppLayout() {
    document.getElementById('auth-section').style.display = 'none';
    document.getElementById('app-section').style.display = 'flex';

    const user = Auth.getUser();
    if (user) {
      document.getElementById('user-display-name').textContent = user.full_name;
      document.getElementById('user-display-role').textContent = user.role === 'admin' ? 'Dr. Saghrani Afaf (Admin)' : 'Secrétariat Médical';
      
      const badgeRole = document.getElementById('user-sidebar-role-badge');
      if (badgeRole) {
        badgeRole.textContent = user.role === 'admin' ? '⭐ Administrateur' : '👤 Secrétaire';
        badgeRole.className = `user-badge-role ${user.role === 'admin' ? 'role-admin' : 'role-assistant'}`;
      }

      // Adapter les menus selon le rôle
      const adminOnlyNavs = document.querySelectorAll('.admin-only');
      adminOnlyNavs.forEach(el => {
        el.style.display = user.role === 'admin' ? 'flex' : 'none';
      });
    }
  },

  async loadInitialData() {
    await PatientsModule.loadPatients();
    await VisitsModule.loadVisits();
    await this.loadDashboardStats();

    if (Auth.isAdmin()) {
      await InvoicesModule.loadInvoices();
      await UsersModule.loadUsers();
    }
  },

  async loadDashboardStats() {
    try {
      const today = new Date().toISOString().split('T')[0];

      // Patients count
      const totalPatients = PatientsModule.currentPatients.length;
      document.getElementById('stat-total-patients').textContent = totalPatients;

      // Visits today
      const visitsResponse = await fetch(`/api/visits?date=${today}`, { headers: Auth.getAuthHeaders() });
      const visitsData = await visitsResponse.json();
      const todayVisits = visitsData.data || [];
      document.getElementById('stat-today-visits').textContent = todayVisits.length;

      // In waiting room
      const waitingCount = todayVisits.filter(v => v.statut === 'en_attente').length;
      document.getElementById('stat-waiting-room').textContent = waitingCount;

      // Render today's schedule table on dashboard
      const dashTbody = document.getElementById('dashboard-today-visits-body');
      if (dashTbody) {
        if (todayVisits.length === 0) {
          dashTbody.innerHTML = `
            <tr>
              <td colspan="5" style="text-align:center; padding: 24px; color: var(--text-muted);">
                Aucune consultation prévue pour aujourd'hui (${new Date().toLocaleDateString('fr-FR')}).
              </td>
            </tr>
          `;
        } else {
          dashTbody.innerHTML = todayVisits.map(v => `
            <tr>
              <td><strong>⏰ ${v.heure_visite ? v.heure_visite.substring(0, 5) : '-'}</strong></td>
              <td><strong>${v.patient_nom ? v.patient_nom.toUpperCase() : ''} ${v.patient_prenom || ''}</strong></td>
              <td>${v.motif}</td>
              <td><span class="badge badge-info">${v.statut}</span></td>
              <td style="text-align:right;">
                ${Auth.isAdmin() ? `
                  <button class="btn btn-sm btn-primary" onclick="MedicalModule.openDossier(${v.patient_id})">Consulter</button>
                ` : `
                  <span style="font-size:12px; color:var(--text-muted);">Rendez-vous</span>
                `}
              </td>
            </tr>
          `).join('');
        }
      }
    } catch (e) {
      console.error('Erreur chargement stats:', e);
    }
  },

  switchView(viewId) {
    const user = Auth.getUser();

    // Protection des vues Dr. Saghrani Afaf uniquement
    if ((viewId === 'view-medical' || viewId === 'view-invoices' || viewId === 'view-users') && !Auth.isAdmin()) {
      this.showToast('Accès restreint au Dr. Saghrani Afaf.', 'warning');
      return;
    }

    document.querySelectorAll('.view-section').forEach(view => {
      view.style.display = 'none';
    });

    const target = document.getElementById(viewId);
    if (target) {
      target.style.display = 'block';
      this.currentView = viewId;
    }

    // Mettre à jour l'état actif dans la barre latérale
    document.querySelectorAll('.nav-link').forEach(link => {
      if (link.getAttribute('data-view') === viewId) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });

    // Mettre à jour le titre du topbar
    const titles = {
      'view-dashboard': { title: 'Tableau de Bord Médical', sub: 'Aperçu des consultations et activités du cabinet' },
      'view-patients': { title: 'Dossiers & Fiches Patients', sub: 'Gestion complète des dossiers administratifs et cliniques' },
      'view-visits': { title: 'Agenda des Visites & Rendez-vous', sub: 'Planification précise par date et heure de consultation' },
      'view-medical': { title: 'Espace Psychiatrique & Protocoles', sub: 'Diagnostics, antécédents et stratégies thérapeutiques' },
      'view-invoices': { title: 'Facturation & Notes d\'Honoraires', sub: 'Édition, gestion et impression des reçus et factures' },
      'view-users': { title: 'Gestion des Utilisateurs', sub: 'Comptes d\'accès au cabinet sécurisés par SHA-256' }
    };

    const info = titles[viewId] || { title: 'Cabinet Dr. Saghrani Afaf', sub: '' };
    document.getElementById('topbar-page-title').textContent = info.title;
    document.getElementById('topbar-page-subtitle').textContent = info.sub;
  },

  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('active');
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('active');
  },

  showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const icons = {
      success: '✅',
      error: '❌',
      warning: '⚠️',
      info: 'ℹ️'
    };

    toast.innerHTML = `
      <span style="font-size:18px;">${icons[type] || 'ℹ️'}</span>
      <div style="font-size:13.5px; font-weight:600; color:var(--text-main);">${message}</div>
    `;

    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100%)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, 4000);
  }
};

// Initialisation au chargement du DOM
document.addEventListener('DOMContentLoaded', () => {
  App.init();
});
