import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { FullLegalTerms, PrivacyPolicy, TermsOfService } from '../src/react';

const props = {
    appName: 'QwkSearch',
    contactEmail: 'support@qwksearch.com',
    lastRevisedDate: '2026-01-15',
    homeUrl: '/',
};

const headings = (root: ParentNode) =>
    Array.from(root.querySelectorAll('h2')).map((h) => h.textContent ?? '');
const clauses = (root: ParentNode) =>
    Array.from(root.querySelectorAll('p, li, h3')).map((el) => el.textContent ?? '');

describe('TermsOfService', () => {
    it('is titled and dated, and links to the Privacy Policy page', () => {
        render(<TermsOfService {...props} />);

        expect(
            screen.getByRole('heading', { level: 1, name: 'QwkSearch Terms of Service' }),
        ).toBeTruthy();
        expect(screen.getByText('Revised Date: 2026-01-15')).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href')).toBe('/privacy');
        expect(screen.getByRole('link', { name: 'Back to Home' }).getAttribute('href')).toBe('/');
    });

    it('honors a custom privacyUrl and leaves the home link out without homeUrl', () => {
        const { homeUrl: _omitted, ...withoutHome } = props;
        render(<TermsOfService {...withoutHome} privacyUrl="/legal/privacy-policy" />);

        expect(screen.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href')).toBe(
            '/legal/privacy-policy',
        );
        expect(screen.queryByRole('link', { name: 'Back to Home' })).toBeNull();
    });

    it('carries the agreement clauses and none of the data-collection ones', () => {
        const { container } = render(<TermsOfService {...props} />);

        expect(headings(container)).toEqual([
            '1. Introduction',
            '2. Changes to These Terms',
            '3. Artificial Intelligence Ethical Use Policy',
            '4. Account Creation and Access',
            '5. Use of Our Services',
            '6. Prompts, Outputs, and Materials',
            '15. Feedback',
            '16. Disclaimer of Warranties and Limitations of Liability',
            '17. Termination',
            '18. How to Contact Us',
        ]);
    });
});

describe('PrivacyPolicy', () => {
    it('is titled and dated, and links to the Terms of Service page', () => {
        render(<PrivacyPolicy {...props} />);

        expect(
            screen.getByRole('heading', { level: 1, name: 'QwkSearch Privacy Policy' }),
        ).toBeTruthy();
        expect(screen.getByText('Revised Date: 2026-01-15')).toBeTruthy();
        expect(screen.getByRole('link', { name: 'Terms of Service' }).getAttribute('href')).toBe('/terms');
    });

    it('honors a custom termsUrl', () => {
        render(<PrivacyPolicy {...props} termsUrl="/legal/terms-of-service" />);

        expect(screen.getByRole('link', { name: 'Terms of Service' }).getAttribute('href')).toBe(
            '/legal/terms-of-service',
        );
    });

    it('carries the data clauses under their original section numbers', () => {
        const { container } = render(<PrivacyPolicy {...props} />);

        expect(headings(container)).toEqual([
            '1. Introduction',
            '2. Changes to These Terms',
            '7. Privacy Policy',
            '8. Cookies and Other Tracking Technologies',
            '9. Disclosure of Your Information',
            '10. Social Features',
            '11. Third Party Websites and Links',
            "12. Children's Privacy",
            '13. Data Security and Retention',
            '14. California Residents',
            '18. How to Contact Us',
        ]);
    });
});

describe('the split', () => {
    it('loses no clause of the combined document and invents none', () => {
        const combined = render(<FullLegalTerms appName="QwkSearch" contactEmail="support@qwksearch.com" />);
        const combinedClauses = clauses(combined.container);
        const combinedHeadings = headings(combined.container);
        combined.unmount();

        const terms = render(<TermsOfService {...props} />);
        const privacy = render(<PrivacyPolicy {...props} />);
        const splitClauses = new Set([...clauses(terms.container), ...clauses(privacy.container)]);
        const splitHeadings = new Set([...headings(terms.container), ...headings(privacy.container)]);

        for (const clause of combinedClauses) expect(splitClauses.has(clause)).toBe(true);
        for (const heading of combinedHeadings) expect(splitHeadings.has(heading)).toBe(true);

        const combinedSet = new Set(combinedClauses);
        const crossLinks = [...splitClauses].filter((c) => !combinedSet.has(c) && !c.startsWith('Revised Date'));
        expect(crossLinks).toHaveLength(2);
    });
});
