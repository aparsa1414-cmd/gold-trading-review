import { NextResponse } from 'next/server'
import { getSettings } from '@/lib/settings'

export async function GET() {
  try {
    const s = await getSettings()
    return NextResponse.json(
      {
        siteName: s.publicSiteName,
        siteNameFa: s.publicSiteName,
        logoUrl: s.logoUrl,
        headerLogoUrl: s.headerLogoUrl,
        loginBackgroundUrl: s.loginBackgroundUrl,
        colors: {
          primary: s.primaryColor ?? '#C5A552'
        }
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600'
        }
      }
    )
  } catch (error) {
    console.error('Theme API error:', error)
    return NextResponse.json(
      {
        siteName: 'سامانه معاملات طلا',
        siteNameFa: 'سامانه معاملات طلا',
        logoUrl: undefined,
        headerLogoUrl: undefined,
        loginBackgroundUrl: undefined,
        colors: {
          primary: '#C5A552'
        }
      },
      {
        headers: {
          'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600'
        }
      }
    )
  }
}
