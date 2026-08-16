/**
 * Module Gestion des Utilisateurs & Comptes d'Accès
 * Réservé exclusivement à l'Administrateur (Dr. Saghrani Afaf)
 * Sécurisation des mots de passe par SHA-256
 */

const UsersModule = {
  currentUsers: [],

  async loadUsers() {
    if (!Auth.isAdmin()) return;

    try {
      const response = await fetch('/api/users', {
        headers: Auth.getAuthHeaders()
      });

      const res = await response.json();
      if (res.success) {
        this.currentUsers = res.data;
        this.renderTable(res.data);
      }
    } catch (e) {
      console.error('Erreur chargement utilisateurs:', e);
      App.showToast('Erreur de chargement des utilisateurs', 'error');
    }
  },

  renderTable(users) {
    const tbody = document.getElementById('users-table-body');
    const countBadge = document.getElementById('users-count-badge');
    if (!tbody) return;

    if (countBadge) countBadge.textContent = `${users.length} utilisateur(s)`;

    const currentUser = Auth.getUser();

    tbody.innerHTML = users.map(u => {
      const isSelf = currentUser && currentUser.id === u.id;
      const roleBadge = u.role === 'admin' 
        ? '<span class="badge badge-warning">⭐ Administrateur (Dr. Sarani)</span>' 
        : '<span class="badge badge-info">👤 Utilisateur Simple (Secrétaire)</span>';

      const formattedDate = u.created_at ? new Date(u.created_at).toLocaleDateString('fr-FR') : '-';

      return `
        <tr>
          <td><strong class="font-mono">${u.username}</strong></td>
          <td><strong>${u.full_name}</strong> ${isSelf ? '<small style="color:var(--primary); font-weight:700;">(Vous)</small>' : ''}</td>
          <td>${roleBadge}</td>
          <td>${u.phone || 'Non renseigné'}</td>
          <td><span class="security-badge" style="margin-top:0;">🔒 SHA-256 Protégé</span></td>
          <td>📅 ${formattedDate}</td>
          <td style="text-align: right;">
            ${isSelf ? `
              <span style="font-size:12px; color:var(--text-muted); font-style:italic;">Compte Actif</span>
            ` : `
              <button class="btn btn-sm btn-danger" onclick="UsersModule.deleteUser(${u.id}, '${u.username}')" title="Supprimer le compte">
                🗑️ Supprimer
              </button>
            `}
          </td>
        </tr>
      `;
    }).join('');
  },

  openAddModal() {
    document.getElementById('form-add-user').reset();
    App.openModal('modal-add-user');
  },

  async handleAddSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    if (!data.username || !data.password || !data.full_name) {
      App.showToast('Veuillez remplir tous les champs obligatoires.', 'warning');
      return;
    }

    try {
      // Hachage SHA-256 du mot de passe
      const hashedPassword = await Auth.hashSHA256(data.password);

      const response = await fetch('/api/users', {
        method: 'POST',
        headers: Auth.getAuthHeaders(),
        body: JSON.stringify({
          ...data,
          password: hashedPassword
        })
      });

      const res = await response.json();
      if (res.success) {
        App.showToast(res.message, 'success');
        App.closeModal('modal-add-user');
        form.reset();
        await this.loadUsers();
      } else {
        App.showToast(res.message, 'error');
      }
    } catch (err) {
      App.showToast('Erreur création utilisateur', 'error');
    }
  },

  async deleteUser(userId, username) {
    if (!confirm(`⚠️ Voulez-vous vraiment supprimer le compte utilisateur '${username}' ?`)) return;

    try {
      const response = await fetch(`/api/users/${userId}`, {
        method: 'DELETE',
        headers: Auth.getAuthHeaders()
      });

      const res = await response.json();
      if (res.success) {
        App.showToast(res.message, 'success');
        await this.loadUsers();
      } else {
        App.showToast(res.message, 'error');
      }
    } catch (e) {
      App.showToast('Erreur suppression utilisateur', 'error');
    }
  }
};
