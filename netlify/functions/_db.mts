// Shared database helpers for the STAR ENTREPRISE group backend.
// One Postgres database (Netlify DB / Neon) shared across STAR ENTREPRISE
// and its filiales: SOS-DOC, La Maison de la Drépanocytose, Pili-Pili Events,
// S.O — Gestion des membres.
import { getDatabase } from "@netlify/database";

let initialized = false;

// Un seul client (et donc un seul « tuyau » de connexions) par instance de la fonction, réutilisé par toutes les requêtes qu'elle traite.
// Avant, chaque appel à db() créait un nouveau client : sous forte charge, des centaines de connexions s'ouvraient en même temps (test de charge : « too many clients »).
let clientDb: ReturnType<typeof getDatabase> | null = null;
export function db() {
  return (clientDb ??= getDatabase());
}

// Version du schéma = empreinte du texte de ensureSchema() ci-dessous (vérifiée par tools/test-schema.mts).
// Quand tu modifies une instruction du schéma : lance « node --experimental-strip-types tools/test-schema.mts --ecrire »
// pour mettre à jour cette ligne. Sans cela, la base ne serait pas mise à jour (le test échoue pour te le rappeler).
const SCHEMA_VERSION = "a2a6b449b97a8f25";

// Idempotent schema setup — safe to call on every cold start.
// Rapide : les ~80 instructions ne sont rejouées que si SCHEMA_VERSION a changé depuis la dernière fois
// (gardée dans schema_meta). Sinon, un seul petit SELECT au démarrage à froid d'une fonction.
export async function ensureSchema() {
  if (initialized) return;
  const { sql } = db();
  const empreinte = SCHEMA_VERSION;
  try {
    const r = (await sql`SELECT valeur FROM schema_meta WHERE cle = 'ddl'`) as { valeur: string }[];
    if (r[0] && r[0].valeur === empreinte) { initialized = true; return; }
  } catch { /* la table n'existe pas encore : première fois, on crée tout */ }

  await sql`
    CREATE TABLE IF NOT EXISTS accounts (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      display_name TEXT NOT NULL,
      org TEXT NOT NULL DEFAULT 'star_entreprise',
      role TEXT NOT NULL DEFAULT 'admin',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS members (
      id SERIAL PRIMARY KEY,
      nom TEXT NOT NULL,
      prenom TEXT NOT NULL,
      adresse TEXT DEFAULT '',
      email TEXT DEFAULT '',
      date_naissance TEXT DEFAULT '',
      lieu_naissance TEXT DEFAULT '',
      ville TEXT DEFAULT '',
      pays TEXT DEFAULT '',
      fonction TEXT DEFAULT '',
      cv TEXT DEFAULT '',
      photo TEXT DEFAULT '',
      date_enregistrement TEXT NOT NULL,
      created_by INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS drepano_beneficiaires (
      id SERIAL PRIMARY KEY,
      nom TEXT NOT NULL,
      prenom TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'famille',
      telephone TEXT DEFAULT '',
      ville TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      date_enregistrement TEXT NOT NULL,
      created_by INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS pilipili_evenements (
      id SERIAL PRIMARY KEY,
      titre TEXT NOT NULL,
      date_event TEXT DEFAULT '',
      lieu TEXT DEFAULT '',
      description TEXT DEFAULT '',
      created_by INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS pilipili_inscriptions (
      id SERIAL PRIMARY KEY,
      evenement_id INTEGER NOT NULL REFERENCES pilipili_evenements(id) ON DELETE CASCADE,
      nom TEXT NOT NULL,
      prenom TEXT NOT NULL,
      telephone TEXT DEFAULT '',
      email TEXT DEFAULT '',
      date_inscription TEXT NOT NULL,
      created_by INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS leads (
      id SERIAL PRIMARY KEY,
      type TEXT NOT NULL DEFAULT 'contact',
      nom TEXT DEFAULT '',
      entreprise TEXT DEFAULT '',
      email TEXT DEFAULT '',
      telephone TEXT DEFAULT '',
      service TEXT DEFAULT '',
      message TEXT DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'nouveau',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS alpha_campaigns (
      id SERIAL PRIMARY KEY,
      nom TEXT NOT NULL,
      entreprise TEXT DEFAULT '',
      telephone TEXT NOT NULL,
      objectif TEXT DEFAULT '',
      message TEXT DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'nouveau',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS jardis_documents (
      id SERIAL PRIMARY KEY,
      nom TEXT NOT NULL,
      dossier TEXT NOT NULL DEFAULT 'STAR ENTREPRISE',
      type_mime TEXT DEFAULT '',
      taille INTEGER DEFAULT 0,
      contenu_texte TEXT DEFAULT '',
      blob_key TEXT NOT NULL,
      tags TEXT DEFAULT '',
      created_by INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS guichet_citoyens (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      nom TEXT NOT NULL,
      prenom TEXT NOT NULL,
      date_naissance TEXT DEFAULT '',
      lieu_naissance TEXT DEFAULT '',
      nationalite TEXT DEFAULT '',
      telephone TEXT DEFAULT '',
      type_piece TEXT NOT NULL DEFAULT 'cni',
      numero_piece TEXT DEFAULT '',
      piece_blob_key TEXT DEFAULT '',
      piece_type_mime TEXT DEFAULT '',
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`ALTER TABLE guichet_citoyens ADD COLUMN IF NOT EXISTS failed_attempts INTEGER NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE guichet_citoyens ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ`;

  await sql`
    CREATE TABLE IF NOT EXISTS guichet_demandes (
      id SERIAL PRIMARY KEY,
      citoyen_id INTEGER NOT NULL REFERENCES guichet_citoyens(id) ON DELETE CASCADE,
      numero_dossier TEXT UNIQUE NOT NULL,
      service_code TEXT NOT NULL,
      service_label TEXT NOT NULL,
      statut TEXT NOT NULL DEFAULT 'recue',
      details TEXT DEFAULT '',
      piece_jointe_blob_key TEXT DEFAULT '',
      piece_jointe_nom TEXT DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS alpha_vitrine (
      id SERIAL PRIMARY KEY,
      titre TEXT NOT NULL,
      client TEXT DEFAULT '',
      type_media TEXT NOT NULL DEFAULT 'image',
      type_mime TEXT DEFAULT '',
      blob_key TEXT NOT NULL,
      lien_externe TEXT DEFAULT '',
      actif BOOLEAN NOT NULL DEFAULT true,
      ordre INTEGER NOT NULL DEFAULT 0,
      created_by INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // STAR Marketplace — comptes vendeurs/acheteurs (distincts des comptes
  // staff `accounts`), annonces payantes à durée déterminée, et commandes
  // dont le paiement n'est validé que si le montant reçu correspond
  // exactement au montant attendu.
  await sql`
    CREATE TABLE IF NOT EXISTS marketplace_users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      nom TEXT NOT NULL,
      telephone TEXT DEFAULT '',
      ville TEXT DEFAULT '',
      est_vendeur BOOLEAN NOT NULL DEFAULT false,
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS marketplace_listings (
      id SERIAL PRIMARY KEY,
      seller_id INTEGER NOT NULL REFERENCES marketplace_users(id) ON DELETE CASCADE,
      titre TEXT NOT NULL,
      description TEXT DEFAULT '',
      categorie TEXT DEFAULT 'autre',
      prix INTEGER NOT NULL,
      devise TEXT NOT NULL DEFAULT 'FCFA',
      photos TEXT DEFAULT '[]',
      ville TEXT DEFAULT '',
      duree_jours INTEGER NOT NULL DEFAULT 30,
      statut TEXT NOT NULL DEFAULT 'en_attente_paiement',
      expire_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS marketplace_listing_payments (
      id SERIAL PRIMARY KEY,
      listing_id INTEGER NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
      montant_attendu INTEGER NOT NULL,
      montant_recu INTEGER,
      devise TEXT NOT NULL DEFAULT 'FCFA',
      methode TEXT DEFAULT '',
      reference_transaction TEXT DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'en_attente',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      validated_at TIMESTAMPTZ
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS marketplace_orders (
      id SERIAL PRIMARY KEY,
      listing_id INTEGER NOT NULL REFERENCES marketplace_listings(id) ON DELETE CASCADE,
      buyer_id INTEGER REFERENCES marketplace_users(id) ON DELETE SET NULL,
      acheteur_nom TEXT NOT NULL,
      acheteur_telephone TEXT NOT NULL,
      acheteur_email TEXT DEFAULT '',
      quantite INTEGER NOT NULL DEFAULT 1,
      montant_attendu INTEGER NOT NULL,
      montant_recu INTEGER,
      devise TEXT NOT NULL DEFAULT 'FCFA',
      methode_paiement TEXT DEFAULT '',
      reference_transaction TEXT DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'en_attente_paiement',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // STAR VIBE — un compte par téléphone (protégé par un code PIN à 4
  // chiffres, comme un compte Mobile Money), qui peut porter plusieurs
  // profils : le profil personnel du titulaire, et un ou plusieurs profils
  // enfant (3-6 ans) créés et supervisés par ce même compte.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_accounts (
      id SERIAL PRIMARY KEY,
      telephone TEXT UNIQUE NOT NULL,
      pin_hash TEXT NOT NULL,
      ville TEXT DEFAULT '',
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_profiles (
      id SERIAL PRIMARY KEY,
      account_id INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      nom TEXT NOT NULL,
      date_naissance TEXT NOT NULL,
      type_profil TEXT NOT NULL DEFAULT 'personnel',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // Vidéos du fil STAR VIBE — publiées uniquement depuis un profil
  // personnel (les profils enfant/PIOUPIOU restent hors du fil principal
  // en attendant leur espace dédié). Fichier stocké dans Netlify Blobs,
  // seule la clé est gardée en base. Une vidéo marquée "pour_enfants"
  // n'apparaît dans l'espace PIOUPIOU qu'après validation d'un compte
  // staff STAR ENTREPRISE (moderation_statut = 'approuve') — c'est le
  // vrai filtre de sécurité de l'espace enfants.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_videos (
      id SERIAL PRIMARY KEY,
      account_id INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      profile_id INTEGER NOT NULL REFERENCES starvibe_profiles(id) ON DELETE CASCADE,
      legende TEXT DEFAULT '',
      type_mime TEXT NOT NULL,
      blob_key TEXT NOT NULL,
      likes_count INTEGER NOT NULL DEFAULT 0,
      vues_count INTEGER NOT NULL DEFAULT 0,
      pour_enfants BOOLEAN NOT NULL DEFAULT false,
      moderation_statut TEXT NOT NULL DEFAULT 'approuve',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  // Photo de profil KOMYO (profils personnels uniquement — jamais pour un
  // profil enfant PIOUPIOU). Fichier dans Netlify Blobs "starvibe-photos",
  // seule la clé est gardée ici. Affichée dans la bulle flottante, les
  // notifications et les commentaires.
  await sql`ALTER TABLE starvibe_profiles ADD COLUMN IF NOT EXISTS photo_key TEXT`;
  // Carte de visite facultative (profil personnel) : l'activité et un numéro WhatsApp affichés sous les vidéos, pour que les clients puissent écrire.
  await sql`ALTER TABLE starvibe_profiles ADD COLUMN IF NOT EXISTS activite TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE starvibe_profiles ADD COLUMN IF NOT EXISTS contact_wa TEXT NOT NULL DEFAULT ''`;

  // Dernière ouverture de la liste des notifications KOMYO (bulle flottante) :
  // tout ce qui est arrivé après est "non lu". Fermer la bulle ne touche pas
  // à cette date — les notifications restent là, seule la bulle disparaît.
  await sql`ALTER TABLE starvibe_accounts ADD COLUMN IF NOT EXISTS notifs_vues_at TIMESTAMPTZ`;
  // Clients de Keydou sans compte KOMYO : un compte "invité" est créé à la volée (nom, téléphone déclarés).
  await sql`ALTER TABLE starvibe_accounts ADD COLUMN IF NOT EXISTS pays TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE starvibe_accounts ADD COLUMN IF NOT EXISTS guest BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE starvibe_accounts ADD COLUMN IF NOT EXISTS guest_nom TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE starvibe_accounts ADD COLUMN IF NOT EXISTS guest_tel TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE starvibe_accounts ADD COLUMN IF NOT EXISTS guest_ip TEXT NOT NULL DEFAULT ''`;

  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS pour_enfants BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS moderation_statut TEXT NOT NULL DEFAULT 'approuve'`;
  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS premium BOOLEAN NOT NULL DEFAULT false`;
  // Vidéo premium : date d'ouverture (avant elle, la vidéo reste « Fermée » même pour un abonné) et affiche (image publique).
  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS disponible_le TIMESTAMPTZ`;
  // Où est le fichier : « blobs » (Netlify, comme avant) ou « r2 » (Cloudflare R2, voir _stockage_r2.mts).
  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS stockage TEXT NOT NULL DEFAULT 'blobs'`;
  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS affiche_key TEXT`;
  // espace de la vidéo : general (fil principal), talents, business ou decouverte (PIOUPIOU reste marqué par pour_enfants)
  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS espace TEXT NOT NULL DEFAULT 'general'`;
  // Keydou, gardien de l'espace enfants : verdict du contrôle automatique ('' = pas encore analysée, ok, refuse ou doute), raison, essais
  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS gardien_verdict TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS gardien_raison TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS gardien_essais INTEGER NOT NULL DEFAULT 0`;
  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS gardien_le TIMESTAMPTZ`;

  // Keydou, assistant multiservices : une demande = un service payant (1 000 FCFA).
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_keydou_requests (
      id SERIAL PRIMARY KEY,
      account_id INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      service TEXT NOT NULL,
      demande_vocale TEXT NOT NULL DEFAULT '',
      montant_attendu INTEGER NOT NULL DEFAULT 1000,
      montant_recu INTEGER,
      reference_transaction TEXT NOT NULL DEFAULT '',
      paiement_declare_at TIMESTAMPTZ,
      statut TEXT NOT NULL DEFAULT 'en_attente_paiement',
      details JSONB NOT NULL DEFAULT '{}'::jsonb,
      traite BOOLEAN NOT NULL DEFAULT false,
      paid_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`ALTER TABLE starvibe_keydou_requests ADD COLUMN IF NOT EXISTS ville TEXT NOT NULL DEFAULT ''`;
  // Mémoire de Keydou : l'annuaire des lieux (modifiable par le staff).
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_keydou_lieux (
      id SERIAL PRIMARY KEY,
      service TEXT NOT NULL,
      ville TEXT NOT NULL,
      nom TEXT NOT NULL,
      adresse TEXT NOT NULL DEFAULT '',
      telephone TEXT NOT NULL DEFAULT '',
      whatsapp TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      source_url TEXT NOT NULL DEFAULT '',
      source_note TEXT NOT NULL DEFAULT '',
      verifie BOOLEAN NOT NULL DEFAULT false,
      actif BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  // Keydou multi-pays : pays de chaque fiche (CG Congo, CI Côte d'Ivoire, FR France, CA Canada) et de chaque demande (devise et montant en centimes pour la carte bancaire).
  await sql`ALTER TABLE starvibe_keydou_lieux ADD COLUMN IF NOT EXISTS pays TEXT NOT NULL DEFAULT 'CG'`;
  await sql`ALTER TABLE starvibe_keydou_requests ADD COLUMN IF NOT EXISTS pays TEXT NOT NULL DEFAULT 'CG'`;
  await sql`ALTER TABLE starvibe_keydou_requests ADD COLUMN IF NOT EXISTS devise TEXT NOT NULL DEFAULT 'XOF'`;
  await sql`ALTER TABLE starvibe_keydou_requests ADD COLUMN IF NOT EXISTS montant_devise INTEGER`;
  // Journal de tous les contacts avec Keydou (affiché en direct côté staff, exportable en Excel).
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_keydou_events (
      id SERIAL PRIMARY KEY,
      account_id INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      texte TEXT NOT NULL DEFAULT '',
      service TEXT NOT NULL DEFAULT '',
      ville TEXT NOT NULL DEFAULT '',
      request_id INTEGER,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS idx_keydou_events_created ON starvibe_keydou_events (created_at DESC)`;
  await sql`ALTER TABLE starvibe_keydou_requests ADD COLUMN IF NOT EXISTS numero_paiement TEXT NOT NULL DEFAULT ''`;
  // Notifications "Valider le dépôt ? Oui / Non" sur le téléphone du staff (Web Push).
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_push_subs (
      id SERIAL PRIMARY KEY,
      endpoint TEXT UNIQUE NOT NULL,
      p256dh TEXT NOT NULL,
      auth TEXT NOT NULL,
      label TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  // Journal des SMS de dépôt transférés depuis le téléphone de réception (reconnaissance automatique).
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_sms_log (
      id SERIAL PRIMARY KEY,
      expediteur TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      montant INTEGER,
      numero TEXT NOT NULL DEFAULT '',
      resultat TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL DEFAULT ''
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_likes (
      id SERIAL PRIMARY KEY,
      video_id INTEGER NOT NULL REFERENCES starvibe_videos(id) ON DELETE CASCADE,
      account_id INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE(video_id, account_id)
    )
  `;

  await sql`ALTER TABLE starvibe_videos ADD COLUMN IF NOT EXISTS comments_count INTEGER NOT NULL DEFAULT 0`;

  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_comments (
      id SERIAL PRIMARY KEY,
      video_id INTEGER NOT NULL REFERENCES starvibe_videos(id) ON DELETE CASCADE,
      account_id INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      profile_id INTEGER NOT NULL REFERENCES starvibe_profiles(id) ON DELETE CASCADE,
      texte TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // Réponses aux commentaires (un seul niveau : une réponse à une réponse se range sous le commentaire d'origine)
  await sql`ALTER TABLE starvibe_comments ADD COLUMN IF NOT EXISTS parent_id INTEGER REFERENCES starvibe_comments(id) ON DELETE CASCADE`;

  // Statistiques de visionnage réelles (durée + % regardé), pour donner aux
  // créateurs KOMYO une vraie analyse — pas qu'un compteur qui monte comme
  // sur la plupart des apps vidéo grand public.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_view_sessions (
      id SERIAL PRIMARY KEY,
      video_id INTEGER NOT NULL REFERENCES starvibe_videos(id) ON DELETE CASCADE,
      account_id INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      watch_seconds INTEGER NOT NULL DEFAULT 0,
      percent_watched INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // Abonnements KOMYO — un compte peut passer par plusieurs lignes au fil du
  // temps (historique) ; la ligne la plus récente fait foi pour le plan
  // actif. Même règle que les paiements Marketplace : un paiement n'est
  // validé QUE si montant_recu correspond EXACTEMENT à montant_attendu.
  // Tant qu'aucun webhook Mobile Money réel n'est branché, la confirmation
  // se fait manuellement par un compte staff STAR ENTREPRISE (voir
  // api-starvibe-subscription.mts, action "confirmer_paiement").
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_subscriptions (
      id SERIAL PRIMARY KEY,
      account_id INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      plan TEXT NOT NULL DEFAULT 'gratuit',
      montant_attendu INTEGER NOT NULL DEFAULT 0,
      montant_recu INTEGER,
      methode TEXT DEFAULT '',
      reference_transaction TEXT DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'actif',
      started_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // Rappels d'échéance : un message 3 jours avant la fin, un autre à la fin (une seule fois chacun)
  await sql`ALTER TABLE starvibe_subscriptions ADD COLUMN IF NOT EXISTS rappel_j3_at TIMESTAMPTZ`;
  await sql`ALTER TABLE starvibe_subscriptions ADD COLUMN IF NOT EXISTS rappel_fin_at TIMESTAMPTZ`;
  // Abonnement Famille offert / payé par une autre personne : account_id = le compte qui en profite, payeur = celui qui paie.
  await sql`ALTER TABLE starvibe_subscriptions ADD COLUMN IF NOT EXISTS payeur_account_id INTEGER`;
  // Durée payée d'un coup, en mois de 30 jours (1 = un mois ; 2 = le parent a payé le double, etc.).
  await sql`ALTER TABLE starvibe_subscriptions ADD COLUMN IF NOT EXISTS mois INTEGER NOT NULL DEFAULT 1`;
  await sql`ALTER TABLE starvibe_subscriptions ADD COLUMN IF NOT EXISTS beneficiaire_nom TEXT NOT NULL DEFAULT ''`;

  // Installations de l'application KOMYO (suivi des abonnés, en direct dans le backend).
  // Une ligne par appareil : install_id est tiré au hasard par l'appareil lui-même.
  // Aucun identifiant publicitaire ni adresse IP en clair : seulement un hachage de l'IP
  // pour freiner les envois en masse. Le nom et le numéro ne sont renseignés que si la
  // personne est connectée à KOMYO ou a écrit ses coordonnées à Keydou.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_installs (
      id SERIAL PRIMARY KEY,
      install_id TEXT UNIQUE NOT NULL,
      source TEXT NOT NULL DEFAULT '',
      platform TEXT NOT NULL DEFAULT '',
      navigateur TEXT NOT NULL DEFAULT '',
      account_id INTEGER,
      invite BOOLEAN NOT NULL DEFAULT false,
      nom TEXT NOT NULL DEFAULT '',
      telephone TEXT NOT NULL DEFAULT '',
      ville TEXT NOT NULL DEFAULT '',
      launches INTEGER NOT NULL DEFAULT 0,
      ip_hash TEXT NOT NULL DEFAULT '',
      installed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      last_seen TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // Accès du staff par mot de passe seul : compteurs anti-essais (par connexion Internet et global),
  // et codes de réinitialisation à usage unique (stockés hachés, valables 10 minutes).
  await sql`
    CREATE TABLE IF NOT EXISTS staff_login_guard (
      key TEXT PRIMARY KEY,
      fails INTEGER NOT NULL DEFAULT 0,
      window_start TIMESTAMPTZ NOT NULL DEFAULT now(),
      locked_until TIMESTAMPTZ
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS staff_reset_codes (
      id SERIAL PRIMARY KEY,
      account_id INTEGER NOT NULL,
      code_hash TEXT NOT NULL,
      tries INTEGER NOT NULL DEFAULT 0,
      used BOOLEAN NOT NULL DEFAULT false,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // Code PIN oublié par un membre KOMYO : le membre fait une demande, le staff vérifie son identité puis
  // génère un code temporaire (haché, 24 h, 5 essais) qu'il lui envoie par WhatsApp.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_pin_resets (
      id SERIAL PRIMARY KEY,
      account_id INTEGER NOT NULL,
      telephone TEXT NOT NULL DEFAULT '',
      nom_indique TEXT NOT NULL DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'en_attente',
      code_hash TEXT NOT NULL DEFAULT '',
      code_expire TIMESTAMPTZ,
      tries INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS jardis_log (
      id SERIAL PRIMARY KEY,
      action TEXT NOT NULL,
      detail TEXT DEFAULT '',
      doc_id INTEGER REFERENCES jardis_documents(id) ON DELETE SET NULL,
      created_by INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // MYO : invitations d'amitié (suivre + devenir ami). Une ligne par invitation ; statut : en_attente, acceptee, refusee.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_myo (
      id SERIAL PRIMARY KEY,
      de_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      vers_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      statut TEXT NOT NULL DEFAULT 'en_attente',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      repondu_at TIMESTAMPTZ,
      UNIQUE (de_account, vers_account)
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_myo_vers_idx ON starvibe_myo (vers_account, statut)`;

  // S'abonner : suivre l'auteur d'une vidéo (un seul sens, annulable). Les règles d'âge sont celles de Myo : adultes avec adultes, mineurs avec mineurs.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_follows (
      follower INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      followed INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (follower, followed)
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_follows_followed_idx ON starvibe_follows (followed)`;

  // Blocage d'une personne (comme sur Facebook) : plus d'invitation dans aucun sens, plus de Kaba+, la personne disparaît des listes.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_blocks (
      blocker INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      blocked INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (blocker, blocked)
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_blocks_blocked_idx ON starvibe_blocks (blocked)`;

  // DISCUSSIONS : messages entre amis Myo (adultes pour l'instant). Un message = une ligne ; lu_at vide tant que le destinataire ne l'a pas ouvert.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_dm (
      id SERIAL PRIMARY KEY,
      de_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      vers_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      texte TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      lu_at TIMESTAMPTZ
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_dm_vers_idx ON starvibe_dm (vers_account, lu_at)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_dm_de_idx ON starvibe_dm (de_account, created_at)`;
  // Signalements d'une personne ou d'un message : l'extrait (derniers messages) n'est gardé que parce que la personne qui signale le demande.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_dm_signalements (
      id SERIAL PRIMARY KEY,
      de_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      contre_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      motif TEXT NOT NULL DEFAULT '',
      extrait TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_dm_sig_contre_idx ON starvibe_dm_signalements (contre_account, created_at)`;

  // KABA+ : partage de contact (Gmail ou WhatsApp) entre amis Myo adultes, uniquement avec l'accord de la personne
  await sql`ALTER TABLE starvibe_accounts ADD COLUMN IF NOT EXISTS contact_gmail TEXT NOT NULL DEFAULT ''`;
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_kaba (
      id SERIAL PRIMARY KEY,
      de_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      vers_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      statut TEXT NOT NULL DEFAULT 'en_attente',
      valeur TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      repondu_at TIMESTAMPTZ,
      vu_at TIMESTAMPTZ
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_kaba_vers_idx ON starvibe_kaba (vers_account, statut)`;

  // REGARDER ENSEMBLE : un ami Myo t'invite à regarder la même vidéo. Oui = la vidéo s'ouvre chez toi ; Non = rien ne se passe.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_regarder (
      id SERIAL PRIMARY KEY,
      de_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      vers_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      video_id INTEGER NOT NULL REFERENCES starvibe_videos(id) ON DELETE CASCADE,
      statut TEXT NOT NULL DEFAULT 'en_attente',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      repondu_at TIMESTAMPTZ
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_regarder_vers_idx ON starvibe_regarder (vers_account, statut)`;

  // ANNONCES : message qui défile chez tous les abonnés pendant une durée payée (2 semaines ou 1 mois)
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_pub (
      id SERIAL PRIMARY KEY,
      account_id INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      texte TEXT NOT NULL,
      lien TEXT NOT NULL DEFAULT '',
      categorie TEXT NOT NULL DEFAULT 'autre',
      plan TEXT NOT NULL,
      jours INTEGER NOT NULL,
      montant_attendu INTEGER NOT NULL,
      montant_recu INTEGER,
      reference_transaction TEXT NOT NULL DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'en_attente_paiement',
      refus_motif TEXT NOT NULL DEFAULT '',
      started_at TIMESTAMPTZ,
      expires_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // VŒUX D'ANNIVERSAIRE KOMYO : un ami offre (500 FCFA) un message d'anniversaire à un ami. Une seule fois par personne et par anniversaire
  // (anniv_annee = année de l'anniversaire visé). L'audio (voix de Keydou) est fabriqué à la livraison et gardé dans la ligne.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_voeux (
      id SERIAL PRIMARY KEY,
      de_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      a_account INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      de_nom TEXT NOT NULL DEFAULT '',
      a_prenom TEXT NOT NULL DEFAULT '',
      message TEXT NOT NULL DEFAULT '',
      anniv_annee INTEGER NOT NULL,
      livraison_le DATE NOT NULL,
      montant_attendu INTEGER NOT NULL DEFAULT 500,
      montant_recu INTEGER,
      reference_transaction TEXT NOT NULL DEFAULT '',
      statut TEXT NOT NULL DEFAULT 'en_attente_paiement',
      audio_b64 TEXT NOT NULL DEFAULT '',
      audio_etat TEXT NOT NULL DEFAULT 'aucun',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      paye_le TIMESTAMPTZ,
      livre_le TIMESTAMPTZ,
      ouvert_le TIMESTAMPTZ
    )
  `;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS starvibe_voeux_unique_idx ON starvibe_voeux (de_account, a_account, anniv_annee) WHERE statut IN ('en_attente_paiement', 'paye', 'livre', 'ouvert')`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_voeux_dest_idx ON starvibe_voeux (a_account, statut)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_voeux_livraison_idx ON starvibe_voeux (livraison_le) WHERE statut = 'paye'`;
  // Rappels « C'est l'anniversaire de … demain » : un seul par personne, par ami et par anniversaire.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_voeux_rappels (
      de_account INTEGER NOT NULL,
      a_account INTEGER NOT NULL,
      anniv_annee INTEGER NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (de_account, a_account, anniv_annee)
    )
  `;

  // REÇUS de paiement envoyés par WhatsApp (un par paiement confirmé et par personne : payeur, bénéficiaire ou client).
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_recus (
      id SERIAL PRIMARY KEY,
      kind TEXT NOT NULL,
      ref_id INTEGER NOT NULL,
      role TEXT NOT NULL DEFAULT 'client',
      account_id INTEGER,
      telephone TEXT NOT NULL DEFAULT '',
      numero TEXT NOT NULL DEFAULT '',
      titre TEXT NOT NULL DEFAULT '',
      montant INTEGER NOT NULL DEFAULT 0,
      expire_le TIMESTAMPTZ,
      texte TEXT NOT NULL DEFAULT '',
      variables JSONB NOT NULL DEFAULT '[]'::jsonb,
      statut TEXT NOT NULL DEFAULT 'a_envoyer',
      erreur TEXT NOT NULL DEFAULT '',
      wa_message_id TEXT NOT NULL DEFAULT '',
      envoye_le TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (kind, ref_id, role)
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_recus_account_idx ON starvibe_recus (account_id, created_at DESC)`;

  // MESSAGERIE KOMYO : reçus, accusés de réception, ventes, factures hebdomadaires… (gratuite, dans l'application)
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_messages (
      id SERIAL PRIMARY KEY,
      account_id INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      kind TEXT NOT NULL DEFAULT 'info',
      titre TEXT NOT NULL DEFAULT '',
      texte TEXT NOT NULL DEFAULT '',
      lien TEXT NOT NULL DEFAULT '',
      lu BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_messages_account_idx ON starvibe_messages (account_id, id DESC)`;

  // KOMYO BUSINESS — BOUTIQUES : le vendeur reçoit l'argent directement du client (Mobile Money) ; KOMYO enregistre la vente,
  // envoie l'accusé de réception au client et la notification de vente au vendeur, et facture 500 FCFA CHAQUE semaine d'ouverture (avec ou sans vente ; la semaine d'ouverture est offerte).
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_boutiques (
      id SERIAL PRIMARY KEY,
      account_id INTEGER UNIQUE NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      nom TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      ville TEXT NOT NULL DEFAULT '',
      numero_paiement TEXT NOT NULL DEFAULT '',
      services JSONB NOT NULL DEFAULT '[]'::jsonb,
      statut TEXT NOT NULL DEFAULT 'active',
      pause_motif TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`ALTER TABLE starvibe_boutiques ADD COLUMN IF NOT EXISTS frais_curseur DATE`;   // lundi de la prochaine semaine à facturer
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_articles (
      id SERIAL PRIMARY KEY,
      boutique_id INTEGER NOT NULL REFERENCES starvibe_boutiques(id) ON DELETE CASCADE,
      titre TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      prix INTEGER NOT NULL,
      actif BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_commandes (
      id SERIAL PRIMARY KEY,
      boutique_id INTEGER NOT NULL REFERENCES starvibe_boutiques(id) ON DELETE CASCADE,
      client_account_id INTEGER NOT NULL REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      lignes JSONB NOT NULL DEFAULT '[]'::jsonb,
      total INTEGER NOT NULL,
      statut TEXT NOT NULL DEFAULT 'en_attente',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      declare_at TIMESTAMPTZ,
      paid_at TIMESTAMPTZ
    )
  `;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_commandes_boutique_idx ON starvibe_commandes (boutique_id, id DESC)`;
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_frais (
      id SERIAL PRIMARY KEY,
      boutique_id INTEGER NOT NULL REFERENCES starvibe_boutiques(id) ON DELETE CASCADE,
      semaine DATE NOT NULL,
      ventes_n INTEGER NOT NULL DEFAULT 0,
      ventes_total INTEGER NOT NULL DEFAULT 0,
      montant INTEGER NOT NULL DEFAULT 500,
      statut TEXT NOT NULL DEFAULT 'a_payer',
      declare_at TIMESTAMPTZ,
      paid_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      UNIQUE (boutique_id, semaine)
    )
  `;

  // RENOUVELLEMENT d'une boutique (règlement de la dette de frais) : le vendeur remplit une petite fiche, déclare son dépôt, l'équipe valide.
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_renouvellements (
      id SERIAL PRIMARY KEY,
      boutique_id INTEGER NOT NULL REFERENCES starvibe_boutiques(id) ON DELETE CASCADE,
      nom_prenom TEXT NOT NULL,
      activites TEXT NOT NULL,
      montant INTEGER NOT NULL,
      frais_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      statut TEXT NOT NULL DEFAULT 'a_payer',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      declare_at TIMESTAMPTZ,
      valide_at TIMESTAMPTZ
    )
  `;

  // ÉCLAT (le direct de KOMYO) : liste d'attente en attendant le vrai direct
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_eclat_attente (
      account_id INTEGER PRIMARY KEY REFERENCES starvibe_accounts(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `;

  // Parrainage KOMYO : code personnel de chaque membre, parrain de chaque nouveau compte, jours de connexion (un ami « compte » dès sa 2e journée de connexion),
  // et trace des messages de félicitations envoyés aux gagnants du classement mensuel (1er or, 2e argent, 3e bronze ; minimum 50 amis connectés).
  await sql`ALTER TABLE starvibe_accounts ADD COLUMN IF NOT EXISTS code_parrain TEXT`;
  await sql`ALTER TABLE starvibe_accounts ADD COLUMN IF NOT EXISTS parrain_id INTEGER`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS starvibe_accounts_code_parrain_idx ON starvibe_accounts (code_parrain) WHERE code_parrain IS NOT NULL`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_connexions (account_id INTEGER NOT NULL, jour DATE NOT NULL, PRIMARY KEY (account_id, jour))`;
  // Commerciaux de terrain et leurs rapports journaliers (lien personnel secret, sans mot de passe à retenir)
  await sql`CREATE TABLE IF NOT EXISTS starvibe_commerciaux (id SERIAL PRIMARY KEY, jeton TEXT UNIQUE NOT NULL, nom TEXT NOT NULL, prenom TEXT NOT NULL DEFAULT '', ville TEXT NOT NULL DEFAULT '', actif BOOLEAN NOT NULL DEFAULT true, cree_le TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`ALTER TABLE starvibe_commerciaux ADD COLUMN IF NOT EXISTS telephone TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE starvibe_commerciaux ADD COLUMN IF NOT EXISTS photo TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE starvibe_commerciaux ADD COLUMN IF NOT EXISTS photo_cle TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE starvibe_commerciaux ADD COLUMN IF NOT EXISTS libre BOOLEAN NOT NULL DEFAULT false`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS starvibe_commerciaux_tel ON starvibe_commerciaux (telephone) WHERE telephone <> ''`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_rapports_terrain (id SERIAL PRIMARY KEY, commercial_id INTEGER NOT NULL REFERENCES starvibe_commerciaux(id) ON DELETE CASCADE, jour DATE NOT NULL, ville TEXT NOT NULL DEFAULT '', zone TEXT NOT NULL DEFAULT '', abonnes INTEGER NOT NULL DEFAULT 0, comptes INTEGER NOT NULL DEFAULT 0, applis INTEGER NOT NULL DEFAULT 0, flyers INTEGER NOT NULL DEFAULT 0, commentaire TEXT NOT NULL DEFAULT '', envoye_le TIMESTAMPTZ NOT NULL DEFAULT now(), modifie_le TIMESTAMPTZ, UNIQUE (commercial_id, jour))`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_parrainage_gagnants (mois TEXT NOT NULL, rang INTEGER NOT NULL, account_id INTEGER NOT NULL, amis INTEGER NOT NULL DEFAULT 0, envoye_le TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (mois, rang))`;

  // Visites : un appareil compté une fois par jour (identifiant tiré au hasard par l'appareil, aucune adresse IP, aucun nom).
  await sql`
    CREATE TABLE IF NOT EXISTS starvibe_visites (
      jour DATE NOT NULL DEFAULT CURRENT_DATE,
      appareil TEXT NOT NULL,
      pages INTEGER NOT NULL DEFAULT 1,
      premiere TIMESTAMPTZ NOT NULL DEFAULT now(),
      derniere TIMESTAMPTZ NOT NULL DEFAULT now(),
      PRIMARY KEY (jour, appareil)
    )
  `;

  // Keydou Compagnon (assistant personnel, version testeurs) : rappels, conversation, ce que Keydou retient, consentement, notifications du téléphone.
  await sql`ALTER TABLE starvibe_subscriptions ADD COLUMN IF NOT EXISTS rappel_veille_at TIMESTAMPTZ`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_compagnon_profil (account_id INTEGER PRIMARY KEY, consentement_at TIMESTAMPTZ, consentement_version TEXT NOT NULL DEFAULT '', test BOOLEAN NOT NULL DEFAULT false, niveau_test TEXT NOT NULL DEFAULT 'essentiel', derniere_ouverture TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`ALTER TABLE starvibe_compagnon_profil ADD COLUMN IF NOT EXISTS app_installee_at TIMESTAMPTZ`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_compagnon_rappels (id SERIAL PRIMARY KEY, account_id INTEGER NOT NULL, titre TEXT NOT NULL, quand TIMESTAMPTZ NOT NULL, repetition TEXT NOT NULL DEFAULT '', avant_minutes INTEGER NOT NULL DEFAULT 0, avant_envoye BOOLEAN NOT NULL DEFAULT false, actif BOOLEAN NOT NULL DEFAULT true, envoye_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_compagnon_rappels_actif_idx ON starvibe_compagnon_rappels (actif, quand)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_compagnon_rappels_compte_idx ON starvibe_compagnon_rappels (account_id)`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_compagnon_messages (id SERIAL PRIMARY KEY, account_id INTEGER NOT NULL, role TEXT NOT NULL, texte TEXT NOT NULL, recherches INTEGER NOT NULL DEFAULT 0, tokens_in INTEGER NOT NULL DEFAULT 0, tokens_out INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_compagnon_messages_compte_idx ON starvibe_compagnon_messages (account_id, created_at)`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_compagnon_notes (id SERIAL PRIMARY KEY, account_id INTEGER NOT NULL, texte TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_compagnon_notes_compte_idx ON starvibe_compagnon_notes (account_id)`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_compagnon_push (id SERIAL PRIMARY KEY, account_id INTEGER NOT NULL, endpoint TEXT UNIQUE NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, label TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_compagnon_push_compte_idx ON starvibe_compagnon_push (account_id)`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_compagnon_images (id SERIAL PRIMARY KEY, account_id INTEGER NOT NULL, prompt TEXT NOT NULL, format TEXT NOT NULL DEFAULT 'carre', statut TEXT NOT NULL DEFAULT 'attente', mime TEXT NOT NULL DEFAULT '', data_b64 TEXT NOT NULL DEFAULT '', erreur TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), fini_at TIMESTAMPTZ)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_compagnon_images_compte_idx ON starvibe_compagnon_images (account_id, created_at)`;
  // Image payée avec un crédit acheté (et non avec le quota du mois)
  await sql`ALTER TABLE starvibe_compagnon_images ADD COLUMN IF NOT EXISTS credit BOOLEAN NOT NULL DEFAULT false`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_compagnon_voix (id SERIAL PRIMARY KEY, account_id INTEGER NOT NULL, message_id INTEGER NOT NULL, signes INTEGER NOT NULL DEFAULT 0, data_b64 TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), UNIQUE (account_id, message_id))`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_compagnon_voix_compte_idx ON starvibe_compagnon_voix (account_id, created_at)`;

  // Le Salon (appel vidéo en famille ou entre amis, via LiveKit) : salons, personnes invitées en test, entrées (pour le suivi des minutes).
  await sql`CREATE TABLE IF NOT EXISTS starvibe_salons (id SERIAL PRIMARY KEY, code TEXT NOT NULL UNIQUE, hote_id INTEGER NOT NULL, nom TEXT NOT NULL DEFAULT '', type TEXT NOT NULL DEFAULT 'famille', max_personnes INTEGER NOT NULL DEFAULT 4, duree_min INTEGER NOT NULL DEFAULT 20, famille BOOLEAN NOT NULL DEFAULT false, debut_at TIMESTAMPTZ NOT NULL DEFAULT now(), fin_at TIMESTAMPTZ NOT NULL, ferme_at TIMESTAMPTZ)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_salons_hote_idx ON starvibe_salons (hote_id, debut_at)`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_salon_acces (account_id INTEGER PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_salon_entrees (id SERIAL PRIMARY KEY, salon_id INTEGER NOT NULL, account_id INTEGER NOT NULL, minutes INTEGER NOT NULL DEFAULT 0, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_salon_entrees_salon_idx ON starvibe_salon_entrees (salon_id)`;
  // ÉCLAT : les directs (une salle vidéo par direct ; « vu_at » = dernier signe de vie de l'animateur)
  await sql`CREATE TABLE IF NOT EXISTS starvibe_eclat_directs (id SERIAL PRIMARY KEY, code TEXT NOT NULL UNIQUE, hote_id INTEGER NOT NULL, titre TEXT NOT NULL DEFAULT '', debut_at TIMESTAMPTZ NOT NULL DEFAULT now(), fin_at TIMESTAMPTZ NOT NULL, ferme_at TIMESTAMPTZ, vu_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_eclat_directs_hote_idx ON starvibe_eclat_directs (hote_id, debut_at)`;

  // Keydou pour les entreprises : espace entreprise (gérant, équipe, assistant des clients), savoir de l'entreprise, conversations des clients.
  await sql`CREATE TABLE IF NOT EXISTS starvibe_entreprises (id SERIAL PRIMARY KEY, nom TEXT NOT NULL, secteur TEXT NOT NULL DEFAULT '', gerant_id INTEGER NOT NULL UNIQUE, cle_publique TEXT NOT NULL UNIQUE, nom_assistant TEXT NOT NULL DEFAULT '', accueil TEXT NOT NULL DEFAULT '', ton TEXT NOT NULL DEFAULT 'chaleureux', consignes TEXT NOT NULL DEFAULT '', contact TEXT NOT NULL DEFAULT '', domaines TEXT NOT NULL DEFAULT '', couleur TEXT NOT NULL DEFAULT '#FF6B4A', retention_jours INTEGER NOT NULL DEFAULT 90, savoir_equipe BOOLEAN NOT NULL DEFAULT false, support_jusqu TIMESTAMPTZ, essai_utilise INTEGER NOT NULL DEFAULT 0, wa_demande BOOLEAN NOT NULL DEFAULT false, wa_phone_id TEXT NOT NULL DEFAULT '', wa_token_chiffre TEXT NOT NULL DEFAULT '', wa_actif BOOLEAN NOT NULL DEFAULT false, ferme BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_entreprise_membres (entreprise_id INTEGER NOT NULL, account_id INTEGER NOT NULL, role TEXT NOT NULL DEFAULT 'membre', statut TEXT NOT NULL DEFAULT 'invite', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), PRIMARY KEY (entreprise_id, account_id))`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_entreprise_membres_compte_idx ON starvibe_entreprise_membres (account_id, statut)`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_entreprise_savoir (id SERIAL PRIMARY KEY, entreprise_id INTEGER NOT NULL, type TEXT NOT NULL DEFAULT 'fiche', titre TEXT NOT NULL DEFAULT '', texte TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_entreprise_savoir_ent_idx ON starvibe_entreprise_savoir (entreprise_id)`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_entreprise_conv (id SERIAL PRIMARY KEY, entreprise_id INTEGER NOT NULL, canal TEXT NOT NULL DEFAULT 'site', visiteur TEXT NOT NULL DEFAULT '', ip TEXT NOT NULL DEFAULT '', role TEXT NOT NULL, texte TEXT NOT NULL, tokens_in INTEGER NOT NULL DEFAULT 0, tokens_cache INTEGER NOT NULL DEFAULT 0, tokens_out INTEGER NOT NULL DEFAULT 0, escalade BOOLEAN NOT NULL DEFAULT false, refuse BOOLEAN NOT NULL DEFAULT false, ext_id TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_entreprise_conv_ent_idx ON starvibe_entreprise_conv (entreprise_id, created_at)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_entreprise_conv_visiteur_idx ON starvibe_entreprise_conv (visiteur, created_at)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_entreprise_conv_ext_idx ON starvibe_entreprise_conv (ext_id) WHERE ext_id <> ''`;

  // Sarah sur WhatsApp (ligne du service à la clientèle) : un contact par numéro (empreinte + numéro chiffré pour le rappel par l'équipe), ses messages gardés 90 jours.
  await sql`CREATE TABLE IF NOT EXISTS starvibe_sarah_contacts (tel_hash TEXT PRIMARY KEY, tel_chiffre TEXT NOT NULL DEFAULT '', nom TEXT NOT NULL DEFAULT '', statut TEXT NOT NULL DEFAULT 'ia', motif TEXT NOT NULL DEFAULT '', pause_ia_jusqu TIMESTAMPTZ, a_repondre BOOLEAN NOT NULL DEFAULT false, nb_messages INTEGER NOT NULL DEFAULT 0, premier_contact TIMESTAMPTZ NOT NULL DEFAULT now(), dernier_message TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_sarah_msg (id SERIAL PRIMARY KEY, tel_hash TEXT NOT NULL, role TEXT NOT NULL, auteur TEXT NOT NULL DEFAULT 'sarah', texte TEXT NOT NULL, ext_id TEXT NOT NULL DEFAULT '', tokens_in INTEGER NOT NULL DEFAULT 0, tokens_out INTEGER NOT NULL DEFAULT 0, escalade BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_sarah_msg_tel_idx ON starvibe_sarah_msg (tel_hash, id)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_sarah_msg_ext_idx ON starvibe_sarah_msg (ext_id) WHERE ext_id <> ''`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_sarah_contacts_statut_idx ON starvibe_sarah_contacts (statut, dernier_message)`;
  // Demandes et commandes prises par Sarah (référence CMD-n, statut : recue → payee → livree, ou annulee) ; effacées après 90 jours comme les messages.
  await sql`CREATE TABLE IF NOT EXISTS starvibe_sarah_commandes (id SERIAL PRIMARY KEY, tel_hash TEXT NOT NULL, filiale TEXT NOT NULL DEFAULT '', resume TEXT NOT NULL DEFAULT '', statut TEXT NOT NULL DEFAULT 'recue', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), maj TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_sarah_commandes_idx ON starvibe_sarah_commandes (statut, id)`;
  // Envois à valider : documents du groupe ou devis proposés par Sarah ; rien ne part chez le client sans l'accord de l'équipe (statut : attente → envoye ou refuse).
  await sql`CREATE TABLE IF NOT EXISTS starvibe_sarah_envois (id SERIAL PRIMARY KEY, tel_hash TEXT NOT NULL, type TEXT NOT NULL DEFAULT 'document', cle TEXT NOT NULL DEFAULT '', objet TEXT NOT NULL DEFAULT '', texte TEXT NOT NULL DEFAULT '', statut TEXT NOT NULL DEFAULT 'attente', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), traite_at TIMESTAMPTZ)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_sarah_envois_idx ON starvibe_sarah_envois (statut, id)`;
  // Liste d'attente : un client qui a ACCEPTÉ d'être prévenu quand un produit ou service devient disponible (statut : attente → prevenu ou annule). Prévenu seulement par message modèle approuvé par Meta.
  await sql`CREATE TABLE IF NOT EXISTS starvibe_sarah_attente (id SERIAL PRIMARY KEY, tel_hash TEXT NOT NULL, produit TEXT NOT NULL DEFAULT '', statut TEXT NOT NULL DEFAULT 'attente', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), prevenu_at TIMESTAMPTZ)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_sarah_attente_idx ON starvibe_sarah_attente (statut, id)`;
  await sql`ALTER TABLE starvibe_sarah_commandes ADD COLUMN IF NOT EXISTS genre TEXT NOT NULL DEFAULT 'commande'`;   // 'commande' ou 'rdv' (rendez-vous à confirmer par l'équipe)
  // STAR CASA : agent désigné et montant confirmé (statuts : recue → agent → surplace → payee ; le SMS de dépôt est rapproché par le montant exact).
  await sql`ALTER TABLE starvibe_sarah_commandes ADD COLUMN IF NOT EXISTS agent TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE starvibe_sarah_commandes ADD COLUMN IF NOT EXISTS montant INTEGER NOT NULL DEFAULT 0`;
  // Paiement automatique par lecture du SMS de dépôt : numéro d'où le client dit avoir payé, moment où il l'a déclaré, commande payée sans intervention humaine.
  await sql`ALTER TABLE starvibe_sarah_commandes ADD COLUMN IF NOT EXISTS payeur_num TEXT NOT NULL DEFAULT ''`;
  await sql`ALTER TABLE starvibe_sarah_commandes ADD COLUMN IF NOT EXISTS paiement_declare_at TIMESTAMPTZ`;
  await sql`ALTER TABLE starvibe_sarah_commandes ADD COLUMN IF NOT EXISTS paye_auto BOOLEAN NOT NULL DEFAULT false`;
  await sql`ALTER TABLE starvibe_sarah_commandes ADD COLUMN IF NOT EXISTS montant_source TEXT NOT NULL DEFAULT ''`;
  // Dépôts Mobile Money lus dans les SMS du téléphone de réception (gardés 30 jours) : sert à ne jamais traiter deux fois le même SMS et à rapprocher un dépôt arrivé AVANT que le client déclare avoir payé.
  await sql`CREATE TABLE IF NOT EXISTS starvibe_sarah_depots (id SERIAL PRIMARY KEY, empreinte TEXT NOT NULL, montant INTEGER NOT NULL, numero TEXT NOT NULL DEFAULT '', message TEXT NOT NULL DEFAULT '', statut TEXT NOT NULL DEFAULT 'attente', commande_id INTEGER, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_sarah_depots_idx ON starvibe_sarah_depots (statut, id)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_sarah_depots_emp_idx ON starvibe_sarah_depots (empreinte, created_at)`;
  // STAR ACCUEIL · Visages (reconnaissance du personnel, liste des personnes interdites d'accès) : seuls des descripteurs (128 nombres) CHIFFRÉS sont gardés, jamais les photos du personnel ;
  // les vignettes de contrôle (visage non enregistré, correspondance possible) sont chiffrées et effacées après 7 jours ; les appareils (tablette d'accueil) ont un jeton propre, révocable.
  await sql`CREATE TABLE IF NOT EXISTS starvibe_visages_personnes (id SERIAL PRIMARY KEY, nom TEXT NOT NULL, poste TEXT NOT NULL DEFAULT '', actif BOOLEAN NOT NULL DEFAULT true, informe_le DATE, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_visages_desc (id SERIAL PRIMARY KEY, personne_id INTEGER NOT NULL, desc_chiffre TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_visages_desc_idx ON starvibe_visages_desc (personne_id)`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_visages_interdits (id SERIAL PRIMARY KEY, libelle TEXT NOT NULL, motif TEXT NOT NULL, decide_par TEXT NOT NULL DEFAULT '', actif BOOLEAN NOT NULL DEFAULT true, vignette_chiffre TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_visages_interdits_desc (id SERIAL PRIMARY KEY, interdit_id INTEGER NOT NULL, desc_chiffre TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_visages_interdits_desc_idx ON starvibe_visages_interdits_desc (interdit_id)`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_visages_appareils (id SERIAL PRIMARY KEY, nom TEXT NOT NULL, jeton_hash TEXT NOT NULL UNIQUE, sens TEXT NOT NULL DEFAULT 'entree', zone TEXT NOT NULL DEFAULT 'accueil', actif BOOLEAN NOT NULL DEFAULT true, derniere_vue TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_visages_journal (id SERIAL PRIMARY KEY, type TEXT NOT NULL, personne_id INTEGER, interdit_id INTEGER, appareil_id INTEGER, score REAL, statut TEXT NOT NULL DEFAULT 'ok', note TEXT NOT NULL DEFAULT '', vignette_chiffre TEXT NOT NULL DEFAULT '', par TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_visages_journal_idx ON starvibe_visages_journal (created_at)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_visages_journal_statut_idx ON starvibe_visages_journal (statut, id)`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_visages_journal_pers_idx ON starvibe_visages_journal (personne_id, id)`;
  // Photos envoyées à Sarah par la direction pour inscrire une personne : gardées chiffrées le temps que l'écran d'accueil les lise, puis EFFACÉES (3 jours au plus).
  await sql`CREATE TABLE IF NOT EXISTS starvibe_visages_file (id SERIAL PRIMARY KEY, genre TEXT NOT NULL DEFAULT 'personne', nom TEXT NOT NULL, poste TEXT NOT NULL DEFAULT '', motif TEXT NOT NULL DEFAULT '', force BOOLEAN NOT NULL DEFAULT false, empreinte TEXT NOT NULL DEFAULT '', image_chiffre TEXT NOT NULL DEFAULT '', statut TEXT NOT NULL DEFAULT 'attente', resultat TEXT NOT NULL DEFAULT '', created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE INDEX IF NOT EXISTS starvibe_visages_file_idx ON starvibe_visages_file (statut, id)`;
  // Publications du groupe (WhatsApp, TikTok, Facebook…) connues de Sarah, et catalogues/documents ajoutés par l'équipe depuis la console (avec ou sans prix).
  await sql`CREATE TABLE IF NOT EXISTS starvibe_sarah_publications (id SERIAL PRIMARY KEY, plateforme TEXT NOT NULL DEFAULT '', publie_le DATE NOT NULL DEFAULT CURRENT_DATE, titre TEXT NOT NULL DEFAULT '', texte TEXT NOT NULL DEFAULT '', lien TEXT NOT NULL DEFAULT '', avec_prix BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS starvibe_sarah_docs (cle TEXT PRIMARY KEY, titre TEXT NOT NULL DEFAULT '', fichier TEXT NOT NULL DEFAULT '', avec_prix BOOLEAN NOT NULL DEFAULT false, token TEXT NOT NULL, octets BYTEA NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())`;

  await sql`CREATE TABLE IF NOT EXISTS schema_meta (cle TEXT PRIMARY KEY, valeur TEXT NOT NULL, maj TIMESTAMPTZ NOT NULL DEFAULT now())`;
  await sql`INSERT INTO schema_meta (cle, valeur) VALUES ('ddl', ${empreinte}) ON CONFLICT (cle) DO UPDATE SET valeur = EXCLUDED.valeur, maj = now()`;
  initialized = true;
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json" },
  });
}
