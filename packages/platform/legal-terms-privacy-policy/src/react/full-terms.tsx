import type { ReactNode } from 'react';
import {
    AccountCreation,
    AiEthicalUse,
    ChangesToTerms,
    ChildrensPrivacy,
    CaliforniaResidents,
    Contact,
    CookiesTracking,
    Disclaimer,
    Disclosure,
    Feedback,
    IntroductionTerms,
    PrivacyPolicyCollection,
    PromptsOutputs,
    SecurityRetention,
    SocialFeatures,
    Termination,
    ThirdPartyLinks,
    UseOfServices,
} from './sections';

export interface FullLegalTermsProps {
    appName: string;
    contactEmail: string;
}

/**
 * The complete Terms of Service and Privacy Policy, which is the document these
 * sites have always published. Only the product name and contact address vary.
 * The clauses are defined in `./sections`, shared with the separate
 * {@link TermsOfService} and {@link PrivacyPolicy} pages.
 */
export function FullLegalTerms({ appName, contactEmail }: FullLegalTermsProps): ReactNode {
    return (
        <>
            <IntroductionTerms appName={appName} />
            <ChangesToTerms />
            <AiEthicalUse />
            <AccountCreation appName={appName} contactEmail={contactEmail} />
            <UseOfServices />
            <PromptsOutputs />
            <PrivacyPolicyCollection />
            <CookiesTracking />
            <Disclosure />
            <SocialFeatures />
            <ThirdPartyLinks />
            <ChildrensPrivacy />
            <SecurityRetention contactEmail={contactEmail} />
            <CaliforniaResidents />
            <Feedback />
            <Disclaimer appName={appName} />
            <Termination />
            <Contact contactEmail={contactEmail} />
        </>
    );
}
