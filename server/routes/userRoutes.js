const express = require('express');
const router = express.Router();
const { isMySQL, getPool, getMemoryStore, saveMemoryStore } = require('../config/db');
const { hashSHA256 } = require('../middleware/security');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

/**
 * GET /api/users
 * Liste des utilisateurs du système
 * ADMIN ONLY
 */
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    if (isMySQL()) {
      const pool = getPool();
      const [rows] = await pool.query(
        'SELECT id, username, full_name, role, phone, email, is_active, created_at FROM users ORDER BY id ASC'
      );
      return res.json({ success: true, data: rows });
    } else {
      const store = getMemoryStore();
      const list = store.users.map(u => ({
        id: u.id,
        username: u.username,
        full_name: u.full_name,
        role: u.role,
        phone: u.phone,
        email: u.email,
        is_active: u.is_active,
        created_at: u.created_at
      }));
      return res.json({ success: true, data: list });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * POST /api/users
 * Créer un nouvel utilisateur (ex: Secrétaire / Assistant)
 * Mot de passe automatiquement haché en SHA-256
 * ADMIN ONLY
 */
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { username, password, full_name, role, phone, email } = req.body;

    if (!username || !password || !full_name) {
      return res.status(400).json({
        success: false,
        message: 'Nom d utilisateur, mot de passe et nom complet sont requis.'
      });
    }

    if (password.length < 4) {
      return res.status(400).json({
        success: false,
        message: 'Le mot de passe doit contenir au moins 4 caractères.'
      });
    }

    const password_hash = hashSHA256(password);
    const assignedRole = role === 'admin' ? 'admin' : 'assistant';

    if (isMySQL()) {
      const pool = getPool();

      // Vérifier si le nom d'utilisateur existe déjà
      const [existing] = await pool.query('SELECT id FROM users WHERE username = ?', [username.trim()]);
      if (existing.length > 0) {
        return res.status(400).json({ success: false, message: 'Ce nom d utilisateur existe déjà.' });
      }

      const [result] = await pool.query(`
        INSERT INTO users (username, password_hash, full_name, role, phone, email)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [username.trim(), password_hash, full_name.trim(), assignedRole, phone || null, email || null]);

      return res.status(201).json({
        success: true,
        message: `Utilisateur '${username}' créé avec succès (Sécurisé par SHA-256).`,
        data: { id: result.insertId, username, role: assignedRole }
      });
    } else {
      const store = getMemoryStore();
      const exists = store.users.some(u => u.username.toLowerCase() === username.trim().toLowerCase());
      if (exists) {
        return res.status(400).json({ success: false, message: 'Ce nom d utilisateur existe déjà.' });
      }

      const newId = store.users.length > 0 ? Math.max(...store.users.map(u => u.id)) + 1 : 1;
      const newUser = {
        id: newId,
        username: username.trim(),
        password_hash,
        full_name: full_name.trim(),
        role: assignedRole,
        phone: phone || null,
        email: email || null,
        is_active: true,
        created_at: new Date().toISOString()
      };

      store.users.push(newUser);
      saveMemoryStore();

      return res.status(201).json({
        success: true,
        message: `Utilisateur '${username}' créé avec succès (Sécurisé par SHA-256).`,
        data: { id: newId, username, role: assignedRole }
      });
    }
  } catch (error) {
    console.error('Erreur création utilisateur:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

/**
 * DELETE /api/users/:id
 * Supprimer un compte utilisateur
 * ADMIN ONLY (Interdit de supprimer son propre compte)
 */
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id, 10);

    if (userId === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'Impossible de supprimer votre propre compte administrateur en cours d utilisation.'
      });
    }

    if (isMySQL()) {
      const pool = getPool();
      const [result] = await pool.query('DELETE FROM users WHERE id = ?', [userId]);
      if (result.affectedRows === 0) {
        return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
      }
      return res.json({ success: true, message: 'Utilisateur supprimé avec succès.' });
    } else {
      const store = getMemoryStore();
      const index = store.users.findIndex(u => u.id === userId);
      if (index === -1) {
        return res.status(404).json({ success: false, message: 'Utilisateur introuvable.' });
      }
      store.users.splice(index, 1);
      saveMemoryStore();
      return res.json({ success: true, message: 'Utilisateur supprimé avec succès.' });
    }
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
