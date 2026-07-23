import type { Metadata } from 'next'
import './globals.css'
import { ThemeProvider } from '@/contexts/theme-provider'
import { persianFont, systemFont } from './fonts'
import { DesignSystemProvider } from '@/contexts/design-system-provider'
import { UnifiedNotificationProviderWrapper } from '@/components/layout/unified-notification-provider-wrapper'
import { AppShell } from '@/components/layout/app-shell'
import AuthSessionProvider from '@/components/auth/session-provider'
import { getSettings } from '@/lib/settings'
import { SettingsProvider } from '@/components/layout/settings-provider'
import { Toaster } from '@/components/ui/toaster'
import Script from 'next/script'
import { ChunkErrorHandler } from './chunk-error-handler'

// ✅ FIXED: Direct import - NotificationProviderWrapper has mounted check to prevent hydration mismatch
// The component itself handles SSR/client-side rendering differences

export const metadata: Metadata = {
  title: 'Gold Trading Platform',
  description:
    'A Next.js gold trading web application with RTL Persian support.',
  keywords: ['طلا', 'معاملات', 'سرمایه\u200cگذاری', 'gold', 'trading'],
  authors: [{ name: 'Gold Trading Platform' }],
  robots: 'index, follow',
  openGraph: {
    title: 'Gold Trading Platform',
    description:
      'A Next.js gold trading web application with RTL Persian support.',
    type: 'website',
    locale: 'fa_IR'
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-status-bar-style': 'default'
  }
}

export const viewport = {
  width: 'device-width',
  initialScale: 1
}

export default async function RootLayout({
  children
}: {
  children: React.ReactNode
}) {
  let s: Awaited<ReturnType<typeof getSettings>>
  try {
    s = await getSettings()
  } catch {
    // Never fail the whole app shell due to settings cache/DB issues.
    s = {
      publicSiteName: 'سامانه معاملات طلا',
      internalSiteName: 'سامانه معاملات طلا',
      customerDashboardSections: {
        overview: true,
        descriptions: true,
        products: true,
        pending: true,
        invoiceCard: true,
        transactionsLink: true,
        inventory: true
      }
    } as any
  }

  const title = (s as any)?.siteNameFa || (s as any)?.siteName || s.publicSiteName
  return (
    <html lang="fa" dir="rtl" suppressHydrationWarning>
      <head>
        <title>{title}</title>
        <meta property="og:title" content={title} />
        {/* DNS prefetch for external resources */}
        <link rel="dns-prefetch" href="//cdn.jsdelivr.net" />
        <link rel="dns-prefetch" href="//api.gold-trading.com" />
        {/* Preconnect to critical origins */}
        <link rel="preconnect" href="https://cdn.jsdelivr.net" />
        <link rel="preconnect" href="https://api.gold-trading.com" />
        {/* ✅ FIXED: Resource hints برای بهبود سرعت */}
        {process.env.NODE_ENV === 'production' && (
          <>
            <link rel="prefetch" href="/dashboard" />
            <link rel="prefetch" href="/trade" />
          </>
        )}
      </head>
      <body
        className={`${persianFont.variable} ${systemFont.variable} min-h-dvh font-sans antialiased`}
        suppressHydrationWarning
      >
        {/* ✅ FIXED: دارک مود به عنوان دیفالت - اجرای فوری قبل از hydration */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var t = localStorage.getItem('theme');
                  if (!t || (t !== 'dark' && t !== 'light')) {
                    t = 'dark';
                    localStorage.setItem('theme', 'dark');
                  }
                  var root = document.documentElement;
                  if (t === 'dark') {
                    root.classList.add('dark');
                    root.classList.remove('light');
                  } else {
                    root.classList.remove('dark');
                    root.classList.add('light');
                  }
                } catch(e) {
                  document.documentElement.classList.add('dark');
                }
              })();
            `
          }}
        />

        {/* ✅ CRITICAL: Self-heal stale webpack runtime/chunk mismatches before React mounts.
            This catches errors like: "Cannot read properties of undefined (reading 'call')".
            If triggered, it clears SW + Cache Storage once and reloads with a cache-buster.
            Using regular script tag instead of next/script to avoid webpack issues in dev.
        */}
        <script
          id="early-chunk-mismatch-guard"
          dangerouslySetInnerHTML={{
            __html: `
              (function () {
                try {
                  var KEY = '__early_chunk_guard_ran__';
                  var shouldHandle = function (msg) {
                    if (!msg) return false;
                    msg = String(msg);
                    return (
                      msg.indexOf("reading 'call'") !== -1 ||
                      msg.indexOf('ChunkLoadError') !== -1 ||
                      msg.indexOf('Loading chunk') !== -1 ||
                      msg.indexOf('Failed to fetch dynamically imported module') !== -1
                    );
                  };

                  var handle = function () {
                    try {
                      if (sessionStorage && sessionStorage.getItem(KEY)) return;
                      if (sessionStorage) sessionStorage.setItem(KEY, '1');
                    } catch (e) {
                      // If sessionStorage is blocked, still attempt recovery once.
                    }

                    var tasks = [];
                    try {
                      if ('serviceWorker' in navigator && navigator.serviceWorker.getRegistrations) {
                        tasks.push(
                          navigator.serviceWorker.getRegistrations().then(function (regs) {
                            return Promise.all(regs.map(function (r) {
                              try { return r.unregister(); } catch (e) { return false; }
                            }));
                          })
                        );
                      }
                    } catch (e) {}

                    try {
                      if (window.caches && caches.keys) {
                        tasks.push(
                          caches.keys().then(function (keys) {
                            return Promise.all(keys.map(function (k) { return caches.delete(k); }));
                          })
                        );
                      }
                    } catch (e) {}

                    Promise.all(tasks).finally(function () {
                      try {
                        var url = new URL(window.location.href);
                        url.searchParams.set('__r', String(Date.now()));
                        window.location.replace(url.toString());
                      } catch (e) {
                        window.location.reload();
                      }
                    });
                  };

                  window.addEventListener('error', function (ev) {
                    try {
                      var msg = (ev && (ev.message || (ev.error && ev.error.message))) || '';
                      if (shouldHandle(msg)) handle();
                    } catch (e) {}
                  });

                  window.addEventListener('unhandledrejection', function (ev) {
                    try {
                      var reason = ev && ev.reason;
                      var msg = (reason && (reason.message || reason)) || '';
                      if (shouldHandle(msg)) handle();
                    } catch (e) {}
                  });
                } catch (e) {
                  // never block app boot
                }
              })();
            `
          }}
        />
        {/* Font loading script - temporarily disabled */}
        {/* <Script
          id="font-loader"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `(${loadFonts.toString()})()`
          }}
        /> */}
        <AuthSessionProvider>
          <SettingsProvider initialSettings={s}>
            <DesignSystemProvider>
              <ThemeProvider>
                <UnifiedNotificationProviderWrapper>
                  <AppShell>
                    {/* apply branding */}
                    <div className="sr-only" aria-hidden>
                      {title}
                    </div>
                    <ChunkErrorHandler />
                    {children}
                  </AppShell>
                  <Toaster />
                </UnifiedNotificationProviderWrapper>
              </ThemeProvider>
            </DesignSystemProvider>
          </SettingsProvider>
        </AuthSessionProvider>

        {/* Service Worker Registration (prod only) */}
        {process.env.NODE_ENV === 'production' && (
          <Script
            id="sw-registration"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                if ('serviceWorker' in navigator && typeof window !== 'undefined') {
                  window.addEventListener('load', function() {
                    navigator.serviceWorker.register('/sw.js', { scope: '/' })
                      .then(function(registration) {
                        // Check for updates periodically
                        if (registration.update) {
                          setInterval(function() {
                            registration.update().catch(function() {
                              // Silently fail update check
                            });
                          }, 60000); // Check every minute
                        }
                      })
                      .catch(function(registrationError) {
                        // Silently fail - SW might not be needed in all cases
                      });
                  });
                  
                  // Handle Service Worker updates
                  if ('serviceWorker' in navigator) {
                    navigator.serviceWorker.addEventListener('controllerchange', function() {
                      // ✅ IMPORTANT: reload once when a new SW takes control.
                      // Without a reload, the current page may keep an old webpack runtime
                      // while new chunk manifests/assets are active, leading to errors like:
                      // "Cannot read properties of undefined (reading 'call')".
                      try {
                        var key = '__sw_controllerchange_reloaded__';
                        if (!sessionStorage.getItem(key)) {
                          sessionStorage.setItem(key, '1');
                          window.location.reload();
                        }
                      } catch (e) {
                        window.location.reload();
                      }
                    });
                  }
                }
              `
            }}
          />
        )}

        {/** Removed inline web-vitals script to avoid runtime import issues in dev */}
      </body>
    </html>
  )
}
