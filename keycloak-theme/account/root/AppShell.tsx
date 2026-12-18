/* eslint-disable */

// @ts-nocheck

import { PropsWithChildren, useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Header } from "./Header";
import { PageNav } from "./PageNav";

/**
 * Application shell in the spirit of shadcn-admin's "inset" layout:
 * a calm canvas, a floating navigation rail and a rounded content panel.
 */
export const AppShell = ({ children }: PropsWithChildren) => {
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [isMobileOpen, setIsMobileOpen] = useState(false);
    const { pathname } = useLocation();

    useEffect(() => {
        setIsMobileOpen(false);
    }, [pathname]);

    useEffect(() => {
        if (!isMobileOpen) return;
        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === "Escape") setIsMobileOpen(false);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [isMobileOpen]);

    const toggleSidebar = useCallback(() => {
        const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
        if (isDesktop) {
            setIsCollapsed(collapsed => !collapsed);
        } else {
            setIsMobileOpen(open => !open);
        }
    }, []);

    return (
        <div
            className={`kc-app${isCollapsed ? " kc-app--collapsed" : ""}${
                isMobileOpen ? " kc-app--drawer-open" : ""
            }`}
        >
            <aside
                id="kc-navigation"
                className={`kc-sidebar${isMobileOpen ? " kc-sidebar--open" : ""}`}
                aria-label="Account"
            >
                <PageNav onClose={() => setIsMobileOpen(false)} />
            </aside>

            {isMobileOpen && (
                <button
                    type="button"
                    className="kc-sidebar-scrim"
                    aria-label="Close navigation"
                    onClick={() => setIsMobileOpen(false)}
                />
            )}

            <div className="kc-app__main">
                <Header
                    onToggleSidebar={toggleSidebar}
                    sidebarExpanded={!isCollapsed && !isMobileOpen ? true : isMobileOpen}
                />
                <main id="kc-main" className="kc-main">
                    {children}
                </main>
            </div>
        </div>
    );
};
