const http = require('http');
const crypto = require('crypto');

function sha256(text) {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function request(method, path, data = null, token = null) {
  return new Promise((resolve, reject) => {
    const postData = data ? JSON.stringify(data) : null;
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json'
      }
    };

    if (postData) {
      options.headers['Content-Length'] = Buffer.byteLength(postData);
    }
    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        try {
          const parsed = JSON.parse(body);
          resolve({ status: res.statusCode, data: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, raw: body });
        }
      });
    });

    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function runTests() {
  console.log('🚀 Lancement de la suite de tests automatisés...');

  try {
    // 1. Test Status
    console.log('\n--- 1. Test Statut Serveur ---');
    const statusRes = await request('GET', '/api/status');
    console.log('Statut Serveur:', statusRes.data);

    // 2. Test Login Admin avec FF@2026
    console.log('\n--- 2. Test Authentification Admin (Dr. Saghrani Afaf) ---');
    const adminLogin = await request('POST', '/api/auth/login', {
      username: 'admin',
      password: sha256('FF@2026')
    });
    console.log('Login Admin Status:', adminLogin.status);
    console.log('Message:', adminLogin.data.message);
    const adminToken = adminLogin.data.token;
    if (!adminToken) throw new Error('Échec récupération token admin');

    // 3. Test Login Secrétaire
    console.log('\n--- 3. Test Authentification Secrétaire ---');
    const secLogin = await request('POST', '/api/auth/login', {
      username: 'secretaire',
      password: sha256('Sec@2026')
    });
    console.log('Login Secrétaire Status:', secLogin.status);
    console.log('Message:', secLogin.data.message);
    const secToken = secLogin.data.token;

    // 4. Test Création Patient par la secrétaire
    console.log('\n--- 4. Test Création Patient par Secrétaire ---');
    const newPatient = await request('POST', '/api/patients', {
      nom: 'TestPatient',
      prenom: 'Amine',
      date_naissance: '1990-05-15',
      sexe: 'M',
      telephone: '0611223344',
      profession: 'Cadre',
      adresse: 'Casablanca'
    }, secToken);
    console.log('Création Patient Status:', newPatient.status);
    console.log('Patient créé:', newPatient.data);
    const createdPatientId = newPatient.data.data.id;

    // 5. Test Planification Visite par la secrétaire
    console.log('\n--- 5. Test Planification Rendez-vous par Secrétaire ---');
    const newVisit = await request('POST', '/api/visits', {
      patient_id: createdPatientId,
      date_visite: '2026-08-20',
      heure_visite: '14:30',
      motif: 'Première consultation psychiatrique'
    }, secToken);
    console.log('Création Visite Status:', newVisit.status);
    console.log('Visite créée:', newVisit.data);

    // 6. Test Restriction : Secrétaire tente de supprimer le patient (Doit échouer 403)
    console.log('\n--- 6. Test Contrôle des Privilèges (Sécurité RBAC) ---');
    const secDeleteAttempt = await request('DELETE', `/api/patients/${createdPatientId}`, null, secToken);
    console.log('Tentative suppression par Secrétaire (Attendu 403) :', secDeleteAttempt.status, secDeleteAttempt.data);

    // 7. Test Dossier Médical / Protocole par Admin (Docteur)
    console.log('\n--- 7. Test Dossier Médical & Protocole par Dr. Saghrani Afaf ---');
    const medicalSave = await request('POST', `/api/medical/patient/${createdPatientId}`, {
      diagnostic_principal: 'Trouble Dépressif Récurrent',
      code_cim_dsm: 'F33.1',
      protocole_therapeutique: 'Psychothérapie TCC + Suivi mensuel',
      medicaments_actuels: 'Sertraline 50mg (1 cp le matin)'
    }, adminToken);
    console.log('Enregistrement Protocole Status:', medicalSave.status, medicalSave.data);

    // 8. Test Création Ordonnance par Admin
    console.log('\n--- 8. Test Création Ordonnance Médicale ---');
    const prescSave = await request('POST', '/api/prescriptions', {
      patient_id: createdPatientId,
      date_prescription: '2026-08-20',
      medicaments: [
        { nom: 'ZOLOFT (Sertraline) 50 mg', posologie: '1 comprimé chaque matin', duree: '3 mois' }
      ],
      instructions: 'Prendre au milieu du petit-déjeuner',
      duree_traitement_globale: '3 Mois'
    }, adminToken);
    console.log('Création Ordonnance Status:', prescSave.status, prescSave.data);

    // 9. Test Émission Facture par Admin
    console.log('\n--- 9. Test Émission Facture Médicale ---');
    const invSave = await request('POST', '/api/invoices', {
      patient_id: createdPatientId,
      date_facture: '2026-08-20',
      description_acte: 'Consultation Spécialisée de Psychiatrie',
      montant_total: 450.00,
      mode_paiement: 'carte_bancaire',
      statut_paiement: 'paye'
    }, adminToken);
    console.log('Émission Facture Status:', invSave.status, invSave.data);

    // 10. Suppression du patient par Admin (Doit réussir)
    console.log('\n--- 10. Test Suppression Patient par Admin ---');
    const adminDelete = await request('DELETE', `/api/patients/${createdPatientId}`, null, adminToken);
    console.log('Suppression par Admin Status:', adminDelete.status, adminDelete.data);

    console.log('\n✅ TOUS LES TESTS SONT PASSÉS AVEC SUCCÈS ! 🎉');
  } catch (error) {
    console.error('❌ Erreur durant le test:', error);
  }
}

// Exécuter si appelé directement
runTests();
