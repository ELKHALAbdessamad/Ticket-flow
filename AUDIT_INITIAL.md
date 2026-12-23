# Audit initial TicketFlow

Audit du 17 décembre 2026, avant intégration. Référence fonctionnelle : TicketFlow_CdC.pdf, 12 pages, figure d'architecture p. 7. Lors de cet audit, aucun parcours n'a été exécuté. Aucun statut PASS n'est attribué.

## Git et conservation des travaux

- Dépôt principal sur sprint-11-users-management, ac8ba47. Cinq commits propres à cette branche face au sprint 22.
- Le sprint 22, 965893c, apporte 53 commits côté distant, dont le frontend et les nouveaux services. Le dernier commit d'Abdessamad en est un ancêtre.
- Les trois commits propres à origin/main face au sprint 22 sont des commits de fusion. La simulation de fusion avec le HEAD courant révèle des conflits surtout dans Event Service et dans deux documents.
- Des fichiers locaux non suivis dans Booking et Payment recouvrent des chemins du sprint 22. Une partie diffère octet par octet. Conserver leur version intégrale et comparer avant de réappliquer les différences.
- git fetch --all a réussi. Les branches originales restent des références de comparaison.

## État technique constaté

| Composant | Checkout initial | Sprint 22, inspection Git |
|---|---|---|
| Discovery, Config, Gateway | Modules Maven présents | Présents, routes et configuration de conteneurs à vérifier |
| Customer | Module présent | Profil, sécurité et tests à éprouver |
| Event | Module présent, commits de sécurité et tarifs propres au checkout | Catalogue, référentiels, tarifs et tests présents. Fusion des garanties d'autorisation à vérifier |
| Booking | Fichiers suivis et ajouts locaux non suivis | Réservation, inventaire et transitions présents. Concurrence et expiration à tester |
| Payment | Répertoire local non suivi | Module de simulation et tests présents. Corrélation et remboursement à vérifier |
| Ticket, Notification | Absents des modules suivis | Modules et tests présents. Émission, duplication et envoi à éprouver |
| Admin | Absent | Module présent. Journal, supervision et référentiels à éprouver |
| Assistant, MCP | Absents | Deux modules, tests et interface conversationnelle présents. Isolation, transport, fournisseur LLM et données métier à éprouver |
| Angular | Absent | Routes publiques, compte, réservation, billets, console organisateur et console admin présentes. Rapports antérieurs indiquant la compilation bloquée à l'installation npm |
| Infrastructure | Compose dans infra | Deux manifestes racine aux périmètres différents. Le moteur 29.1.2 répond avec accès étendu. Aucun conteneur actif lors du contrôle |
| CI | Workflow suivi | Tests Java présents dans les douze modules. Aucun test E2E repéré au chemin conventionnel lors de l'inventaire |

## Matrice initiale

PARTIAL indique que le checkout initial ne couvre pas l'exigence et qu'un apport existe sur le sprint 22. NOT TESTED indique qu'une preuve d'exécution est nécessaire. Les références de fonctionnalité suivent le PDF.

| FR | Exigence | Statut initial | Vérification attendue |
|---|---|---|---|
| 001 | Catalogue public | PARTIAL | Pagination, publication, prix, état du stock |
| 002 | Recherche et filtres | PARTIAL | Combinaison texte, date, lieu, catégorie et prix |
| 003 | Fiche événement | PARTIAL | Détail public, tarifs et exclusion des brouillons |
| 004 | Gestion événementielle | PARTIAL | Cycle de vie, propriété et états incompatibles |
| 005 | Comptes et profil | PARTIAL | OIDC, édition et fermeture de compte |
| 006 | Rôles et permissions | NOT TESTED | Matrice API, propriété et rôle support prévu au PDF |
| 007 | Réservation | PARTIAL | Quantité, tarif, limite et disponibilité |
| 008 | Inventaire | NOT TESTED | Concurrence atomique, restitution à expiration |
| 009 | Paiement | PARTIAL | Simulation, contrôle du profil et callbacks |
| 010 | Confirmation | NOT TESTED | Transition unique et référence stable |
| 011 | Billets | PARTIAL | Émission, unicité et contrôle de statut |
| 012 | Annulation et remboursement | NOT TESTED | Politique, remboursement et transitions |
| 013 | Espace client | PARTIAL | Réservations, paiements et billets propres au client |
| 014 | Notifications | PARTIAL | Préférences, reprises et déduplication |
| 015 | Assistant événementiel | PARTIAL | Réponses fondées sur les données publiques |
| 016 | Assistant personnel après liaison Telegram | DEFERRED | Liaison Telegram reportée. Consultation privée via session web à valider |
| 017 | Liaison Telegram | DEFERRED | Code court, révocable et à usage unique |
| 018 | Limites agentiques | NOT TESTED | Outils de lecture, allowlist et identité métier |
| 019 | Échanges Telegram | DEFERRED | Webhook, déduplication et repli |
| 020 | Administration et audit | PARTIAL | Acteur, action, ressource, date et corrélation |
| 021 | Santé et support | PARTIAL | Dépendances et diagnostics sans secrets |
| 022 | Langue et accessibilité | NOT TESTED | Mobile, bureau, clavier et libellés |
| 023 | Rapports métier | PARTIAL | Indicateurs réels, horodatage et périmètre |
| 024 | Réinitialisation du contexte | NOT TESTED | Cycle de vie et effacement si mémoire activée |

## Ordre de finalisation

1. Préserver les fichiers locaux, intégrer le sprint 22 et reprendre explicitement les garanties de sécurité des commits divergents.
2. Qualifier les manifestes Compose, démarrer l'infrastructure puis compiler Java et Angular.
3. Vérifier les contrats entre Angular, Gateway et les services, puis les parcours métier par rôle.
4. Vérifier l'assistant web, le LLM et MCP avec contraintes d'identité et données réellement retournées.
5. Exécuter les tests unitaires, d'intégration et de bout en bout puis mettre à jour la matrice sur preuves observées.
