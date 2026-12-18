import "@patternfly/patternfly/patternfly-addons.css";
import "@patternfly/react-core/dist/styles/base.css";
import "./styles/kc-admin.css";

import { useReducer, useEffect } from "react";
import { startColorSchemeManagement } from "./colorScheme";
import { KeycloakProvider } from "../shared/keycloak-ui-shared";
import { environment } from "./environment";
import { i18n } from "./i18n/i18n";
import { enFallback } from "./i18n/enFallback";
import { Root } from "./root/Root";
import { SessionExpirationWarningOverlay } from "../shared/SessionExpirationWarningOverlay";

function syncDocumentTitle() {
    // Follow the active UI language; "Account Management" is only the
    // English default when a locale has no translation yet.
    document.title = i18n.t("accountManagementTitle", { defaultValue: "Account Management" });
}

const prI18nInitialized = i18n.init().then(() => {
    // Fill the labels missing from the server's English bundle without
    // overriding any translation the server actually provides.
    i18n.addResourceBundle("en", "translation", enFallback, true, false);
    syncDocumentTitle();
    // Personal info switches the language by dispatching the window
    // "languageChanged" event (which calls i18n.changeLanguage); keep the
    // browser tab title in sync when i18next reports the new language.
    i18n.on("languageChanged", syncDocumentTitle);
});
startColorSchemeManagement();

export default function KcAccountUi() {
    const [isI18nInitialized, setI18nInitialized] = useReducer(() => true, false);

    useEffect(() => {
        prI18nInitialized.then(() => setI18nInitialized());
    }, []);

    if (!isI18nInitialized) {
        return null;
    }

    return (
        <KeycloakProvider environment={environment}>
            <Root />
            <SessionExpirationWarningOverlay warnUserSecondsBeforeAutoLogout={45} />
        </KeycloakProvider>
    );
}
