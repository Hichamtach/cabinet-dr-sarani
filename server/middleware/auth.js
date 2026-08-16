const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'super_secret_jwt_key_cabinet_dr_sarani_2026_secure';

/**
 * Middleware d'authentification vérifiant le JWT
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Accès non autorisé. Veuillez vous connecter.'
    });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({
        success: false,
        message: 'Session expirée ou invalide. Veuillez vous reconnecter.'
      });
    }
    req.user = user;
    next();
  });
}

/**
 * Middleware vérifiant que l'utilisateur a le rôle Administrateur (Dr. Saghrani Afaf)
 */
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Action refusée : Privilèges Administrateur (Dr. Saghrani Afaf) requis.'
    });
  }
  next();
}

/**
 * Génération du Token JWT
 */
function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role
    },
    JWT_SECRET,
    { expiresIn: '24h' }
  );
}

module.exports = {
  authenticateToken,
  requireAdmin,
  generateToken,
  JWT_SECRET
};
