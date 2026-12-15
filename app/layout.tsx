import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Tasker CRM',
  description: 'Registro de tiempo, ingresos, clientes y metas para freelancers y taskers.',
  generator: 'v0.app',
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
  // La extensión de modo foco sólo actúa en páginas con esta marca.
  other: { 'tasker-crm': 'focus' },
}

export const viewport: Viewport = {
  colorScheme: 'dark light',
  themeColor: '#1b1a2e',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" data-theme="dark" suppressHydrationWarning>
      <head>
        {/* El tema se elige antes de pintar, para que no parpadee: oscuro (noche) por defecto, claro si lo elegiste. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('tasker-theme')==='light')document.documentElement.dataset.theme='light'}catch(e){}" }} />
      </head>
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
