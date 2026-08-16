const mysql = require('mysql2/promise');
const fs = require('fs');
const path = require('path');
const { hashSHA256 } = require('../middleware/security');

let pool = null;
let isConnectedToMySQL = false;
let memoryStore = null; // Store de secours si MySQL est éteint

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'cabinet_dr_sarani',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

// Initialisation du stockage persistant local de secours
const localBackupFilePath = path.join(__dirname, '../database/local_store.json');

function loadLocalStore() {
  if (fs.existsSync(localBackupFilePath)) {
    try {
      const data = fs.readFileSync(localBackupFilePath, 'utf8');
      return JSON.parse(data);
    } catch (e) {
      console.warn('Erreur lecture store local:', e.message);
    }
  }

  // Structure initiale avec l'administrateur Dr. Saghrani Afaf et le mot de passe FF@2026 haché en SHA-256
  const initialStore = {
    users: [
      {
        id: 1,
        username: 'admin',
        password_hash: hashSHA256('FF@2026'),
        full_name: 'Dr. Saghrani Afaf (Dr. FF Sarani)',
        role: 'admin',
        phone: '+212 600 000 000',
        email: 'dr.sarani@cabinet.com',
        is_active: true,
        created_at: new Date().toISOString()
      },
      {
        id: 2,
        username: 'secretaire',
        password_hash: hashSHA256('Sec@2026'),
        full_name: 'Secrétariat Médical',
        role: 'assistant',
        phone: '+212 611 111 111',
        email: 'contact@cabinet.com',
        is_active: true,
        created_at: new Date().toISOString()
      }
    ],
    patients: [
      {
        id: 1,
        code_patient: 'PAT-2026-001',
        nom: 'Benali',
        prenom: 'Karim',
        date_naissance: '1988-04-12',
        sexe: 'M',
        telephone: '0661234567',
        email: 'karim.benali@email.com',
        adresse: 'Résidence Les Palmiers, Apt 14, Casablanca',
        profession: 'Ingénieur',
        situation_familiale: 'Marié(e)',
        contact_urgence: 'Épouse - 0667890123',
        remarques_generales: 'Patient orienté par son médecin traitant',
        created_by: 1,
        created_at: new Date().toISOString()
      },
      {
        id: 2,
        code_patient: 'PAT-2026-002',
        nom: 'Mansouri',
        prenom: 'Samira',
        date_naissance: '1995-09-23',
        sexe: 'F',
        telephone: '0654321098',
        email: 'samira.m@email.com',
        adresse: 'Boulevard Zerktouni, Immeuble B, Rabat',
        profession: 'Enseignante',
        situation_familiale: 'Célibataire',
        contact_urgence: 'Mère - 0655555555',
        remarques_generales: 'Suivi régulier souhaité',
        created_by: 2,
        created_at: new Date().toISOString()
      }
    ],
    visits: [
      {
        id: 1,
        patient_id: 1,
        date_visite: new Date().toISOString().split('T')[0],
        heure_visite: '10:00',
        motif: 'Trouble anxio-dépressif - Première consultation',
        statut: 'en_attente',
        notes_secretaire: 'Patient arrivé à l heure',
        created_by: 2,
        created_at: new Date().toISOString()
      },
      {
        id: 2,
        patient_id: 2,
        date_visite: new Date(Date.now() + 86400000).toISOString().split('T')[0],
        heure_visite: '11:30',
        motif: 'Séance de psychothérapie de soutien & Suivi médicamenteux',
        statut: 'programme',
        notes_secretaire: 'Rendez-vous confirmé par téléphone',
        created_by: 2,
        created_at: new Date().toISOString()
      }
    ],
    medical_records: [
      {
        id: 1,
        patient_id: 1,
        diagnostic_principal: 'Épisode Dépressif Majeur modéré avec composante anxieuse',
        diagnostic_secondaire: 'Insomnie d endormissement sévère',
        code_cim_dsm: 'F32.1 / DSM-5 296.22',
        antecedents_personnels: 'Épisode de burn-out professionnel en 2022. Pas d antécédent chirurgical.',
        antecedents_familiaux_psy: 'Antécédent de trouble de l humeur chez la branche maternelle.',
        histoire_maladie: 'Début des symptômes il y a 3 mois suite à un surmenage professionnel : asthénie, anhédonie, réveils nocturnes fréquents et ruminations anxieuses.',
        protocole_therapeutique: 'Protocole Thérapie Cognitivo-Comportementale (TCC) + Suivi psychiatrique bimensuel + Hygiène du sommeil et relaxation progressive.',
        medicaments_actuels: 'Escitalopram 10mg (1 cp/jour le matin), Zolpidem 10mg (1/2 cp si insomnie rebelle pendant 7 jours)',
        observations_confidentielles: 'Bonne alliance thérapeutique. Pas d idées suicidaires actives. Patient coopérant.',
        derniere_evaluation: new Date().toISOString().split('T')[0],
        updated_at: new Date().toISOString()
      }
    ],
    prescriptions: [
      {
        id: 1,
        patient_id: 1,
        visit_id: 1,
        numero_ordonnance: 'ORD-2026-0001',
        date_prescription: new Date().toISOString().split('T')[0],
        medicaments_json: [
          {
            nom: 'SEROPLEX (Escitalopram) 10 mg',
            posologie: '1 comprimé par jour chaque matin après le petit-déjeuner',
            duree: '3 mois'
          },
          {
            nom: 'STILNOX (Zolpidem) 10 mg',
            posologie: '1/2 comprimé au coucher en cas d insomnie sévère (Max 7 jours consécutifs)',
            duree: '14 jours'
          }
        ],
        instructions: 'Ne pas interrompre brutalement le traitement. Revoir en consultation dans 1 mois avec bilan biologique.',
        duree_traitement_globale: '3 Mois renouvelable après évaluation',
        created_by: 1,
        created_at: new Date().toISOString()
      }
    ],
    invoices: [
      {
        id: 1,
        patient_id: 1,
        visit_id: 1,
        numero_facture: 'FAC-2026-0001',
        date_facture: new Date().toISOString().split('T')[0],
        description_acte: 'Consultation Psychiatrique & Entretien Clinique Spécialisé',
        montant_total: 450.00,
        mode_paiement: 'especes',
        statut_paiement: 'paye',
        notes: 'Règlement effectué au comptoir',
        created_by: 1,
        created_at: new Date().toISOString()
      }
    ]
  };

  saveLocalStore(initialStore);
  return initialStore;
}

function saveLocalStore(data) {
  try {
    const dir = path.dirname(localBackupFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(localBackupFilePath, JSON.stringify(data, null, 2), 'utf8');
  } catch (e) {
    console.error('Erreur sauvegarde store local:', e.message);
  }
}

// Initialise la mémoire locale
memoryStore = loadLocalStore();

/**
 * Initialisation de la base de données MySQL
 */
async function initializeDB() {
  try {
    // Tentative de connexion directe sans base pour créer la base si nécessaire
    const rootConnection = await mysql.createConnection({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password
    });

    console.log('✅ Connexion au serveur MySQL réussie.');
    await rootConnection.query(`CREATE DATABASE IF NOT EXISTS \`${dbConfig.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await rootConnection.end();

    // Création du pool principal avec la base sélectionnée
    pool = mysql.createPool(dbConfig);
    
    // Tester la connexion au pool
    const testConn = await pool.getConnection();
    console.log(`✅ Base de données MySQL '${dbConfig.database}' connectée avec succès.`);
    testConn.release();

    // Exécution du schéma d'initialisation
    await setupTables();
    isConnectedToMySQL = true;
    return true;
  } catch (err) {
    console.warn('⚠️  Avertissement MySQL :', err.message);
    console.log('🔄 Utilisation du Moteur de Données Intégré Sécurisé (SHA-256 persistant) pour un fonctionnement immédiat.');
    isConnectedToMySQL = false;
    return false;
  }
}

/**
 * Création des tables et initialisation des données MySQL si vides
 */
async function setupTables() {
  if (!pool) return;
  try {
    // 1. Table Users
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`users\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`username\` VARCHAR(50) NOT NULL UNIQUE,
        \`password_hash\` VARCHAR(64) NOT NULL,
        \`full_name\` VARCHAR(100) NOT NULL,
        \`role\` ENUM('admin', 'assistant') NOT NULL DEFAULT 'assistant',
        \`phone\` VARCHAR(30) DEFAULT NULL,
        \`email\` VARCHAR(100) DEFAULT NULL,
        \`is_active\` BOOLEAN NOT NULL DEFAULT TRUE,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 2. Table Patients
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`patients\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`code_patient\` VARCHAR(20) NOT NULL UNIQUE,
        \`nom\` VARCHAR(100) NOT NULL,
        \`prenom\` VARCHAR(100) NOT NULL,
        \`date_naissance\` DATE NOT NULL,
        \`sexe\` ENUM('M', 'F') NOT NULL,
        \`telephone\` VARCHAR(30) NOT NULL,
        \`email\` VARCHAR(100) DEFAULT NULL,
        \`adresse\` TEXT DEFAULT NULL,
        \`profession\` VARCHAR(100) DEFAULT NULL,
        \`situation_familiale\` VARCHAR(50) DEFAULT NULL,
        \`contact_urgence\` VARCHAR(150) DEFAULT NULL,
        \`remarques_generales\` TEXT DEFAULT NULL,
        \`created_by\` INT DEFAULT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_patient_creator\` FOREIGN KEY (\`created_by\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 3. Table Visits
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`visits\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`patient_id\` INT NOT NULL,
        \`date_visite\` DATE NOT NULL,
        \`heure_visite\` TIME NOT NULL,
        \`motif\` VARCHAR(255) NOT NULL,
        \`statut\` ENUM('programme', 'en_attente', 'en_consultation', 'termine', 'annule') NOT NULL DEFAULT 'programme',
        \`notes_secretaire\` TEXT DEFAULT NULL,
        \`created_by\` INT DEFAULT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_visit_patient\` FOREIGN KEY (\`patient_id\`) REFERENCES \`patients\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_visit_creator\` FOREIGN KEY (\`created_by\`) REFERENCES \`users\` (\`id\`) ON DELETE SET NULL
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 4. Table Medical Records
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`medical_records\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`patient_id\` INT NOT NULL UNIQUE,
        \`diagnostic_principal\` VARCHAR(255) DEFAULT NULL,
        \`diagnostic_secondaire\` VARCHAR(255) DEFAULT NULL,
        \`code_cim_dsm\` VARCHAR(50) DEFAULT NULL,
        \`antecedents_personnels\` TEXT DEFAULT NULL,
        \`antecedents_familiaux_psy\` TEXT DEFAULT NULL,
        \`histoire_maladie\` TEXT DEFAULT NULL,
        \`protocole_therapeutique\` TEXT DEFAULT NULL,
        \`medicaments_actuels\` TEXT DEFAULT NULL,
        \`observations_confidentielles\` TEXT DEFAULT NULL,
        \`derniere_evaluation\` DATE DEFAULT NULL,
        \`updated_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_medical_patient\` FOREIGN KEY (\`patient_id\`) REFERENCES \`patients\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 5. Table Prescriptions
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`prescriptions\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`patient_id\` INT NOT NULL,
        \`visit_id\` INT DEFAULT NULL,
        \`numero_ordonnance\` VARCHAR(50) NOT NULL UNIQUE,
        \`date_prescription\` DATE NOT NULL,
        \`medicaments_json\` JSON NOT NULL,
        \`instructions\` TEXT DEFAULT NULL,
        \`duree_traitement_globale\` VARCHAR(100) DEFAULT NULL,
        \`created_by\` INT NOT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_prescription_patient\` FOREIGN KEY (\`patient_id\`) REFERENCES \`patients\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_prescription_visit\` FOREIGN KEY (\`visit_id\`) REFERENCES \`visits\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_prescription_creator\` FOREIGN KEY (\`created_by\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // 6. Table Invoices
    await pool.query(`
      CREATE TABLE IF NOT EXISTS \`invoices\` (
        \`id\` INT AUTO_INCREMENT PRIMARY KEY,
        \`patient_id\` INT NOT NULL,
        \`visit_id\` INT DEFAULT NULL,
        \`numero_facture\` VARCHAR(50) NOT NULL UNIQUE,
        \`date_facture\` DATE NOT NULL,
        \`description_acte\` VARCHAR(255) NOT NULL DEFAULT 'Consultation Psychiatrique & Suivi Thérapeutique',
        \`montant_total\` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        \`mode_paiement\` ENUM('especes', 'carte_bancaire', 'cheque', 'virement', 'assurance') NOT NULL DEFAULT 'especes',
        \`statut_paiement\` ENUM('paye', 'en_attente', 'partiel') NOT NULL DEFAULT 'paye',
        \`notes\` TEXT DEFAULT NULL,
        \`created_by\` INT NOT NULL,
        \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT \`fk_invoice_patient\` FOREIGN KEY (\`patient_id\`) REFERENCES \`patients\` (\`id\`) ON DELETE CASCADE,
        CONSTRAINT \`fk_invoice_visit\` FOREIGN KEY (\`visit_id\`) REFERENCES \`visits\` (\`id\`) ON DELETE SET NULL,
        CONSTRAINT \`fk_invoice_creator\` FOREIGN KEY (\`created_by\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // Insérer l'administrateur par défaut (Dr. Saghrani Afaf avec mot de passe FF@2026) s'il n'existe pas
    const [rows] = await pool.query('SELECT * FROM users WHERE username = ?', ['admin']);
    if (rows.length === 0) {
      const adminHash = hashSHA256('FF@2026');
      await pool.query(`
        INSERT INTO users (username, password_hash, full_name, role, phone, email)
        VALUES (?, ?, ?, 'admin', '+212 600 000 000', 'dr.sarani@cabinet.com')
      `, ['admin', adminHash, 'Dr. Saghrani Afaf (Dr. FF Sarani)']);
      console.log('🔑 Administrateur par défaut créé dans MySQL (admin / FF@2026 haché SHA-256).');
    }

    // Insérer la secrétaire par défaut
    const [secRows] = await pool.query('SELECT * FROM users WHERE username = ?', ['secretaire']);
    if (secRows.length === 0) {
      const secHash = hashSHA256('Sec@2026');
      await pool.query(`
        INSERT INTO users (username, password_hash, full_name, role, phone, email)
        VALUES (?, ?, ?, 'assistant', '+212 611 111 111', 'contact@cabinet.com')
      `, ['secretaire', secHash, 'Secrétariat Médical']);
      console.log('🔑 Secrétaire par défaut créée dans MySQL (secretaire / Sec@2026 haché SHA-256).');
    }
  } catch (err) {
    console.error('Erreur configuration tables MySQL:', err);
  }
}

module.exports = {
  initializeDB,
  getPool: () => pool,
  isMySQL: () => isConnectedToMySQL,
  getMemoryStore: () => memoryStore,
  saveMemoryStore: () => saveLocalStore(memoryStore)
};
