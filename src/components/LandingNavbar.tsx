import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';

interface LandingNavbarProps {
  onPrimaryAction: () => void;
}

const NAV_ITEMS = [
  { label: 'Beranda', href: '#beranda' },
  { label: 'Pilar', href: '#pilar' },
  { label: 'Sorotan', href: '#sorotan' },
  { label: 'Keunggulan', href: '#keunggulan' },
  { label: 'Galeri', href: '#galeri' },
];

export function LandingNavbar({ onPrimaryAction }: LandingNavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 32);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-200 ${
        scrolled
          ? 'bg-white/95 backdrop-blur-md border-b border-black/10 text-[#0D0D0F]'
          : 'bg-transparent text-white border-b border-white/10'
      }`}
    >
      <div className="max-w-[1360px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand mark */}
        <a
          href="#beranda"
          className="font-display text-base sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0 flex items-center gap-2.5"
        >
          <span
            className="inline-block w-2.5 h-6 bg-[#C8102E] rounded-[2px] shrink-0"
            aria-hidden="true"
          />
          <span>SMK Telkom</span>
        </a>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav
          aria-label="Navigasi landing page"
          className={`hidden md:flex items-center gap-7 text-sm font-medium ${
            scrolled ? 'text-[#52525B]' : 'text-white/80'
          }`}
        >
          {NAV_ITEMS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors duration-150 after:content-[''] after:absolute after:left-0 after:bottom-0 after:w-0 after:h-[1.5px] after:bg-[#C8102E] hover:after:w-full after:transition-all after:duration-200 ${
                scrolled ? 'hover:text-[#0D0D0F]' : 'hover:text-white'
              }`}
            >
              {item.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onPrimaryAction}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-[#C8102E] hover:bg-[#A8091A] rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            Hubungi Kami
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className={`md:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border transition-colors ${
              scrolled
                ? 'border-black/15 text-[#0D0D0F] hover:bg-[#F5F5F6]'
                : 'border-white/25 text-white hover:bg-white/10'
            }`}
            aria-label={mobileOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="md:hidden bg-white text-[#0D0D0F] border-t border-black/10 px-6 py-5 space-y-4">
          <nav className="flex flex-col gap-3">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="py-2 text-base font-medium text-[#0D0D0F] hover:text-[#C8102E] transition-colors"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onPrimaryAction();
            }}
            className="w-full py-3 px-4 text-sm font-medium text-white bg-[#C8102E] hover:bg-[#A8091A] rounded-lg transition-colors"
          >
            Hubungi Kami
          </button>
        </div>
      )}
    </header>
  );
}
