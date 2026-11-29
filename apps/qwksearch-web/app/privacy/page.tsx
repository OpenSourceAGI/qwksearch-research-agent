import type { Metadata } from 'next';
import { PrivacyPolicy } from 'legal-terms-privacy-policy/react';
import { config } from '@/lib/config/site';

export const metadata: Metadata = {
    title: `${config.appName} Privacy Policy`,
    description: `Privacy Policy for ${config.appName}: what we collect, how we use and disclose it, cookies, retention and your rights`,
    alternates: { canonical: '/privacy' },
};

/**
 * The clauses live in the shared `legal-terms-privacy-policy` package, which
 * also publishes the combined document that Debate AI and the other sites
 * still use. This page is the Privacy Policy half of it, at its own URL.
 */
export default function PrivacyPage() {
    return (
        <PrivacyPolicy
            appName={config.appName}
            contactEmail={config.appEmail}
            lastRevisedDate={config.lastRevisedDate}
            homeUrl="/"
        />
    );
}
