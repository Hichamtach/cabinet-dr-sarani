/**
 * Module d'Authentification & Cryptographie SHA-256
 * Cabinet Psychiatrique Dr. Saghrani Afaf (Dr. FF Sarani)
 */

const Auth = {
  TOKEN_KEY: 'dr_sarani_auth_token',
  USER_KEY: 'dr_sarani_user_data',

  /**
   * Hachage SHA-256 côté client à l'aide de l'API Web Crypto native
   * @param {string} message - Le mot de passe ou texte à hacher
   * @returns {Promise<string>} - Hachage hexadécimal SHA-256
   */
  async hashSHA256(message) {
    if (!message) return '';
    try {
      const msgUint8 = new TextEncoder().encode(message);
      const hashBuffer = await crypto.subtle.digest('SHA-256', msgUint8);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
      return hashHex;
    } catch (e) {
      console.warn('Fallback WebCrypto SHA-256:', e);
      return message;
    }
  },

  /**
   * Connexion de l'utilisateur
   */
  async login(username, password) {
    // Calcul du hachage SHA-256 avant transmission sécurisée
    const hashedPassword = await this.hashSHA256(password);

    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: username.trim(),
        password: hashedPassword
      })
    });

    const data = await response.json();
    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Échec de la connexion.');
    }

    // Stockage du jeton et du profil
    localStorage.setItem(this.TOKEN_KEY, data.token);
    localStorage.setItem(this.USER_KEY, JSON.stringify(data.user));
    return data.user;
  },

  /**
   * Déconnexion
   */
  logout() {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    window.location.reload();
  },

  /**
   * Récupérer le token actuel
   */
  getToken() {
    return localStorage.getItem(this.TOKEN_KEY);
  },

  /**
   * Récupérer l'utilisateur connecté
   */
  getUser() {
    const raw = localStorage.getItem(this.USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch (e) {
      return null;
    }
  },

  /**
   * Vérifie si l'utilisateur est connecté
   */
  isAuthenticated() {
    return !!this.getToken() && !!this.getUser();
  },

  /**
   * Vérifie si l'utilisateur connecté est Administrateur (Dr. Saghrani Afaf)
   */
  isAdmin() {
    const user = this.getUser();
    return user && user.role === 'admin';
  },

  /**
   * Headers d'authentification pour les requêtes API
   */
  getAuthHeaders() {
    const token = this.getToken();
    return {
      'Content-Type': 'application/json',
      'Authorization': token ? `Bearer ${token}` : ''
    };
  }
};
