import type { Metadata } from 'next';
import { TermsOfService } from 'legal-terms-privacy-policy/react';
import { config } from '@/lib/config/site';

export const metadata: Metadata = {
    title: `${config.appName} Terms of Service`,
    description: `Terms of Service for ${config.appName}: the agreement for using the Services, acceptable use of AI, accounts and liability`,
    alternates: { canonical: '/terms' },
};

/**
 * The clauses live in the shared `legal-terms-privacy-policy` package, which
 * also publishes the combined document that Debate AI and the other sites
 * still use. This page is the Terms of Service half of it, at its own URL.
 */
export default function TermsPage() {
    return (
        <TermsOfService
            appName={config.appName}
            contactEmail={config.appEmail}
            lastRevisedDate={config.lastRevisedDate}
            homeUrl="/"
        />
    );
}
