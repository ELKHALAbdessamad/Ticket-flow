# Configuration Google OAuth avec sélection de compte

## Objectif
Forcer l'affichage du sélecteur de comptes Google à chaque connexion.

## Configuration dans Keycloak Admin Console

1. Se connecter à Keycloak Admin Console : http://127.0.0.1:8180/admin
2. Sélectionner le realm `ticketflow`
3. Aller dans **Identity Providers**
4. Si le fournisseur Google existe déjà, cliquer dessus pour éditer
5. Si le fournisseur Google n'existe pas, cliquer **Add provider** → **Google**

### Paramètres à configurer :

**Onglet Settings :**
- **Alias** : `google`
- **Display name** : `Google`
- **Enabled** : ON
- **Store tokens** : OFF (optionnel)
- **Trust Email** : ON
- **First login flow** : `first broker login`

**Client ID et Client Secret :**
- Obtenir depuis Google Cloud Console : https://console.cloud.google.com/apis/credentials
- Créer un projet OAuth 2.0
- **Authorized redirect URIs** : `http://127.0.0.1:8180/realms/ticketflow/broker/google/endpoint`

**Onglet Advanced settings → Forward parameters :**
Ajouter le paramètre suivant dans la section **Forward parameters** ou **Additional OAuth parameters** :

```
prompt=select_account
```

OU configurer dans **Additional query parameters** :
```
prompt=select_account
```

### Alternative : Modifier directement dans la base Keycloak

Si l'interface ne permet pas d'ajouter ce paramètre facilement, on peut utiliser l'API Admin Keycloak :

```bash
# Obtenir le token admin
TOKEN=$(curl -s -X POST http://127.0.0.1:8180/realms/master/protocol/openid-connect/token \
  -H "Content-Type: application/x-www-form-urlencoded" \
  -d "username=admin" \
  -d "password=ADMIN_PASSWORD" \
  -d "grant_type=password" \
  -d "client_id=admin-cli" | jq -r '.access_token')

# Mettre à jour le provider Google
curl -X PUT http://127.0.0.1:8180/admin/realms/ticketflow/identity-provider/instances/google \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "alias": "google",
    "providerId": "google",
    "enabled": true,
    "trustEmail": true,
    "config": {
      "clientId": "VOTRE_CLIENT_ID",
      "clientSecret": "VOTRE_CLIENT_SECRET",
      "prompt": "select_account"
    }
  }'
```

### Vérification

1. Tester la connexion Google depuis TicketFlow
2. Vérifier que le sélecteur de comptes Google s'affiche systématiquement
3. Tester avec plusieurs comptes Google
4. Vérifier la déconnexion puis reconnexion

## Alternative dans le code Angular

Si la configuration Keycloak ne suffit pas, on peut forcer le paramètre côté client :

Dans `auth.service.ts` :
```typescript
async loginWithGoogle(): Promise<void> { 
  await this.keycloak.login({ 
    idpHint: 'google', 
    prompt: 'select_account',
    redirectUri: `${window.location.origin}/compte` 
  }); 
}
```

## Documentation Keycloak

- Identity Providers : https://www.keycloak.org/docs/latest/server_admin/#_identity_broker
- Google Identity Provider : https://www.keycloak.org/docs/latest/server_admin/#google

## Documentation Google OAuth

- Paramètres OAuth : https://developers.google.com/identity/protocols/oauth2/web-server#creatingclient
- Prompt parameter : https://developers.google.com/identity/protocols/oauth2/openid-connect#prompt
