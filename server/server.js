require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initializeDB } = require('./config/db');

// Import des routes API
const authRoutes = require('./routes/authRoutes');
const patientRoutes = require('./routes/patientRoutes');
const visitRoutes = require('./routes/visitRoutes');
const medicalRoutes = require('./routes/medicalRoutes');
const prescriptionRoutes = require('./routes/prescriptionRoutes');
const invoiceRoutes = require('./routes/invoiceRoutes');
const userRoutes = require('./routes/userRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Middlewares globaux
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Servir les fichiers statiques du client (Interface Web Médicale)
app.use(express.static(path.join(__dirname, '../client')));

// Enregistrement des routes API
app.use('/api/auth', authRoutes);
app.use('/api/patients', patientRoutes);
app.use('/api/visits', visitRoutes);
app.use('/api/medical', medicalRoutes);
app.use('/api/prescriptions', prescriptionRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/users', userRoutes);

// Route d'état du système
app.get('/api/status', (req, res) => {
  const { isMySQL } = require('./config/db');
  res.json({
    cabinet: 'Cabinet Psychiatrique Dr. Saghrani Afaf',
    doctor: 'Dr. Saghrani Afaf (Dr. FF Sarani)',
    encryption: 'SHA-256 Enabled',
    db_status: isMySQL() ? 'MySQL Connected' : 'Local Secure Engine Active',
    server_time: new Date().toISOString()
  });
});

// Redirection SPA vers index.html pour les routes non-API
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

// Démarrage du serveur
async function startServer() {
  await initializeDB();
  
  app.listen(PORT, () => {
    console.log('========================================================');
    console.log(`🏥 Cabinet Psychiatrique Dr. Saghrani Afaf (Dr. FF Sarani)`);
    console.log(`🔒 Système Client-Serveur Sécurisé (SHA-256)`);
    console.log(`🌐 Serveur démarré sur : http://localhost:${PORT}`);
    console.log(`👤 Admin par défaut   : admin / FF@2026`);
    console.log(`👤 Secrétaire         : secretaire / Sec@2026`);
    console.log('========================================================');
  });
}

startServer();
