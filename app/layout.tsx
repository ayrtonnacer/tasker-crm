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
  colorScheme: 'light dark',
  themeColor: '#ffffff',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" data-theme="light" suppressHydrationWarning>
      <head>
        {/* El tema se elige antes de pintar, para que no parpadee: claro (fondo blanco) por defecto, oscuro si lo elegiste. */}
        <script dangerouslySetInnerHTML={{ __html: "try{if(localStorage.getItem('tasker-theme')==='dark')document.documentElement.dataset.theme='dark';var a=localStorage.getItem('tasker-accent');if(a)document.documentElement.dataset.accent=a}catch(e){}" }} />
      </head>
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
