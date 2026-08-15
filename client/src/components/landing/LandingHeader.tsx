import { Link } from 'react-router-dom'
import { useAuth } from '../../lib/AuthProvider'
import { Logo } from './Logo'

const NAV_LINKS = [
  { href: '#about', label: 'About' },
  { href: '#kids-women', label: 'Classes' },
  { href: '#gallery', label: 'Gallery' },
  { href: '#why-us', label: 'Why Us' },
  { href: '#workshops', label: 'Workshops' },
]

export function LandingHeader() {
  const { isAuthenticated } = useAuth()

  return (
    <header className="sticky top-0 z-40 border-b border-brand-gold/20 bg-brand-navy/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-3">
        <Link to="/" className="flex items-center gap-2">
          <Logo className="h-10 w-10" />
          <span className="font-display text-lg font-bold tracking-wide text-brand-gold">
            Shivteerth Art
          </span>
        </Link>
        <nav className="hidden gap-6 text-sm font-medium tracking-wide text-white/90 md:flex">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="transition hover:text-brand-gold">
              {link.label}
            </a>
          ))}
        </nav>
        <Link
          to={isAuthenticated ? '/dashboard' : '/login'}
          className="rounded-full bg-brand-gold px-5 py-2 text-sm font-semibold whitespace-nowrap text-brand-navy transition hover:bg-brand-gold-light"
        >
          {isAuthenticated ? 'My Account' : 'Login'}
        </Link>
      </div>
    </header>
  )
}
