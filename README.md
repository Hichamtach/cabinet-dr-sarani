# 🏥 Application Client-Serveur - Cabinet Psychiatrique Dr. Saghrani Afaf (Dr. FF Sarani)

Application médicale professionnelle Client-Serveur dédiée à la gestion complète d'un cabinet de psychiatrie et de psychothérapie, conçue avec une base de données **MySQL**, une sécurisation cryptographique par hachage **SHA-256** et un contrôle des privilèges basé sur les rôles (**RBAC**).

---

## 🌟 Fonctionnalités Principales

### 1. Sécurité & Cryptage SHA-256
- Tous les mots de passe des utilisateurs sont hachés de manière irréversible via l'algorithme standard **SHA-256**.
- Les sessions sont protégées par des jetons d'authentification **JWT (JSON Web Tokens)**.

### 2. Gestion des Rôles & Privilèges
- **👑 Administrateur (Dr. Saghrani Afaf / Dr. FF Sarani)** :
  - Consultation, recherche, création, modification et **suppression** de dossiers patients.
  - Gestion confidentielle des **Dossiers Médicaux & Protocoles Thérapeutiques** (Diagnostics DSM-5 / CIM-10, antécédents, histoire de la maladie, psychothérapie, suivi de séances).
  - Rédaction et **impression d'ordonnances médicales** officielles au format A4 avec en-tête du cabinet et posologie détaillée.
  - Émission et **impression de factures / notes d'honoraires**.
  - **Gestion des utilisateurs** (création et suppression de comptes assistants/secrétaires).
- **👤 Utilisateur Simple (Secrétaire / Assistant)** :
  - Création de fiches patients et consultation des informations administratives de base.
  - Planification et suivi de l'agenda des **visites et rendez-vous avec date et heure précises**.
  - Gestion du statut des rendez-vous (*Programmé, En attente, En consultation, Terminé, Annulé*).
  - **Restrictions de sécurité strictes** : Interdiction formelle de supprimer des patients, d'accéder aux dossiers médicaux confidentiels, d'émettre des ordonnances ou de gérer les comptes.

---

## 🔑 Identifiants de Connexion par Défaut

| Rôle | Nom d'utilisateur | Mot de passe par défaut | Hachage SHA-256 |
|---|---|---|---|
| **Administrateur (Dr. Sarani)** | `admin` | `FF@2026` | `14457e5e3477e9fe55cf8eece914c62c96ca260840b2e811dcddbbcb3b38c2ef` |
| **Secrétaire / Assistant** | `secretaire` | `Sec@2026` | `a195ca1d07ec6514fc51ee68f8bebbda3589b252ee3f2693aa2d8616147493a7` |

---

## 🗄️ Schéma de la Base de Données MySQL

Le script complet d'initialisation se trouve dans [`server/database/schema.sql`](file:///c:/Users/Battach/Desktop/echo-game/cabinet-dr-sarani/server/database/schema.sql) et comprend 6 tables relationnelles :
1. `users` : Comptes utilisateurs avec `password_hash` en SHA-256 et rôle (`admin`, `assistant`).
2. `patients` : Fiches d'identité, coordonnées, contacts d'urgence et antécédents généraux.
3. `visits` : Rendez-vous horodatés avec date, heure et motif de consultation.
4. `medical_records` : Dossiers psychiatriques confidentiels, diagnostics CIM/DSM et protocoles.
5. `prescriptions` : Ordonnances médicales avec liste structurée en JSON des médicaments et posologies.
6. `invoices` : Factures et notes d'honoraires avec montants et modes de règlement.

---

## 🚀 Installation & Démarrage Rapide

### Prérequis
- [Node.js](https://nodejs.org/) (version 16 ou supérieure)
- Serveur MySQL (ex: XAMPP, WampServer, MySQL Community Server)

### 1. Installer les dépendances du serveur
Ouvrez un terminal dans le dossier `server/` :
```bash
cd server
npm install
```

### 2. Configurer la connexion MySQL
Vérifiez le fichier `.env` dans `server/` :
```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=cabinet_dr_sarani
```

### 3. Démarrer le serveur
```bash
npm start
```

Le serveur initialisera automatiquement la base de données MySQL et le schéma s'il n'existe pas déjà.  
Ensuite, ouvrez votre navigateur sur : **[http://localhost:3000](http://localhost:3000)**.
