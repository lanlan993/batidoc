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
2. `js/devis.js` : outils communs (`$`, `esc`, `eur`), éditeur de devis et factures.
3. `js/compte.js` : client Supabase, état global (`S` session, `E` entreprise, `AB` accès actif), navigation `route()`, inscription (entreprise ou particulier), `boot()`.
4. `js/documents.js` : devis et factures enregistrés en ligne, émission des factures.
5. `js/marches.js` : marchés (vignettes Tous / Publics / Privés), suivi, alertes, « Je suis intéressé », signalements.
6. `js/annonces.js` : page « Mes annonces » (particuliers et entreprises).
7. `js/dossiers.js` : dossiers de réponse.
8. `js/demarrage.js` : écoute de la connexion et premier affichage. Doit rester en dernier.

Styles dans `css/style.css`. Après une modification de CSS ou de JS, augmenter le numéro `?v=` dans `index.html` pour que les téléphones ne gardent pas l'ancienne version en cache.

## Tests (à lancer avant chaque envoi)
- `npm install` une fois, puis `npm test` : tests hors ligne (affichage, calcul des devis, TVA, navigation, menu mobile). Quelques secondes, sans Internet ni compte.
- `npm run test:complet` : en plus, parcours réels sur la base Supabase (dossier de réponse, annonce privée de bout en bout) avec des comptes jetables `test.batidoc.…@example.com`, supprimés à la fin par la fonction `supprimer_compte_test()` (refusée pour tout autre compte). Nécessite l'accès réseau à `mojkugqpxlkkirxkmxcx.supabase.co` et `cdn.jsdelivr.net`.
- Ajouter un test pour chaque nouvelle fonction ou correction.

## Ce qui est fait
- Accueil : présentation, fonctions, encart « Vous avez des travaux à faire ? » pour les particuliers, tarifs, adapté si connecté.
- Connexion par e-mail et mot de passe. Deux types de comptes : entreprise (essai de 5 jours) et particulier (gratuit, `user_metadata.type = 'particulier'`, aucune entreprise créée, accès seulement à « Mes annonces »). Google : bouton présent, PAS encore configuré dans Supabase.
- Inscription entreprise : recherche par nom via https://recherche-entreprises.api.gouv.fr (SIRET, adresse, forme juridique).
- « Mon espace » : fiche entreprise, devis et factures, catalogue, lignes libres, remise, acompte, TVA par territoire, aperçu, enregistrement en ligne, « Mes documents ».
- Facture émise : verrouillée (triggers `proteger_documents` et `proteger_lignes`). Le type `avoir` existe en base, pas l'écran.
- Marchés publics : import BOAMP par `importer_boamp(jours)`, pg_cron `importer-boamp` toutes les 6 heures (départements 971, 972, 973, 978). Classement par métier approximatif.
- Marchés privés (annonces) : publiées par des particuliers ou des entreprises, visibles seulement dans l'application par les entreprises ayant un accès actif. 30 jours maximum, 10 annonces en ligne par personne, aucune coordonnée de l'auteur dans l'annonce (trigger `marche_prive_regles`). Les entreprises cliquent « Je suis intéressé » et laissent leurs coordonnées (`marches_interets`) ; seul l'auteur les lit via `interets_mes_annonces()`. « Signaler » (`marches_signalements`) : 3 signalements masquent l'annonce. pg_cron `clore-annonces-privees` ferme les annonces expirées chaque jour.
- Dossier de réponse : « Répondre » crée le dossier et ses 15 pièces en une opération (`creer_dossier(entreprise, marche)`), cases, fichiers joints (bucket privé `dossiers`, 10 Mo, chemin `entreprise/dossier/…` vérifié par trigger), statut, notes, suppression, « Créer un devis BatiDoc ». Testé en ligne le 18/12/2026.

## Base de données (schéma `public`)
Tables : `entreprises`, `membres`, `abonnements`, `clients`, `chantiers`, `catalogue_base`, `catalogue_entreprise`, `documents`, `lignes_document`, `marches`, `alertes_marches`, `marches_suivis`, `marches_interets`, `marches_signalements`, `dossiers`, `dossier_pieces`.
Fonctions : `est_membre(uuid)`, `creer_entreprise(text)`, `acces_actif(uuid)`, `importer_boamp(int)`, `creer_dossier(uuid, uuid)`, `interets_mes_annonces()`, `supprimer_compte_test()`, triggers de protection.
Sécurité : RLS activée partout. Lancer `get_advisors` (sécurité) après chaque changement de schéma. Avertissements connus et voulus : `creer_entreprise`, `est_membre`, `interets_mes_annonces`, `supprimer_compte_test` sont SECURITY DEFINER appelables par les connectés (chacune filtre sur `auth.uid()`).

## Décisions prises
- Tarifs mensuels : Essentiel 29,99 €, Pro 49,99 €, Équipe 79,99 €. Limites de formule PAS encore appliquées.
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
1. Paiement des abonnements avec Stripe Billing (produits, essai de 5 jours, page de paiement, portail client, Edge Function pour les notifications Stripe qui met à jour `abonnements`). Clés de test d'abord. Appliquer les limites de formule.
2. Connexion Google (identifiants OAuth Google dans Supabase).
3. Alertes par e-mail (marchés et entreprises intéressées par une annonce), suivi des corrections d'avis BOAMP.
4. Avoirs, export PDF propre, mentions légales complètes, numérotation sans trou. Facturation électronique obligatoire à partir de septembre 2026 : à étudier.
5. Application mobile (Capacitor), comptes développeur Apple et Google Play. Règles de paiement des abonnements dans les applications.
6. Nom de domaine, mentions légales, confidentialité (RGPD, y compris les coordonnées échangées entre particuliers et entreprises), conditions d'utilisation, suppression de compte.

## Points d'attention
- Toujours rappeler de consulter l'avis officiel avant de répondre à un marché.
- Ne pas stocker de données personnelles de contact issues du BOAMP : seul le nom de l'acheteur est conservé.
- Ne jamais afficher les coordonnées d'un particulier aux entreprises.
