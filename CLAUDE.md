# BatiDoc : contexte du projet

SaaS par abonnement pour les entreprises du bâtiment et des travaux publics en Guyane, Martinique, Guadeloupe et Saint-Martin. Devis et factures avec catalogue de prestations, marchés publics et privés par territoire, dossier de réponse guidé, annonces de travaux de particuliers. Langue de l'interface : français. L'utilisateur n'est pas développeur : expliquer simplement, par étapes courtes.

## Où ça se trouve
- Site en ligne : https://lanlan993.github.io/batidoc/ (GitHub Pages, branche `main`, racine). Une mise à jour poussée sur `main` est en ligne en 1 à 2 minutes.
- Dépôt GitHub : lanlan993/batidoc (public). L'application Claude GitHub est installée : pousser directement sur `main` avec git.
- Base de données : Supabase, projet `batidoc`, identifiant `mojkugqpxlkkirxkmxcx`, région eu-west-3 (Paris). URL : https://mojkugqpxlkkirxkmxcx.supabase.co
- La clé « publishable/anon » est dans `js/compte.js` (publique par conception). Ne jamais mettre de clé secrète (`service_role`, Stripe secrète) dans le site.

## Organisation des fichiers
Site statique, sans étape de construction. Scripts classiques (pas de modules) qui partagent des variables globales, chargés dans cet ordre par `index.html` :
1. `js/catalogue.js` : catalogue par défaut (121 prestations, 18 corps de métier), remplacé par `catalogue_base` une fois connecté.
2. `js/devis.js` : outils communs (`$`, `esc`, `eur`), éditeur de devis et factures. `sheet()` dessine l'aperçu AVEC les mentions obligatoires (entreprise : forme et capital, SIRET, RCS/RM, TVA intracommunautaire ; client et son adresse ; devis gratuit et validité, début et durée des travaux, conditions de paiement ; facture : échéance, date d'exécution des travaux, pas d'escompte, pénalités de retard (3 fois le taux d'intérêt légal) et indemnité de 40 € ; TVA 0 % : « non applicable, article 294 du CGI » en Guyane ; assurance décennale avec zone couverte). Les informations manquantes sont listées à l'écran (`#mq`, `#dv_mq`, variable `MQ`), jamais imprimées. `DATEDOC` = date du document ouvert.
3. `js/compte.js` : client Supabase, état global (`S` session, `E` entreprise, `AB` accès actif), navigation `route()`, inscription (entreprise ou particulier), `boot()`.
4. `js/accueil.js` : l'accueil (`#acc_pub` : problèmes résolus, fonctionnement, pour qui, tarifs) est le même pour tous. La FAQ a sa propre page (`#faq`, section `v-faq`, onglet « FAQ » du menu) : ne pas la remettre sur l'accueil (choix de l'utilisateur). Une fois connecté : bandeau personnel en haut (`#acc_band` : « Bonjour … », SANS bouton « Aller à mon espace » : le bouton de la grande présentation suffit, choix de l'utilisateur) et les tarifs sont masqués. Choix de l'utilisateur : AUCUNE formule ni abonnement sur l'accueil (seulement dans « Mon espace »). « Bien démarrer » (`#aide_c`, `bienDemarrer()`) est DANS ce bandeau de l'accueil (choix de l'utilisateur) : étapes cliquables (`data-es-go` ouvre l'onglet voulu de « Mon espace »), qui disparaissent une fois faites ; jamais de conseil sur la formule. Choix de l'utilisateur : pas de tableau de bord avec des chiffres sur l'accueil.
4 bis. `js/abonnement.js` : encart d'abonnement de « Mon espace » (`ABO`, `FO` formule, `niveauEquipe()`), boutons `data-payer` / `data-portail`, retour de paiement.
5. `js/documents.js` : devis, factures et avoirs enregistrés en ligne. Numérotation sans trou décidée par la base : devis numéroté au premier enregistrement (`prochain_numero_devis`), facture et avoir numérotés seulement à l'émission (`emettre_document`, bouton « Émettre ») ; en brouillon, numéro interne `BR-…` jamais affiché (« Facture (brouillon) »). `CUR` = document ouvert dans l'éditeur (id, type, numéro, facture d'origine). Champ N° en lecture seule. Dans le document affiché : « Facturer ce devis » (nouvelle facture en brouillon dans « Nouveau document ») et, pour une facture émise, « Faire un avoir » (copie à ajuster sur place, puis « Émettre l'avoir » ; total limité au reste de la facture). Factures et avoirs émis : ni modification, ni suppression, ni envoi d'un brouillon.
6. `js/marches.js` : marchés (vignettes Tous / Publics / Privés), suivi, alertes, « Je suis intéressé », signalements.
7. `js/annonces.js` : page « Mes annonces » (particuliers et entreprises).
8. `js/dossiers.js` : dossiers de réponse.
8 bis. `js/espace.js` : « Mon espace » rangé en 4 onglets (`#es_tabs`) : Nouveau document, Mes documents, Mon entreprise, Abonnement. Chaque bloc porte `data-es` ; `ongletEspace(k)` n'affiche que le bloc choisi (classe `es-off`), mémorisé pour la session. Choix de l'utilisateur : ne jamais tout afficher d'un coup. Dans « Mes documents », « Voir » affiche le document sur place (`#dv`, sans toucher au brouillon en cours de l'éditeur) ; « Modifier » modifie SUR PLACE, en restant dans l'onglet « Mes documents » (choix de l'utilisateur : ne pas renvoyer vers « Nouveau document ») : mode `EDIT` (bandeau `#ed`, bouton « ← Terminer » qui réaffiche le document mis à jour) ; le brouillon de « Nouveau document » est mis de côté puis remis. Facture émise : pas de bouton « Modifier ».
8 ter. `js/partage.js` : dans le document affiché de « Mes documents » : « Télécharger le PDF », « Envoyer par e-mail », « Envoyer par WhatsApp » (formules Pro et Équipe et essai, `niveauPro()` ; Essentiel : proposition de passer à Pro). PDF fabriqué dans le navigateur avec html2pdf.js 0.10.2 (jsDelivr, chargé au premier clic) à partir d'une copie `.pdf-s` de l'aperçu. Téléphone : menu de partage avec le PDF joint (`navigator.share`). Ordinateur : on demande l'adresse ou le numéro (gardés sur la fiche client), le PDF est téléchargé puis `mailto:` ou `wa.me` s'ouvre avec un message prêt (pièce jointe à ajouter à la main). `ouvrirLien()` est remplacée dans les tests.
8 quater. `js/rgpd.js` : carte « Mon compte et mes données » (`#cpt_e` dans l'onglet « Mon entreprise », `#cpt_p` dans « Mes annonces » pour les particuliers) : « Télécharger mes données » (fichier JSON de toutes les données du compte) et « Supprimer mon compte » (mot de passe + écrire SUPPRIMER, puis fonction serveur `supprimer-compte`).
9. `js/demarrage.js` : écoute de la connexion, premier affichage, retour de paiement. Doit rester en dernier.

Page à part `legal.html` : mentions légales (#mentions), politique de confidentialité (#confidentialite), conditions d'utilisation (#conditions), version du 19/12/2026 ; liens dans le pied de page ; case à cocher obligatoire à l'inscription (`#c_cgu`, version enregistrée dans `user_metadata.cgu`). L'utilisateur N'A PAS ENCORE DE SOCIÉTÉ (19/12/2026) : les mentions légales disent « projet en cours de création, aucune vente, paiements en mode test ». Reste à compléter l'e-mail de contact (repère `.a-completer`). AVANT le mode réel de Stripe : société créée (une micro-entreprise suffit), puis publier nom, adresse, SIRET, RCS/RM, directeur de publication et retirer la mention « Phase de test » des conditions. Si le texte change, changer la date de version et `CGU_VERSION` (js/compte.js).
Styles dans `css/style.css`. Fonctions serveur (Edge Functions Supabase) dans `supabase/functions/` : les redéployer avec l'outil Supabase après modification (le dépôt GitHub ne les met pas en ligne). Après une modification de CSS ou de JS, augmenter le numéro `?v=` dans `index.html` pour que les téléphones ne gardent pas l'ancienne version en cache.

## Tests (à lancer avant chaque envoi)
- `npm install` une fois, puis `npm test` : tests hors ligne (affichage, calcul des devis, TVA, navigation, menu mobile). Quelques secondes, sans Internet ni compte.
- `npm run test:complet` : en plus, parcours réels sur la base Supabase (dossier de réponse, annonce privée de bout en bout) avec des comptes jetables `test.batidoc.…@example.com`, supprimés à la fin par la fonction `supprimer_compte_test()` (refusée pour tout autre compte). Nécessite l'accès réseau à `mojkugqpxlkkirxkmxcx.supabase.co` et `cdn.jsdelivr.net`.
- Ajouter un test pour chaque nouvelle fonction ou correction.

## Ce qui est fait
- Accueil visiteur : problèmes résolus, comment ça marche, pour qui, tarifs ; FAQ sur une page à part, onglet « FAQ » (aucun chiffre ni témoignage inventé). Connecté : la présentation reste, avec un bandeau personnel en haut, sans tarifs ni formule ; abonnement dans « Mon espace » ; « Bien démarrer » dans le bandeau de l'accueil.
- Connexion par e-mail et mot de passe. Deux types de comptes : entreprise (essai de 5 jours) et particulier (gratuit, `user_metadata.type = 'particulier'`, aucune entreprise créée, accès seulement à « Mes annonces »). Google : bouton présent, PAS encore configuré dans Supabase.
- Inscription entreprise : recherche par nom via https://recherche-entreprises.api.gouv.fr (SIRET, adresse, forme juridique).
- « Mon espace » (4 onglets) : fiche entreprise, devis et factures, catalogue, lignes libres, remise, acompte, TVA par territoire, aperçu, enregistrement en ligne, « Mes documents ».
- Facture émise : verrouillée (triggers `proteger_documents` et `proteger_lignes`). Numérotation sans trou et avoirs : faits le 19/12/2026 (F-2026-001, A-2026-001…, par entreprise et par année, heure de la Martinique).
- Marchés publics : import BOAMP par `importer_boamp(jours)`, pg_cron `importer-boamp` toutes les 6 heures (départements 971, 972, 973, 978). Classement par métier approximatif.
- Marchés privés (annonces) : publiées par des particuliers ou des entreprises, visibles seulement dans l'application par les entreprises ayant un accès actif. 30 jours maximum, 10 annonces en ligne par personne, aucune coordonnée de l'auteur dans l'annonce (trigger `marche_prive_regles`). Les entreprises cliquent « Je suis intéressé » et laissent leurs coordonnées (`marches_interets`) ; seul l'auteur les lit via `interets_mes_annonces()`. « Signaler » (`marches_signalements`) : 3 signalements masquent l'annonce. pg_cron `clore-annonces-privees` ferme les annonces expirées chaque jour.
- Dossier de réponse : « Répondre » crée le dossier et ses 15 pièces en une opération (`creer_dossier(entreprise, marche)`), cases, fichiers joints (bucket privé `dossiers`, 10 Mo, chemin `entreprise/dossier/…` vérifié par trigger), statut, notes, suppression, « Créer un devis BatiDoc ». Testé en ligne le 18/12/2026.

## Paiement des abonnements (Stripe)
- Clé secrète Stripe : uniquement dans les secrets Supabase (`STRIPE_SECRET_KEY`, Edge Functions > Secrets). Jamais dans le site ni dans la conversation.
- `stripe-paiement` (JWT requis, propriétaire de l'entreprise seulement) : crée au besoin chez Stripe les 3 produits (clés de tarif `batidoc_essentiel_mensuel`, `batidoc_pro_mensuel`, `batidoc_equipe_mensuel`), l'adresse de notification et la configuration de l'espace client (métadonnée `batidoc=1`) ; renvoie l'URL de la page de paiement (Checkout, abonnement mensuel, jours d'essai restants conservés si plus de 48 h) ou de l'espace client.
- `stripe-webhook` (sans JWT) : ne fait pas confiance au contenu reçu ; relit l'événement et l'abonnement chez Stripe, puis met à jour `abonnements` (formule, statut, `periode_fin`, identifiants Stripe). Statuts : trialing → essai, active → actif, past_due/unpaid → impaye, canceled → annule.
- Version d'API Stripe figée : 2024-06-20.
- Limites de formule (dans la base) : Essentiel = 10 nouveaux documents par mois (`limites_documents`) ; marchés privés, « Je suis intéressé » et dossiers de réponse = formule Équipe (`niveau_equipe`) ; marchés publics visibles par tous les connectés. Aucun document sans accès actif. Impayé : accès maintenu 7 jours après `periode_fin`.
- Export PDF et envoi (Pro) : faits le 19/12/2026, contrôlés seulement dans le navigateur. Pas encore fait : nombre d'utilisateurs par formule (pas d'invitation de membres), TVA sur l'abonnement BatiDoc lui-même (prix saisis tels quels, à faire valider par un comptable).

## Base de données (schéma `public`)
Tables : `entreprises`, `membres`, `abonnements`, `clients`, `chantiers`, `catalogue_base`, `catalogue_entreprise`, `documents`, `lignes_document`, `marches`, `alertes_marches`, `marches_suivis`, `marches_interets`, `marches_signalements`, `dossiers`, `dossier_pieces`.
Colonnes ajoutées le 19/12/2026 : `entreprises.forme_capital`, `rcs`, `tva_intra`, `assurance_zone` ; `documents.periode_travaux`, `delai_paiement` (0 à 60 jours), `validite_jours` ; `clients.adresse` est remplie depuis le document.
Numérotation : table `compteurs` (sans policy, lue seulement par les fonctions), `documents.facture_origine` (avoir → facture), trigger `regles_numeros` (brouillon de facture/avoir = `BR-…` ; passage à émis seulement via `emettre_document`, sinon `emission_requise`). Suppression d'un compte : fonction serveur `supprimer-compte` (supprime le client Stripe, donc l'abonnement s'arrête tout de suite ; efface les fichiers du bucket `dossiers` ; puis appelle `supprimer_utilisateur(uuid)`, appelable SEULEMENT par service_role, qui lève le verrou des factures émises le temps de la transaction avec le réglage `batidoc.suppression_compte`). `supprimer_compte_test()` appelle la même fonction, seulement pour les comptes de test. pg_cron `purger-annonces-privees` (chaque dimanche) efface les annonces privées 12 mois après leur date limite.
Fonctions : `est_membre(uuid)`, `prochain_numero_devis(uuid)`, `emettre_document(uuid)`, `creer_entreprise(text)`, `acces_actif(uuid)`, `importer_boamp(int)`, `creer_dossier(uuid, uuid)`, `interets_mes_annonces()`, `supprimer_compte_test()`, `niveau_equipe(uuid)`, triggers de protection et `limites_documents`.
Sécurité : RLS activée partout. Lancer `get_advisors` (sécurité) après chaque changement de schéma. Avertissements connus et voulus : `creer_entreprise`, `est_membre`, `interets_mes_annonces`, `supprimer_compte_test`, `prochain_numero_devis`, `emettre_document` sont SECURITY DEFINER appelables par les connectés (chacune filtre sur `auth.uid()`).

## Décisions prises
- Tarifs mensuels : Essentiel 29,99 €, Pro 49,99 €, Équipe 79,99 €, payés par Stripe (frais environ 2,5 à 3 %).
- Essai gratuit : 5 jours, accès complet (niveau `equipe`). Après l'essai sans abonnement : accès coupé (`acces_actif`).
- Particuliers : compte gratuit, contact par « Je suis intéressé » (le téléphone du particulier n'est jamais affiché), annonce visible tout de suite avec signalement, 30 jours.
- TVA par défaut : 8,5 % Martinique et Guadeloupe, 0 % Guyane et Saint-Martin. À FAIRE VALIDER par un comptable.
- Style : tons sable et vert, titres en Fraunces, thème clair et sombre automatique, pensé d'abord pour téléphone.
- Les prix du catalogue sont des estimations.
- Aucun témoignage ni chiffre inventé sur le site.

## Réglages à rétablir avant le lancement
- Supabase, Authentication : « Confirm email » DÉSACTIVÉ pour les tests. À réactiver avec un SMTP personnalisé. Les tests de parcours devront alors être adaptés.
- Activer la protection contre les mots de passe compromis (Supabase, Authentication).

## À faire, dans l'ordre conseillé
1. Stripe en mode test : clé rangée, paiement test validé le 18/12/2026 (abonnement Équipe de l'utilisateur, essai jusqu'au 23/12). Avant le mode réel (clé `sk_live_…`, à remplacer dans les secrets Supabase) : faire valider la TVA de l'abonnement, construire l'invitation d'utilisateurs (formule Équipe). Les tests créent des clients Stripe de test : sans conséquence.
2. Connexion Google (identifiants OAuth Google dans Supabase).
3. Alertes par e-mail (marchés et entreprises intéressées par une annonce), suivi des corrections d'avis BOAMP.
4. Avoirs et numérotation sans trou : faits le 19/12/2026. Mentions des devis et factures : faites le 19/12/2026 (à faire relire par un comptable ; manquent encore la gestion des déchets de chantier sur les devis depuis 2021 et l'autoliquidation de TVA en sous-traitance). Facturation électronique obligatoire à partir de septembre 2026 : à étudier.
5. Application mobile (Capacitor), comptes développeur Apple et Google Play. Règles de paiement des abonnements dans les applications.
6. Nom de domaine. Pages légales, confidentialité, conditions et suppression de compte : faites le 19/12/2026 ; restent à compléter les informations de l'éditeur dans `legal.html` et à faire relire les textes (avocat ou juriste), en particulier le non-remboursement du mois en cours et le contrat de sous-traitance RGPD.

## Points d'attention
- Toujours rappeler de consulter l'avis officiel avant de répondre à un marché.
- Ne pas stocker de données personnelles de contact issues du BOAMP : seul le nom de l'acheteur est conservé.
- Ne jamais afficher les coordonnées d'un particulier aux entreprises.
