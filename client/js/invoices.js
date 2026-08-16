/**
 * Module Facturation & Notes d'Honoraires
 * Réservé au Dr. Saghrani Afaf (Admin)
 */

const InvoicesModule = {
  currentInvoices: [],

  async loadInvoices() {
    try {
      const response = await fetch('/api/invoices', {
        headers: Auth.getAuthHeaders()
      });

      const res = await response.json();
      if (res.success) {
        this.currentInvoices = res.data;
        this.renderTable(res.data);
      }
    } catch (e) {
      console.error('Erreur factures:', e);
      App.showToast('Erreur de chargement des factures', 'error');
    }
  },

  renderTable(invoices) {
    const tbody = document.getElementById('invoices-table-body');
    const countBadge = document.getElementById('invoices-count-badge');
    if (!tbody) return;

    if (countBadge) countBadge.textContent = `${invoices.length} facture(s)`;

    if (invoices.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align:center; padding: 40px; color: var(--text-muted);">
            <div style="font-size: 32px; margin-bottom: 8px;">🧾</div>
            <strong>Aucune facture émise</strong>
            <p style="font-size: 12px; margin-top: 4px;">Cliquez sur "Nouvelle Facture" pour émettre une note d'honoraires.</p>
          </td>
        </tr>
      `;
      return;
    }

    const payMethodMap = {
      'especes': 'Espèces 💵',
      'carte_bancaire': 'Carte Bancaire 💳',
      'cheque': 'Chèque 📝',
      'virement': 'Virement 🏦',
      'assurance': 'Assurance / Mutuelle 🛡️'
    };

    tbody.innerHTML = invoices.map(inv => {
      const formattedDate = inv.date_facture ? new Date(inv.date_facture).toLocaleDateString('fr-FR') : '-';
      const amount = parseFloat(inv.montant_total).toFixed(2);

      return `
        <tr>
          <td><strong class="font-mono" style="color:var(--primary);">${inv.numero_facture}</strong></td>
          <td>📅 ${formattedDate}</td>
          <td>
            <strong>${inv.patient_nom ? inv.patient_nom.toUpperCase() : ''} ${inv.patient_prenom || ''}</strong>
            <div style="font-size: 11px; color: var(--text-muted);">${inv.code_patient || ''}</div>
          </td>
          <td>${inv.description_acte}</td>
          <td><span class="badge badge-info">${payMethodMap[inv.mode_paiement] || inv.mode_paiement}</span></td>
          <td><strong style="font-size: 15px; color: var(--secondary);">${amount} DH</strong></td>
          <td style="text-align: right; white-space: nowrap;">
            <button class="btn btn-sm btn-secondary" onclick="InvoicesModule.printInvoice(${inv.id})" title="Imprimer la note d'honoraires">
              🖨️ Imprimer Facture
            </button>
            <button class="btn btn-sm btn-danger" onclick="InvoicesModule.deleteInvoice(${inv.id})" title="Supprimer la facture">
              🗑️
            </button>
          </td>
        </tr>
      `;
    }).join('');
  },

  openAddModal() {
    if (!Auth.isAdmin()) {
      App.showToast('Seul l administrateur peut émettre des factures.', 'warning');
      return;
    }
    document.getElementById('form-add-invoice').reset();
    document.getElementById('invoice-date-input').value = new Date().toISOString().split('T')[0];
    document.getElementById('invoice-amount-input').value = '450';
    App.openModal('modal-add-invoice');
  },

  openAddModalForPatient(patientId) {
    this.openAddModal();
    const select = document.getElementById('invoice-patient-select');
    if (select) select.value = patientId;
  },

  async handleAddSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    try {
      const response = await fetch('/api/invoices', {
        method: 'POST',
        headers: Auth.getAuthHeaders(),
        body: JSON.stringify(data)
      });

      const res = await response.json();
      if (res.success) {
        App.showToast(res.message, 'success');
        App.closeModal('modal-add-invoice');
        form.reset();
        await this.loadInvoices();
        App.loadDashboardStats();

        // Proposer l'impression immédiate
        if (res.data && res.data.id) {
          this.printInvoice(res.data.id);
        }
      } else {
        App.showToast(res.message, 'error');
      }
    } catch (err) {
      App.showToast('Erreur émission de facture', 'error');
    }
  },

  async printInvoice(invId) {
    try {
      const response = await fetch(`/api/invoices/${invId}`, {
        headers: Auth.getAuthHeaders()
      });

      const res = await response.json();
      if (!res.success || !res.data) {
        App.showToast('Impossible de charger la facture pour impression.', 'error');
        return;
      }

      const inv = res.data;
      const printContainer = document.getElementById('printable-document-area');
      const formattedDate = inv.date_facture ? new Date(inv.date_facture).toLocaleDateString('fr-FR') : '-';
      const amount = parseFloat(inv.montant_total).toFixed(2);

      const payMethodMap = {
        'especes': 'Espèces',
        'carte_bancaire': 'Carte Bancaire',
        'cheque': 'Chèque Bancaire',
        'virement': 'Virement Bancaire',
        'assurance': 'Prise en charge Assurance'
      };

      printContainer.innerHTML = `
        <div class="invoice-paper">
          <div class="invoice-header">
            <div class="doctor-branding">
              <h2>Dr. Saghrani Afaf</h2>
              <h3>Médecin Psychiatre & Psychothérapeute</h3>
              <p>Cabinet Psychiatrique Dr. FF Sarani</p>
              <p style="font-size: 11px; color: #64748b;">IF : 40592819 | ICE : 002938192000045 | Patente : 3482910</p>
            </div>
            <div class="invoice-title-block" style="text-align:right;">
              <h2>FACTURE / NOTE D'HONORAIRES</h2>
              <div style="font-size: 14px; font-weight: 700; color: #0284c7; margin-top: 4px;">N° : ${inv.numero_facture}</div>
              <div style="font-size: 13px; color: #475569; margin-top: 2px;">Date d'émission : ${formattedDate}</div>
            </div>
          </div>

          <div class="prescription-patient-box" style="border-left-color: #0d9488; margin-top: 30px;">
            <div>
              <strong style="color:#0f766e;">Facturé à :</strong><br>
              <div style="font-size:16px; font-weight:800; color:#0f172a; margin-top:4px;">
                ${inv.patient_nom ? inv.patient_nom.toUpperCase() : ''} ${inv.patient_prenom || ''}
              </div>
              <div style="font-size:12px; color:#64748b;">Code Patient : ${inv.code_patient || '-'}</div>
              <div style="font-size:12px; color:#64748b;">Adresse : ${inv.patient_adresse || 'Non communiquée'}</div>
            </div>
            <div style="text-align:right;">
              <strong style="color:#0f766e;">Mode de Règlement :</strong><br>
              <div style="font-size:14px; font-weight:700; color:#0f172a; margin-top:4px;">
                ${payMethodMap[inv.mode_paiement] || inv.mode_paiement}
              </div>
              <div style="margin-top:6px;"><span class="badge badge-success" style="font-size:12px;">ACQUITTÉE / PAYÉE</span></div>
            </div>
          </div>

          <table class="invoice-table">
            <thead>
              <tr>
                <th style="width: 60%;">Description de la Prestation Médicale</th>
                <th style="text-align:center;">Quantité</th>
                <th style="text-align:right;">Total (DH)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>${inv.description_acte}</strong>
                  <div style="font-size:12px; color:#64748b; margin-top:3px;">Entretien diagnostique, évaluation clinique & prise en charge psychiatrique</div>
                </td>
                <td style="text-align:center;">1</td>
                <td style="text-align:right; font-weight:700;">${amount} DH</td>
              </tr>
            </tbody>
          </table>

          <div class="invoice-total-section">
            <div class="invoice-total-row">
              <span>TOTAL NET À PAYER :</span>
              <span style="color: #0f766e;">${amount} DH</span>
            </div>
            <div style="font-size: 12px; color: #64748b; font-style: italic; margin-top: 6px;">
              Exonéré de TVA en vertu des dispositions de l'article 91 du CGI (Actes médicaux).
            </div>
          </div>

          <div class="prescription-footer" style="margin-top: 60px;">
            <div style="font-size: 11px; color: #64748b; max-width: 350px;">
              Document certifié valant reçu de paiement et note d'honoraires pour le remboursement mutuelle / assurance maladie.
            </div>
            <div class="signature-box">
              <div style="font-size: 13px; font-weight: 700; color: #0c4a6e;">Dr. Saghrani Afaf</div>
              <div style="font-size: 11px; color: #64748b;">Cachet & Signature du Médecin</div>
              <div class="signature-line"></div>
            </div>
          </div>
        </div>
      `;

      setTimeout(() => {
        window.print();
      }, 250);

    } catch (e) {
      console.error(e);
      App.showToast('Erreur lors de l impression de la facture.', 'error');
    }
  },

  async deleteInvoice(invId) {
    if (!Auth.isAdmin()) return;
    if (!confirm('Supprimer cette facture ?')) return;

    try {
      const response = await fetch(`/api/invoices/${invId}`, {
        method: 'DELETE',
        headers: Auth.getAuthHeaders()
      });
      const res = await response.json();
      if (res.success) {
        App.showToast(res.message, 'success');
        await this.loadInvoices();
        App.loadDashboardStats();
      } else {
        App.showToast(res.message, 'error');
      }
    } catch (e) {
      App.showToast('Erreur suppression facture', 'error');
    }
  }
};
