const crypto = require('crypto');

/**
 * Calcule le hachage cryptographique SHA-256 d'une chaîne de caractères.
 * @param {string} text - Le mot de passe ou la donnée à hacher
 * @returns {string} - Le hachage hexadécimal SHA-256 (64 caractères)
 */
function hashSHA256(text) {
  if (!text) return '';
  return crypto.createHash('sha256').update(String(text)).digest('hex');
}

/**
 * Vérifie si un mot de passe en clair ou déjà haché correspond au hachage enregistré.
 * @param {string} inputPassword - Mot de passe soumis (en clair ou SHA-256)
 * @param {string} storedHash - Hachage SHA-256 stocké en base
 * @returns {boolean}
 */
function verifyPassword(inputPassword, storedHash) {
  if (!inputPassword || !storedHash) return false;
  
  // Si l'entrée fait 64 caractères hexadécimaux, c'est peut-être déjà un SHA-256 envoyé par le client
  const isDirectHash = /^[a-f0-9]{64}$/i.test(inputPassword);
  
  if (isDirectHash && inputPassword.toLowerCase() === storedHash.toLowerCase()) {
    return true;
  }
  
  const computedHash = hashSHA256(inputPassword);
  return computedHash.toLowerCase() === storedHash.toLowerCase();
}

module.exports = {
  hashSHA256,
  verifyPassword
};
