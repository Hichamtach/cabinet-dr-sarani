-- ==========================================================
-- Base de Données : Cabinet Psychiatrique Dr. Saghrani Afaf
-- Cryptage & Sécurité : Hachage SHA-256
-- ==========================================================

CREATE DATABASE IF NOT EXISTS `cabinet_dr_sarani` 
CHARACTER SET utf8mb4 
COLLATE utf8mb4_unicode_ci;

USE `cabinet_dr_sarani`;

-- 1. Table des Utilisateurs (Administrateur / Assistant)
CREATE TABLE IF NOT EXISTS `users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `username` VARCHAR(50) NOT NULL UNIQUE,
    `password_hash` VARCHAR(64) NOT NULL COMMENT 'SHA-256 Hash du mot de passe',
    `full_name` VARCHAR(100) NOT NULL,
    `role` ENUM('admin', 'assistant') NOT NULL DEFAULT 'assistant',
    `phone` VARCHAR(30) DEFAULT NULL,
    `email` VARCHAR(100) DEFAULT NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT TRUE,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Table des Patients
CREATE TABLE IF NOT EXISTS `patients` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `code_patient` VARCHAR(20) NOT NULL UNIQUE,
    `nom` VARCHAR(100) NOT NULL,
    `prenom` VARCHAR(100) NOT NULL,
    `date_naissance` DATE NOT NULL,
    `sexe` ENUM('M', 'F') NOT NULL,
    `telephone` VARCHAR(30) NOT NULL,
    `email` VARCHAR(100) DEFAULT NULL,
    `adresse` TEXT DEFAULT NULL,
    `profession` VARCHAR(100) DEFAULT NULL,
    `situation_familiale` VARCHAR(50) DEFAULT NULL,
    `contact_urgence` VARCHAR(150) DEFAULT NULL,
    `remarques_generales` TEXT DEFAULT NULL,
    `created_by` INT DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_patient_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Table des Visites / Rendez-vous
CREATE TABLE IF NOT EXISTS `visits` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `patient_id` INT NOT NULL,
    `date_visite` DATE NOT NULL,
    `heure_visite` TIME NOT NULL,
    `motif` VARCHAR(255) NOT NULL,
    `statut` ENUM('programme', 'en_attente', 'en_consultation', 'termine', 'annule') NOT NULL DEFAULT 'programme',
    `notes_secretaire` TEXT DEFAULT NULL,
    `created_by` INT DEFAULT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_visit_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_visit_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Table des Dossiers Médicaux & Protocoles Psychiatriques (Confidentiel Dr. Sarani)
CREATE TABLE IF NOT EXISTS `medical_records` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `patient_id` INT NOT NULL UNIQUE,
    `diagnostic_principal` VARCHAR(255) DEFAULT NULL,
    `diagnostic_secondaire` VARCHAR(255) DEFAULT NULL,
    `code_cim_dsm` VARCHAR(50) DEFAULT NULL COMMENT 'Classification CIM-10/11 ou DSM-5',
    `antecedents_personnels` TEXT DEFAULT NULL,
    `antecedents_familiaux_psy` TEXT DEFAULT NULL,
    `histoire_maladie` TEXT DEFAULT NULL,
    `protocole_therapeutique` TEXT DEFAULT NULL COMMENT 'Protocole de soin, psychothérapie, suivi',
    `medicaments_actuels` TEXT DEFAULT NULL,
    `observations_confidentielles` TEXT DEFAULT NULL,
    `derniere_evaluation` DATE DEFAULT NULL,
    `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT `fk_medical_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Table des Ordonnances Médicales
CREATE TABLE IF NOT EXISTS `prescriptions` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `patient_id` INT NOT NULL,
    `visit_id` INT DEFAULT NULL,
    `numero_ordonnance` VARCHAR(50) NOT NULL UNIQUE,
    `date_prescription` DATE NOT NULL,
    `medicaments_json` JSON NOT NULL COMMENT 'Liste structurée : nom, dosage, posologie, duree',
    `instructions` TEXT DEFAULT NULL,
    `duree_traitement_globale` VARCHAR(100) DEFAULT NULL,
    `created_by` INT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_prescription_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_prescription_visit` FOREIGN KEY (`visit_id`) REFERENCES `visits` (`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_prescription_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Table des Factures / Notes d'Honoraires
CREATE TABLE IF NOT EXISTS `invoices` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `patient_id` INT NOT NULL,
    `visit_id` INT DEFAULT NULL,
    `numero_facture` VARCHAR(50) NOT NULL UNIQUE,
    `date_facture` DATE NOT NULL,
    `description_acte` VARCHAR(255) NOT NULL DEFAULT 'Consultation Psychiatrique & Suivi Thérapeutique',
    `montant_total` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    `mode_paiement` ENUM('especes', 'carte_bancaire', 'cheque', 'virement', 'assurance') NOT NULL DEFAULT 'especes',
    `statut_paiement` ENUM('paye', 'en_attente', 'partiel') NOT NULL DEFAULT 'paye',
    `notes` TEXT DEFAULT NULL,
    `created_by` INT NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT `fk_invoice_patient` FOREIGN KEY (`patient_id`) REFERENCES `patients` (`id`) ON DELETE CASCADE,
    CONSTRAINT `fk_invoice_visit` FOREIGN KEY (`visit_id`) REFERENCES `visits` (`id`) ON DELETE SET NULL,
    CONSTRAINT `fk_invoice_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ==========================================================
-- Données Initiales : Administrateur & Secrétaire par défaut
-- Mot de passe admin : FF@2026 -> SHA256 : 14457e5e3477e9fe55cf8eece914c62c96ca260840b2e811dcddbbcb3b38c2ef (calculé dynamiquement au setup)
-- Mot de passe secrétaire : Sec@2026
-- ==========================================================
