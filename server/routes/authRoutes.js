const express = require('express');
const router = express.Router();
const { isMySQL, getPool, getMemoryStore, saveMemoryStore } = require('../config/db');
const { hashSHA256, verifyPassword } = require('../middleware/security');
const { authenticateToken, generateToken } = require('../middleware/auth');

/**
 * POST /api/auth/login
 * Connexion avec vérification du mot de passe haché en SHA-256
 */
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        message: 'Nom d utilisateur et mot de passe requis.'
      });
    }

    let user = null;

    if (isMySQL()) {
      const pool = getPool();
      const [rows] = await pool.query(
        'SELECT * FROM users WHERE username = ? AND is_active = TRUE',
        [username.trim()]
      );
      if (rows.length > 0) {
        user = rows[0];
      }
    } else {
      const store = getMemoryStore();
      user = store.users.find(
        u => u.username.toLowerCase() === username.trim().toLowerCase() && u.is_active
      );
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Identifiants incorrects ou compte inactif.'
      });
    }

    // Vérification du mot de passe avec SHA-256
    const isMatch = verifyPassword(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Identifiants incorrects (Mot de passe invalide).'
      });
    }

    // Génération du JWT
    const token = generateToken(user);

    return res.json({
      success: true,
      message: `Bienvenue, ${user.full_name}`,
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        email: user.email,
        phone: user.phone
      }
    });
  } catch (error) {
    console.error('Erreur lors de la connexion:', error);
    return res.status(500).json({
      success: false,
      message: 'Erreur interne du serveur lors de la connexion.'
    });
  }
});

/**
 * GET /api/auth/me
 * Vérifier la session en cours
 */
router.get('/me', authenticateToken, async (req, res) => {
  try {
    let user = null;
    if (isMySQL()) {
      const pool = getPool();
      const [rows] = await pool.query(
        'SELECT id, username, full_name, role, phone, email, is_active FROM users WHERE id = ?',
        [req.user.id]
      );
      if (rows.length > 0) user = rows[0];
    } else {
      const store = getMemoryStore();
      const found = store.users.find(u => u.id === req.user.id);
      if (found) {
        user = {
          id: found.id,
          username: found.username,
          full_name: found.full_name,
          role: found.role,
          phone: found.phone,
          email: found.email,
          is_active: found.is_active
        };
      }
    }

    if (!user) {
      return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
    }

    return res.json({ success: true, user });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/auth/change-password
 */
router.post('/change-password', authenticateToken, async (req, res) => {
  try {
    const { old_password, new_password } = req.body;
    if (!old_password || !new_password) {
      return res.status(400).json({ success: false, message: 'Tous les champs sont requis.' });
    }

    if (new_password.length < 4) {
      return res.status(400).json({ success: false, message: 'Le mot de passe doit comporter au moins 4 caractères.' });
    }

    const newHash = hashSHA256(new_password);

    if (isMySQL()) {
      const pool = getPool();
      const [rows] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
      if (rows.length === 0 || !verifyPassword(old_password, rows[0].password_hash)) {
        return res.status(400).json({ success: false, message: 'Ancien mot de passe incorrect.' });
      }
      await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);
    } else {
      const store = getMemoryStore();
      const user = store.users.find(u => u.id === req.user.id);
      if (!user || !verifyPassword(old_password, user.password_hash)) {
        return res.status(400).json({ success: false, message: 'Ancien mot de passe incorrect.' });
      }
      user.password_hash = newHash;
      saveMemoryStore();
    }

    return res.json({ success: true, message: 'Mot de passe mis à jour avec succès (Crypté en SHA-256).' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
