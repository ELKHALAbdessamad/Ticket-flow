declare module 'keycloak-js' {
  interface KeycloakProfile { username?: string; [key: string]: unknown; }
  interface KeycloakInstance {
    token?: string;
    tokenParsed?: Record<string, any>;
    init(options: Record<string, unknown>): Promise<boolean>;
    login(options?: Record<string, unknown>): Promise<void>;
    register(options?: Record<string, unknown>): Promise<void>;
    logout(options?: Record<string, unknown>): Promise<void>;
    updateToken(minValidity: number): Promise<boolean>;
    loadUserProfile(): Promise<KeycloakProfile>;
  }
  const Keycloak: new (config: Record<string, string>) => KeycloakInstance;
  export { KeycloakInstance, KeycloakProfile };
  export default Keycloak;
}
