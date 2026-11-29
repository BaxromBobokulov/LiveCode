import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { useTranslation } from '../i18n/useTranslation'
import { useIsOwnCode } from '../store/playgroundStore'
import { pageTitle, SITE_URL } from './pageMeta'
import type { Route } from './routes'

/**
 * The browser tab's title, in the current language: "Discount · Problems · LiveCode" for an item,
 * "Problems · LiveCode" for a section, and the app's own title on /. Also points the canonical link at
 * this page's URL, so search engines index each page as itself and not as a copy of the home page.
 */
export function useDocumentTitle(route: Route) {
  const { locale } = useTranslation()
  const { pathname } = useLocation()
  const isOwnCode = useIsOwnCode()

  const title = pageTitle(route, locale, isOwnCode)

  useEffect(() => {
    document.title = title
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', SITE_URL + pathname)
  }, [title, pathname])
}
