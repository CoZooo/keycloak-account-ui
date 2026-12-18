/* eslint-disable */

// The upstream English bundle does not ship the labels used by the
// verifiable-credentials screens (Keycloak 26.7.0). Bundling a partial
// English fallback keeps those screens readable; any translation supplied by
// the server (including for `en`) still wins because i18next merges backend
// resources over these defaults.

export const enFallback: Record<string, string> = {
    verifiableCredentials: "Verifiable Credentials",
    myVerifiableCredentials: "My verifiable credentials",
    credentialScopeName: "Credential",
    credentialCreatedDate: "Created",
    credentialUpdatedDate: "Updated",
    noVerifiableCredentials: "No verifiable credentials yet.",
    viewIssuedCredentials: "View issued credentials",
    issueToWallet: "Issue to wallet",
    actions: "Actions",
    credentialActions: "Credential actions",
    revokeVerifiableCredentialTitle: "Revoke verifiable credential",
    doRevoke: "Revoke",
    doCancel: "Cancel",
    deleteCredentialConfirm: "Are you sure you want to revoke {{credentialName}}?",
    credentialDeletedSuccess: "Credential successfully revoked.",
    credentialUserAttributesFor: "User attributes for {{credentialScopeName}}",
    credentialUserAttributes: "Credential user attributes",
    credentialAttributeName: "Attribute",
    credentialAttributeValue: "Value",
    issuedCredentials: "Issued credentials",
    issuedCredentialsIssuedAt: "Issued at",
    issuedCredentialsExpiresAt: "Expires at",
    issuedCredentialsWalletClient: "Wallet client",
    noIssuedCredentials: "No issued credentials.",
    revokeIssuedCredentialTitle: "Revoke issued credential",
    deleteIssuedCredentialConfirm: "Are you sure you want to revoke this issued credential?",
    issuedCredentialRevokeSuccess: "Issued credential successfully revoked.",
    issuedCredentialRevokeError: "Failed to revoke the issued credential.",
    userCenter: "User Center",
    goToAdminConsole: "Go to admin console",
    applicationName: "Application name",
    accountManagementTitle: "Account Management"
};
