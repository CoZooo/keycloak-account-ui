/* eslint-disable */

// @ts-nocheck

import { label, useEnvironment } from "../../shared/keycloak-ui-shared";
import { BarsIcon, ExternalLinkAltIcon } from "../../shared/@patternfly/react-icons";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { matchPath, useLocation } from "react-router-dom";

import { AccountEnvironment } from "..";
import fetchContentJson from "../content/fetchContent";
import type { TFuncKey } from "../i18n-type";
import type { MenuItem } from "./PageNav";
import { usePromise } from "../utils/usePromise";

type HeaderProps = {
    onToggleSidebar: () => void;
    sidebarExpanded: boolean;
};

/**
 * The account console access token is lightweight — it carries neither realm
 * roles nor the scopes needed for the Admin REST API — so administrator rights
 * cannot be read from it. To decide whether "Go to admin console" may be
 * offered, a silent SSO authorization is performed for the Admin Console
 * client (`security-admin-console`), and the resulting token is checked
 * against `GET /admin/serverinfo`. That endpoint is guarded by "the caller has
 * any realm admin role" (`AdminRoot` → `AdminPermissions.realms(...).isAdmin()`):
 * it answers 200 for every kind of realm administrator and 403 for everyone
 * else. Regular admins arrive from the Admin Console with `referrerUrl` set,
 * in which case the back link is shown and no probe is made.
 */
const ADMIN_CONSOLE_CLIENT_ID = "security-admin-console";
const ADMIN_PROBE_TIMEOUT_MS = 8000;

function toBase64Url(bytes: Uint8Array): string {
    let binary = "";
    bytes.forEach(byte => (binary += String.fromCharCode(byte)));
    return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function getAdminConsoleUrl(environment: AccountEnvironment): string {
    const base = environment.serverBaseUrl.replace(/\/+$/, "");
    return `${base}/admin/${encodeURIComponent(environment.realm)}/console/`;
}

async function getAdminConsoleAccessToken(environment: AccountEnvironment): Promise<string | undefined> {
    if (!window.crypto?.subtle) return undefined;

    const base = environment.serverBaseUrl.replace(/\/+$/, "");
    const realm = encodeURIComponent(environment.realm);
    const verifier = toBase64Url(window.crypto.getRandomValues(new Uint8Array(48)));
    const challenge = toBase64Url(
        new Uint8Array(await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)))
    );

    // `security-admin-console` may only redirect below `/admin/<realm>/console/*`.
    // A non-existent sub path is used for the probe, so the iframe only loads a
    // tiny 404 page instead of booting the whole Admin Console application.
    const redirectUri = `${getAdminConsoleUrl(environment)}kc-admin-probe`;
    const authUrl = new URL(`${base}/realms/${realm}/protocol/openid-connect/auth`);
    authUrl.searchParams.set("client_id", ADMIN_CONSOLE_CLIENT_ID);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", "openid");
    authUrl.searchParams.set("code_challenge", challenge);
    authUrl.searchParams.set("code_challenge_method", "S256");

    const iframe = document.createElement("iframe");
    iframe.setAttribute("aria-hidden", "true");
    iframe.tabIndex = -1;
    iframe.style.cssText = "position:absolute;width:0;height:0;border:0;visibility:hidden;";
    document.body.appendChild(iframe);

    try {
        const code = await new Promise<string | undefined>(resolve => {
            let settled = false;
            const finish = (value?: string) => {
                if (settled) return;
                settled = true;
                window.clearTimeout(timer);
                resolve(value);
            };
            const timer = window.setTimeout(() => finish(undefined), ADMIN_PROBE_TIMEOUT_MS);
            iframe.addEventListener("load", () => {
                try {
                    const landed = iframe.contentWindow?.location.href;
                    finish(landed ? (new URL(landed).searchParams.get("code") ?? undefined) : undefined);
                } catch {
                    finish(undefined);
                }
            });
            iframe.src = authUrl.toString();
        });
        if (!code) return undefined;

        const response = await fetch(`${base}/realms/${realm}/protocol/openid-connect/token`, {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: new URLSearchParams({
                grant_type: "authorization_code",
                client_id: ADMIN_CONSOLE_CLIENT_ID,
                code,
                redirect_uri: redirectUri,
                code_verifier: verifier
            })
        });
        if (!response.ok) return undefined;

        const data: { access_token?: string } = await response.json();
        return data.access_token;
    } catch {
        return undefined;
    } finally {
        iframe.remove();
    }
}

async function probeAdminConsoleAccess(environment: AccountEnvironment): Promise<boolean> {
    const token = await getAdminConsoleAccessToken(environment);
    if (!token) return false;

    const base = environment.serverBaseUrl.replace(/\/+$/, "");
    try {
        const response = await fetch(`${base}/admin/serverinfo`, {
            headers: { Accept: "application/json", Authorization: `Bearer ${token}` }
        });
        return response.ok;
    } catch {
        return false;
    }
}

const adminProbeCache = new Map<string, Promise<boolean>>();

function getAdminProbe(environment: AccountEnvironment): Promise<boolean> {
    const key = `${environment.serverBaseUrl}|${environment.realm}`;
    let probe = adminProbeCache.get(key);
    if (!probe) {
        probe = probeAdminConsoleAccess(environment);
        adminProbeCache.set(key, probe);
    }
    return probe;
}

function useCanAccessAdminConsole(): boolean {
    const { environment } = useEnvironment<AccountEnvironment>();
    const [canAccess, setCanAccess] = useState(false);

    useEffect(() => {
        if (environment.referrerUrl) return;
        let cancelled = false;

        getAdminProbe(environment)
            .then(allowed => {
                if (!cancelled && allowed) setCanAccess(true);
            })
            .catch(() => undefined);

        return () => {
            cancelled = true;
        };
    }, [environment]);

    return canAccess;
}

const AdminConsoleLink = () => {
    const { environment } = useEnvironment<AccountEnvironment>();
    const { t } = useTranslation();

    return (
        <a
            data-testid="admin-console-link"
            className="kc-referrer"
            href={getAdminConsoleUrl(environment)}
        >
            <span className="kc-referrer__label">
                {t("goToAdminConsole", { defaultValue: "前往管理面板" })}
            </span>
            <ExternalLinkAltIcon aria-hidden="true" />
        </a>
    );
};

const ReferrerLink = () => {
    const { environment } = useEnvironment<AccountEnvironment>();
    const { t } = useTranslation();

    return environment.referrerUrl ? (
        <a
            data-testid="referrer-link"
            className="kc-referrer"
            href={environment.referrerUrl.replace("_hash_", "#")}
        >
            <span className="kc-referrer__label">
                {t("backTo", {
                    app: label(t, environment.referrerName, environment.referrerUrl)
                })}
            </span>
            <ExternalLinkAltIcon aria-hidden="true" />
        </a>
    ) : null;
};

function findLabel(items: MenuItem[], pathname: string, baseUrl: string): TFuncKey | undefined {
    for (const item of items) {
        if ("path" in item) {
            const fullUrl = `${new URL(baseUrl).pathname}${item.path}`;
            if (matchPath(fullUrl, pathname)) return item.label;
        } else {
            const found = findLabel(item.children, pathname, baseUrl);
            if (found) return found;
        }
    }
    return undefined;
}

export const Header = ({ onToggleSidebar, sidebarExpanded }: HeaderProps) => {
    const { environment } = useEnvironment<AccountEnvironment>();
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const [menuItems, setMenuItems] = useState<MenuItem[]>();

    usePromise(signal => fetchContentJson({ signal, context: { environment } }), setMenuItems);

    const currentLabel = menuItems ? findLabel(menuItems, pathname, environment.baseUrl) : undefined;
    const canAccessAdminConsole = useCanAccessAdminConsole();
    const showAdminConsoleLink = !environment.referrerUrl && canAccessAdminConsole;

    return (
        <header data-testid="page-header" className="kc-topbar">
            <button
                type="button"
                className="kc-iconbtn kc-topbar__toggle"
                onClick={onToggleSidebar}
                aria-label={t("toggleNavigation", {
                    defaultValue: "Toggle navigation"
                })}
                aria-controls="kc-navigation"
                aria-expanded={sidebarExpanded}
            >
                <BarsIcon aria-hidden="true" />
            </button>

            <nav
                className="kc-topbar__crumbs"
                aria-label={t("breadcrumb", { defaultValue: "Breadcrumb" })}
            >
                {currentLabel && <span className="kc-topbar__current">{t(currentLabel)}</span>}
            </nav>

            <div className="kc-topbar__actions">
                <ReferrerLink />
                {showAdminConsoleLink && <AdminConsoleLink />}
            </div>
        </header>
    );
};
