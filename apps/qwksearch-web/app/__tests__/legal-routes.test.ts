import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import nextConfig from '../../next.config.mjs'
import { listFooterLinks } from '@/lib/config/site'

const appDir = resolve(__dirname, '..')

describe('legal routes', () => {
  it('serves Terms and Privacy as separate pages', () => {
    expect(existsSync(resolve(appDir, 'terms/page.tsx'))).toBe(true)
    expect(existsSync(resolve(appDir, 'privacy/page.tsx'))).toBe(true)
    expect(readFileSync(resolve(appDir, 'terms/page.tsx'), 'utf8')).toContain('<TermsOfService')
    expect(readFileSync(resolve(appDir, 'privacy/page.tsx'), 'utf8')).toContain('<PrivacyPolicy')
  })

  it('redirects the old combined URL to /privacy, permanently', async () => {
    const redirects = await nextConfig.redirects?.()

    expect(redirects).toContainEqual({
      source: '/legal/privacy',
      destination: '/privacy',
      permanent: true,
    })
  })

  it('keeps a redirecting page at the old URL for runtimes that skip next.config redirects', () => {
    const legacy = readFileSync(resolve(appDir, 'legal/privacy/page.tsx'), 'utf8')

    expect(legacy).toContain("permanentRedirect('/privacy')")
  })

  it('links the footer to the new pages, not the old one', () => {
    const urls = listFooterLinks.map((link) => link.url)

    expect(urls).toContain('/terms')
    expect(urls).toContain('/privacy')
    expect(urls).not.toContain('/legal/privacy')
  })
})
