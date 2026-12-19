# État de la finalisation TicketFlow

Branche locale : `integration/ticketflow-finalisation`. La matrice issue des 24 exigences du PDF figure dans `AUDIT_INITIAL.md`. La livraison de soutenance reste en cours de validation.

## Résultats observés

- Le build Angular de production s'est terminé avec le code 0. Le serveur local a répondu HTTP 200 sur l'accueil et sur la route du catalogue.
- Chrome Headless a ouvert le document TicketFlow. Les six tests Angular existants passent après ajout de la configuration HTTP au TestBed.
- Docker Compose a validé le manifeste complet. MySQL, Kafka, ZooKeeper, Mailpit et Keycloak ont démarré. MySQL et Keycloak ont atteint l'état healthy lors du contrôle Docker.
- Le build des services sous Docker a échoué pendant la résolution DNS de Maven Central. Les images de base Java 21 et Maven ont été téléchargées. Des JAR ont été produits localement. Discovery et Config Server ont répondu HTTP 200 à leurs endpoints de santé.
- Event Service a révélé un écart de schéma MySQL. Flyway a appliqué la nouvelle migration V2. Les anciens enregistrements sans propriétaire restent à attribuer à partir de données métier vérifiées.
- La première exécution Maven globale a échoué sur Event Service. Les relances ont identifié les identités de test manquantes puis l'absence de l'e-mail vérifié dans les JWT de test. La vérification Maven ciblée MCP et AI Assistant a ensuite réussi avec cinq tests MCP et quatre tests Assistant. Consulter les journaux Maven sous `target` pour les résultats détaillés.

## Travail intégré

- Le sprint 22 est le point de départ de la branche d'intégration. Il contient déjà l'historique Git de la branche d'Abdessamad.
- Les règles de propriété des événements et tarifs du Sprint 11 ont été reprises avec la structure du Sprint 22. Le dossier principal et les commits de la branche d'origine sont conservés.
- Le stash nommé `TicketFlow sauvegarde locale avant intégration sprint 22` conserve les 64 fichiers locaux non suivis. Les différences Booking et Payment qui ne sont pas reprises restent à comparer avec les tests métier avant réapplication.
- Le manifeste complet utilise un contexte Docker racine, et les configurations Compose, Gateway et Keycloak prévoient les URLs locales et internes. L'assistant dispose d'adaptateurs HTTP LLM, d'un client MCP et d'un contrôle d'accès aux conversations. La consultation des réservations depuis l'assistant passe par des routes Booking qui exigent un JWT et vérifient l'identité métier.

## Validation restante

- Terminer et vérifier le démarrage coordonné de tous les services. Reproduire le build Docker lorsque la résolution de Maven Central fonctionne côté conteneur.
- Vérifier la chaîne Keycloak, Gateway et services avec des comptes de test CUSTOMER, ORGANIZER et ADMIN. Tester les autres endpoints Booking, Payment, Ticket et Customer pour l'isolation par compte.
- Valider CRUD, concurrence d'inventaire, expiration, paiement, émission, notification et supervision sur de vraies données de test. Rejouer toutes les pages et actions sur desktop et mobile.
- Confirmer le protocole MCP à travers le Gateway et le réseau privé, le fournisseur LLM configuré, la restitution des données publiques et l'absence de données privées dans les requêtes au fournisseur.
- Le transport Telegram est reporté conformément au périmètre demandé. Les autres exigences restent à qualifier sur des preuves d'exécution.

## Démarrage de développement

Utiliser explicitement le manifeste complet `docker-compose.yml`, distinct de `compose.yaml`. Définir les paramètres locaux via l'environnement ou un fichier `.env` ignoré par Git. Le frontend utilise `127.0.0.1:4200`, le Gateway le port 8080, Keycloak le port 8180 et MySQL expose le port local configurable `MYSQL_PORT` (3307 par défaut).

```powershell
docker compose -f docker-compose.yml config --quiet
docker compose -f docker-compose.yml up -d --build
Set-Location ticketflow-frontend
npm.cmd ci
npm.cmd start -- --host 127.0.0.1 --port 4200
```

Le realm de développement contient le client frontend public avec PKCE et les rôles applicatifs. Créer les comptes de démonstration et attribuer les rôles privilégiés dans le realm local. Les lectures qui résolvent un profil à partir d'un e-mail exigent un e-mail vérifié. Pour vérifier le fournisseur réel, renseigner `LLM_API_KEY` et, si nécessaire, `LLM_PROVIDER`, `LLM_MODEL` et `LLM_API_URL` dans l'environnement local.

## Contrôles supplémentaires

- Les deux scénarios HTTP authentifiés d’Event Service passent. Les commits locaux sont b36b962 pour l’audit et les tests Angular et 6b36e2a pour le lot Event.
- Le catalogue public a répondu HTTP 200 depuis Angular, depuis le Gateway et directement depuis Event Service après correction de son adresse annoncée à Eureka. Customer Service et le realm OIDC ont répondu HTTP 200. Le Gateway a refusé l’accès anonyme à une route admin avec HTTP 401.
- Sept tests MCP et quatre tests Assistant passent. Ces tests ne remplacent pas un parcours complet avec un fournisseur LLM. Aucune clé LLM locale n’a été détectée.
- Maven Central se résout lors d’un contrôle dans un conteneur Docker. Une reconstruction séquentielle a produit l’image Discovery. Le démarrage des services restants n’a pas été validé.
