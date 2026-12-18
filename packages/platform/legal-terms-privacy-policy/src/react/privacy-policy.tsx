import type { ReactNode } from 'react';
import type { PrivacyPolicyProps } from '../index';
import {
    CaliforniaResidents,
    ChangesToTerms,
    ChildrensPrivacy,
    Contact,
    CookiesTracking,
    Disclosure,
    IntroductionPrivacy,
    PrivacyPolicyCollection,
    SecurityRetention,
    SocialFeatures,
    ThirdPartyLinks,
} from './sections';
import { legalTermsStyles } from './styles';

export type { PrivacyPolicyProps };

/**
 * The Privacy Policy page — Sections 1, 2, 7-14 and 18 of the combined document: what we collect, cookies, disclosure, children, security and retention, California rights.
 * Section numbers match the combined document, because clauses cite each other
 * by number. Cross-links to the Terms of Service page sit under the title.
 */
export function PrivacyPolicy({
    appName,
    contactEmail,
    lastRevisedDate,
    homeUrl,
    termsUrl = '/terms',
    className,
}: PrivacyPolicyProps): ReactNode {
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

            <h1>{appName} Privacy Policy</h1>
            <p>
                <strong>Revised Date: {lastRevisedDate}</strong>
            </p>
            <p>
                Our Terms of Service, which govern your use of the Services, are published separately: <a href={termsUrl}>Terms of Service</a>.
            </p>

            <IntroductionPrivacy appName={appName} />
            <ChangesToTerms />
            <PrivacyPolicyCollection />
            <CookiesTracking />
            <Disclosure />
            <SocialFeatures />
            <ThirdPartyLinks />
            <ChildrensPrivacy />
            <SecurityRetention contactEmail={contactEmail} />
            <CaliforniaResidents />
            <Contact contactEmail={contactEmail} />
        </main>
    );
}

export default PrivacyPolicy;
