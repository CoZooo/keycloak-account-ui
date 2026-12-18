/* eslint-disable */

// @ts-nocheck

import { isBundleKey, label, useEnvironment } from "../../shared/keycloak-ui-shared";
import {
    AngleDownIcon,
    AngleRightIcon,
    BuildingIcon,
    CertificateIcon,
    CubesIcon,
    DesktopIcon,
    FolderIcon,
    KeyIcon,
    LinkIcon,
    ListIcon,
    ShieldAltIcon,
    TimesIcon,
    UserIcon,
    UsersIcon
} from "../../shared/@patternfly/react-icons";
import { PropsWithChildren, Suspense, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { matchPath, useHref, useLinkClickHandler, useLocation } from "react-router-dom";

import fetchContentJson from "../content/fetchContent";
import type { TFuncKey } from "../i18n-type";
import type { AccountEnvironment, Feature } from "..";
import { getPersonalInfo } from "../api/methods";
import { usePromise } from "../utils/usePromise";

type RootMenuItem = {
    id?: string;
    label: TFuncKey;
    path: string;
    isVisible?: keyof Feature;
    modulePath?: string;
};

type MenuItemWithChildren = {
    label: TFuncKey;
    children: MenuItem[];
    isVisible?: keyof Feature;
};

export type MenuItem = RootMenuItem | MenuItemWithChildren;

type NavGroup = {
    id: string;
    label: string;
    items: MenuItem[];
};

/**
 * The account console menu is a flat list. shadcn-admin style navigation
 * groups related destinations under quiet section labels.
 */
function groupMenuItems(items: MenuItem[]): NavGroup[] {
    const groups: NavGroup[] = [
        { id: "overview", label: "navigationGroupOverview", items: [] },
        { id: "access", label: "navigationGroupAccess", items: [] },
        { id: "workspace", label: "navigationGroupWorkspace", items: [] }
    ];
    const workspace = new Set(["groups", "organizations", "resources"]);

    for (const item of items) {
        const group = workspace.has(item.label as string) ? groups[2] : groups[0];
        if (group.items.length === 0 && group.id === "overview") {
            group.items.push(item);
            continue;
        }
        // Everything after the first item and before the workspace group is
        // security / access related (account security, applications, credentials).
        if (workspace.has(item.label as string)) {
            groups[2].items.push(item);
        } else if ((item.label as string) === "personalInfo") {
            groups[0].items.push(item);
        } else {
            groups[1].items.push(item);
        }
    }

    return groups.filter(group => group.items.length > 0);
}

function translateLabel(
    t: (key: TFuncKey, options?: Record<string, unknown>) => string,
    label: TFuncKey
) {
    // The upstream English bundle ships `verifiableCredentialsTitle`; the
    // navigation entry asks for the shorter key, which falls back to the raw
    // key in upstream. Prefer the real translation when it exists.
    if (label === "verifiableCredentials" && t(label) === label) {
        return t("verifiableCredentialsTitle");
    }
    return t(label);
}

function iconFor(label: string) {
    switch (label) {
        case "personalInfo":
            return <ListIcon />;
        case "accountSecurity":
            return <ShieldAltIcon />;
        case "signingIn":
            return <KeyIcon />;
        case "deviceActivity":
            return <DesktopIcon />;
        case "linkedAccounts":
            return <LinkIcon />;
        case "applications":
            return <CubesIcon />;
        case "verifiableCredentials":
            return <CertificateIcon />;
        case "groups":
            return <UsersIcon />;
        case "organizations":
            return <BuildingIcon />;
        case "resources":
            return <FolderIcon />;
        default:
            return <AngleRightIcon />;
    }
}

function initialsFor(user: { firstName?: string; lastName?: string; username?: string }): string {
    const fromName = `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`;
    const raw = fromName || user.username?.slice(0, 2) || "ko";
    return raw.toUpperCase();
}

function getBrandTitle(
    t: (key: TFuncKey, options?: Record<string, unknown>) => string,
    referrerName: string | undefined,
    referrerUrl: string | undefined
): string {
    // Generic title used whenever there is no translated referring client
    // name (plain account console visits, unknown message bundle keys, …).
    const fallbackTitle = t("userCenter", { defaultValue: "用户中心" });
    if (!referrerName) return fallbackTitle;
    const text = label(t, referrerName, referrerUrl);
    // The referrer client name is often a message bundle key (for example
    // `${client_security-admin-console}`). `label()` strips the markers and
    // looks it up; when the active bundle has no entry we fall back to the
    // generic title instead of showing the raw key or an English product name.
    if (!text || (isBundleKey(referrerName) && text === referrerName.slice(2, -1))) {
        return fallbackTitle;
    }
    return text;
}

/**
 * The default brand mark is the PatternFly user icon. A deployment can replace
 * it with an image URL in two ways:
 *
 * 1. Admin Console → Realm settings → Localization: add a translation whose
 *    key is `accountUiBrandIconUrl` and whose value is the image URL. The entry
 *    is stored per realm and can be changed without rebuilding the theme.
 * 2. Theme property `brandIconUrl` (exposed on `window.kcContext.properties`) —
 *    set it through Keycloakify's `extraThemeProperties` or by appending it to
 *    `theme.properties` inside the jar.
 *
 * The realm-localized value wins when both are present. The image is rendered
 * as a CSS mask so it follows the foreground colour in light and dark schemes.
 */
const BRAND_ICON_MESSAGE_KEY = "accountUiBrandIconUrl" as unknown as TFuncKey;

function getConfiguredBrandIconUrl(
    t: (key: TFuncKey, options?: Record<string, unknown>) => string
): string | undefined {
    const localized = t(BRAND_ICON_MESSAGE_KEY, { defaultValue: "" });
    if (localized && localized !== BRAND_ICON_MESSAGE_KEY) return localized.trim();
    const configured: unknown = (window as any).kcContext?.properties?.brandIconUrl;
    return typeof configured === "string" && configured.trim() !== "" ? configured.trim() : undefined;
}

export const PageNav = ({ onClose }: { onClose?: () => void } = {}) => {
    const [menuItems, setMenuItems] = useState<MenuItem[]>();
    const [user, setUser] = useState<any>();
    const context = useEnvironment<AccountEnvironment>();
    const { environment } = context;
    const { t } = useTranslation();

    usePromise(signal => fetchContentJson({ signal, context }), setMenuItems);
    usePromise(
        signal =>
            getPersonalInfo({ signal, context }).catch(error => {
                // The navigation must never take the whole page down when profile
                // fetching fails; the user card simply stays hidden in that case.
                if (error?.name !== "AbortError") console.warn(error);
                return undefined;
            }),
        setUser
    );

    const visibleItems = useMemo(
        () =>
            menuItems?.filter(menuItem =>
                menuItem.isVisible ? environment.features[menuItem.isVisible] : true
            ),
        [menuItems, environment.features]
    );
    const groups = useMemo(() => (visibleItems ? groupMenuItems(visibleItems) : []), [visibleItems]);

    // The wordmark always links to the account console itself. Keycloak's
    // logoUrl can point at the referring client (the admin console when an
    // administrator opened "Manage account"), which regular users cannot use.
    const indexHref = useHref(new URL(environment.baseUrl).pathname);
    const brandTitle = getBrandTitle(t, environment.referrerName, environment.referrerUrl);
    const brandIconUrl = getConfiguredBrandIconUrl(t);

    const displayName = user
        ? [user.firstName, user.lastName].filter(Boolean).join(" ") || user.username
        : undefined;

    return (
        <nav className="kc-nav" aria-label={t("manageAccount")}>
            <div className="kc-brand">
                <a className="kc-brand__link" href={indexHref} aria-label={brandTitle}>
                    <span className="kc-brand__mark" aria-hidden="true">
                        {brandIconUrl ? (
                            <span
                                className="kc-brand__glyph"
                                style={{
                                    WebkitMaskImage: `url("${brandIconUrl}")`,
                                    maskImage: `url("${brandIconUrl}")`
                                }}
                            />
                        ) : (
                            <UserIcon />
                        )}
                    </span>
                    <span className="kc-brand__text">
                        <span className="kc-brand__title">{brandTitle}</span>
                    </span>
                </a>
                <button
                    type="button"
                    className="kc-iconbtn kc-sidebar__close"
                    onClick={onClose}
                    aria-label={t("closeNavigation", {
                        defaultValue: "Close navigation"
                    })}
                >
                    <TimesIcon />
                </button>
            </div>

            <div className="kc-nav__scroll">
                <Suspense fallback={null}>
                    {groups.map(group => (
                        <div className="kc-nav__group" key={group.id}>
                            <div className="kc-nav__group-label">
                                {t(group.label, {
                                    defaultValue:
                                        group.id === "overview"
                                            ? "Overview"
                                            : group.id === "access"
                                              ? "Security & access"
                                              : "Workspace"
                                })}
                            </div>
                            <ul className="kc-nav__list">
                                {group.items.map(menuItem => (
                                    <NavMenuItem key={menuItem.label as string} menuItem={menuItem} />
                                ))}
                            </ul>
                        </div>
                    ))}
                </Suspense>
            </div>

            <div className="kc-nav__footer">
                <div
                    className="kc-user"
                    title={displayName ? `${displayName} · ${user?.email ?? ""}` : undefined}
                >
                    <span className="kc-avatar" aria-hidden="true">
                        {user ? initialsFor(user) : "…"}
                    </span>
                    {user && (
                        <span className="kc-user__text">
                            <span className="kc-user__name">{displayName}</span>
                            <span className="kc-user__email">{user.email}</span>
                        </span>
                    )}
                </div>
            </div>
        </nav>
    );
};

type NavMenuItemProps = {
    menuItem: MenuItem;
};

function NavMenuItem({ menuItem }: NavMenuItemProps) {
    const { t } = useTranslation();
    const { environment } = useEnvironment<AccountEnvironment>();
    const { pathname } = useLocation();
    const isActive = useMemo(
        () => matchMenuItem(pathname, menuItem, environment.baseUrl),
        [pathname, menuItem, environment.baseUrl]
    );
    const [isExpanded, setIsExpanded] = useState(isActive);

    useEffect(() => {
        if (isActive) setIsExpanded(true);
    }, [isActive]);

    if ("path" in menuItem) {
        return (
            <NavLink path={menuItem.path} isActive={isActive} iconLabel={menuItem.label}>
                {translateLabel(t, menuItem.label)}
            </NavLink>
        );
    }

    return (
        <li
            className={`kc-nav__item kc-nav__item--group${
                isActive ? " kc-nav__item--section-active" : ""
            }`}
        >
            <button
                type="button"
                data-testid={menuItem.label}
                className={`kc-nav__link kc-nav__toggle${isActive ? " kc-nav__toggle--active" : ""}`}
                aria-expanded={isExpanded}
                aria-controls={`kc-nav-group-${menuItem.label}`}
                onClick={() => setIsExpanded(expanded => !expanded)}
            >
                <span className="kc-nav__icon" aria-hidden="true">
                    {iconFor(menuItem.label as string)}
                </span>
                <span className="kc-nav__label">{translateLabel(t, menuItem.label)}</span>
                <AngleDownIcon
                    className={`kc-nav__chevron${isExpanded ? " kc-nav__chevron--open" : ""}`}
                    aria-hidden="true"
                />
            </button>
            {isExpanded && (
                <ul className="kc-nav__sublist" id={`kc-nav-group-${menuItem.label}`}>
                    {menuItem.children
                        .filter(child =>
                            child.isVisible ? environment.features[child.isVisible] : true
                        )
                        .map(child => (
                            <NavMenuItem key={child.label as string} menuItem={child} />
                        ))}
                </ul>
            )}
        </li>
    );
}

function getFullUrl(path: string, baseUrl: string) {
    return `${new URL(baseUrl).pathname}${path}`;
}

function matchMenuItem(currentPath: string, menuItem: MenuItem, baseUrl: string): boolean {
    if ("path" in menuItem) {
        return !!matchPath(getFullUrl(menuItem.path, baseUrl), currentPath);
    }

    return menuItem.children.some(child => matchMenuItem(currentPath, child, baseUrl));
}

type NavLinkProps = {
    path: string;
    isActive: boolean;
    /** Translation key of the menu label, used to pick the matching icon. */
    iconLabel?: string;
};

export const NavLink = ({ path, isActive, iconLabel, children }: PropsWithChildren<NavLinkProps>) => {
    const { environment } = useEnvironment<AccountEnvironment>();
    const menuItemPath = getFullUrl(path, environment.baseUrl) + location.search;
    const href = useHref(menuItemPath);
    const handleClick = useLinkClickHandler(menuItemPath);

    const label = typeof children === "string" ? children : String(children);

    return (
        <li className="kc-nav__item">
            <a
                data-testid={path}
                href={href}
                className={`kc-nav__link${isActive ? " kc-nav__link--active" : ""}`}
                aria-current={isActive ? "page" : undefined}
                onClick={handleClick}
                title={label}
            >
                <span className="kc-nav__icon" aria-hidden="true">
                    {iconFor(iconLabel ?? path)}
                </span>
                <span className="kc-nav__label">{children}</span>
            </a>
        </li>
    );
};
