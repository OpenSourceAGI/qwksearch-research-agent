import type { ReactNode } from 'react';
import type { TermsOfServiceProps } from '../index';
import {
    AccountCreation,
    AiEthicalUse,
    ChangesToTerms,
    Contact,
    Disclaimer,
    Feedback,
    IntroductionTerms,
    PromptsOutputs,
    Termination,
    UseOfServices,
} from './sections';
import { legalTermsStyles } from './styles';

export type { TermsOfServiceProps };

/**
 * The Terms of Service page — Sections 1-6 and 15-18 of the combined document: the agreement, acceptable and ethical use of AI, accounts, prompts and outputs, warranties and termination.
 * Section numbers match the combined document, because clauses cite each other
 * by number. Cross-links to the Privacy Policy page sit under the title.
 */
export function TermsOfService({
    appName,
    contactEmail,
    lastRevisedDate,
    homeUrl,
    privacyUrl = '/privacy',
    className,
}: TermsOfServiceProps): ReactNode {
    return (
        <main className={className ? `legal-terms-page ${className}` : 'legal-terms-page'}>
            <style>{legalTermsStyles}</style>

            <div className="legal-terms-header">
                {homeUrl ? (
                    <a href={homeUrl} className="legal-terms-back">
                        Back to Home
                    </a>
                ) : (
                    <span />
                )}
            </div>

            <h1>{appName} Terms of Service</h1>
            <p>
                <strong>Revised Date: {lastRevisedDate}</strong>
            </p>
            <p>
                Our Privacy Policy, which describes how we collect, use and disclose your information, is published separately: <a href={privacyUrl}>Privacy Policy</a>.
            </p>

            <IntroductionTerms appName={appName} />
            <ChangesToTerms />
            <AiEthicalUse />
            <AccountCreation appName={appName} contactEmail={contactEmail} />
            <UseOfServices />
            <PromptsOutputs />
            <Feedback />
            <Disclaimer appName={appName} />
            <Termination />
            <Contact contactEmail={contactEmail} />
        </main>
    );
}

export default TermsOfService;
