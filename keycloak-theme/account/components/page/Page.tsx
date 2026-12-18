/* eslint-disable */

// @ts-nocheck

import { PropsWithChildren } from "react";

type PageProps = {
    title: string;
    description: string;
};

/**
 * Shared page frame. Keeps the original `page-heading` test id and the
 * title / description / content contract used by every account page.
 */
export const Page = ({ title, description, children }: PropsWithChildren<PageProps>) => {
    return (
        <div className="kc-page">
            <header className="kc-page__header">
                <div>
                    <h1 className="kc-page__title" data-testid="page-heading">
                        {title}
                    </h1>
                    {description && <p className="kc-page__description">{description}</p>}
                </div>
            </header>
            <div className="kc-page__content">{children}</div>
        </div>
    );
};
