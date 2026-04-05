"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, usePathname } from "next/navigation";
import {
  School, Menu, X, Home, Info, GraduationCap, Images, Calendar, Mail,
  Phone, MapPin, BookOpen, Newspaper, Users, DollarSign, Bell, Trophy,
  ChevronDown, Facebook, Instagram, Youtube, Twitter, Globe, ArrowUp
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api/client";

interface SchoolTheme {
  id: string;
  school_name: string;
  tagline: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  facebook_url: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  twitter_url: string | null;
}

interface WebsiteConfig {
  theme: SchoolTheme | null;
  pages: Array<{ page_slug: string; page_title: string }>;
}

const defaultTheme: SchoolTheme = {
  id: "",
  school_name: "School Name",
  tagline: "Excellence in Education",
  logo_url: null,
  primary_color: "#1e40af",
  secondary_color: "#64748b",
  accent_color: "#3b82f6",
  phone: null,
  email: null,
  address: null,
  facebook_url: null,
  instagram_url: null,
  youtube_url: null,
  twitter_url: null,
};

export default function SchoolWebsiteLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const pathname = usePathname();
  const schoolSlug = params.school_slug as string;
  const [config, setConfig] = useState<WebsiteConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [admissionsOpen, setAdmissionsOpen] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const theme = config?.theme || defaultTheme;

  useEffect(() => {
    async function fetchConfig() {
      try {
        const response = await api.get<WebsiteConfig>(`/public/school/${schoolSlug}`);
        setConfig(response);
      } catch (error) {
        console.error("Failed to fetch school config:", error);
      } finally {
        setLoading(false);
      }
    }
    if (schoolSlug) {
      fetchConfig();
    }
  }, [schoolSlug]);

  useEffect(() => {
    const handleScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setAdmissionsOpen(false);
  }, [pathname]);

  const isActive = (href: string) => {
    if (href === `/${schoolSlug}`) return pathname === `/${schoolSlug}`;
    return pathname.startsWith(href);
  };

  const navItems = [
    { href: `/${schoolSlug}`, label: "Home", icon: Home },
    { href: `/${schoolSlug}/about`, label: "About", icon: Info },
    { href: `/${schoolSlug}/faculty`, label: "Faculty", icon: Users },
    {
      label: "Admissions",
      icon: GraduationCap,
      dropdown: [
        { href: `/${schoolSlug}/admissions`, label: "Overview" },
        { href: `/${schoolSlug}/admissions/apply`, label: "Apply Now" },
        { href: `/${schoolSlug}/admissions/status`, label: "Check Status" },
        { href: `/${schoolSlug}/fee-structure`, label: "Fee Structure" },
      ],
    },
    { href: `/${schoolSlug}/news`, label: "News", icon: Newspaper },
    { href: `/${schoolSlug}/events`, label: "Events", icon: Calendar },
    { href: `/${schoolSlug}/gallery`, label: "Gallery", icon: Images },
    { href: `/${schoolSlug}/notice-board`, label: "Notices", icon: Bell },
    { href: `/${schoolSlug}/results`, label: "Results", icon: Trophy },
    { href: `/${schoolSlug}/contact`, label: "Contact", icon: Mail },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div
            className="animate-spin rounded-full h-14 w-14 border-4 border-t-transparent mx-auto mb-4"
            style={{ borderColor: "#1e40af", borderTopColor: "transparent" }}
          />
          <p className="text-gray-500 text-sm">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Bar */}
      <div className="hidden md:block text-white text-xs py-1.5" style={{ backgroundColor: theme.primary_color }}>
        <div className="container mx-auto px-4 flex items-center justify-between">
          <div className="flex items-center gap-6">
            {theme.phone && (
              <a href={`tel:${theme.phone}`} className="flex items-center gap-1 hover:opacity-80">
                <Phone className="h-3 w-3" />
                <span>{theme.phone}</span>
              </a>
            )}
            {theme.email && (
              <a href={`mailto:${theme.email}`} className="flex items-center gap-1 hover:opacity-80">
                <Mail className="h-3 w-3" />
                <span>{theme.email}</span>
              </a>
            )}
          </div>
          <div className="flex items-center gap-4">
            {theme.facebook_url && (
              <a href={theme.facebook_url} target="_blank" rel="noopener noreferrer" className="hover:opacity-80">
                <Facebook className="h-3.5 w-3.5" />
              </a>
            )}
            {theme.instagram_url && (
              <a href={theme.instagram_url} target="_blank" rel="noopener noreferrer" className="hover:opacity-80">
                <Instagram className="h-3.5 w-3.5" />
              </a>
            )}
            {theme.youtube_url && (
              <a href={theme.youtube_url} target="_blank" rel="noopener noreferrer" className="hover:opacity-80">
                <Youtube className="h-3.5 w-3.5" />
              </a>
            )}
            {theme.twitter_url && (
              <a href={theme.twitter_url} target="_blank" rel="noopener noreferrer" className="hover:opacity-80">
                <Twitter className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-50 bg-white shadow-md">
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link href={`/${schoolSlug}`} className="flex items-center space-x-3">
              {theme.logo_url ? (
                <img src={theme.logo_url} alt={theme.school_name} className="h-10 w-auto" />
              ) : (
                <div
                  className="h-10 w-10 rounded-lg flex items-center justify-center"
                  style={{ backgroundColor: theme.primary_color }}
                >
                  <School className="h-6 w-6 text-white" />
                </div>
              )}
              <div>
                <div className="font-bold text-lg leading-tight" style={{ color: theme.primary_color }}>
                  {theme.school_name}
                </div>
                {theme.tagline && (
                  <div className="text-xs text-gray-500 leading-tight hidden sm:block">{theme.tagline}</div>
                )}
              </div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center space-x-0.5">
              {navItems.map((item) =>
                item.dropdown ? (
                  <div key="admissions-dropdown" className="relative group">
                    <button
                      className={`flex items-center gap-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                        isActive(`/${schoolSlug}/admissions`) || isActive(`/${schoolSlug}/fee-structure`)
                          ? "text-blue-700 bg-blue-50"
                          : "text-gray-700 hover:bg-gray-100"
                      }`}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                      <ChevronDown className="h-3 w-3" />
                    </button>
                    <div className="absolute left-0 top-full mt-1 w-48 bg-white rounded-lg shadow-lg border opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                      {item.dropdown.map((sub) => (
                        <Link
                          key={sub.href}
                          href={sub.href}
                          className="block px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 first:rounded-t-lg last:rounded-b-lg"
                        >
                          {sub.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                ) : (
                  <Link
                    key={item.href}
                    href={item.href!}
                    className={`flex items-center gap-1 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      isActive(item.href!)
                        ? "text-blue-700 bg-blue-50"
                        : "text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    {item.label}
                  </Link>
                )
              )}
            </nav>

            {/* CTA Button */}
            <div className="hidden lg:flex items-center gap-2">
              <Link href={`/${schoolSlug}/admissions/status`}>
                <Button variant="outline" size="sm" className="text-xs">
                  Check Status
                </Button>
              </Link>
              <Link href={`/${schoolSlug}/admissions/apply`}>
                <Button size="sm" style={{ backgroundColor: theme.primary_color }}>
                  Apply Now
                </Button>
              </Link>
            </div>

            {/* Mobile Menu Toggle */}
            <button
              className="lg:hidden p-2 rounded-md hover:bg-gray-100"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t bg-white shadow-lg">
            <nav className="container mx-auto px-4 py-3 flex flex-col space-y-1">
              {navItems.map((item) =>
                item.dropdown ? (
                  <div key="admissions-mobile">
                    <button
                      className="w-full flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium hover:bg-gray-100"
                      onClick={() => setAdmissionsOpen(!admissionsOpen)}
                    >
                      <div className="flex items-center gap-2">
                        <item.icon className="h-4 w-4" />
                        {item.label}
                      </div>
                      <ChevronDown className={`h-4 w-4 transition-transform ${admissionsOpen ? "rotate-180" : ""}`} />
                    </button>
                    {admissionsOpen && (
                      <div className="ml-6 space-y-1">
                        {item.dropdown.map((sub) => (
                          <Link
                            key={sub.href}
                            href={sub.href}
                            className="block px-3 py-2 rounded-md text-sm text-gray-600 hover:bg-gray-100"
                          >
                            {sub.label}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <Link
                    key={item.href}
                    href={item.href!}
                    className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium ${
                      isActive(item.href!) ? "text-blue-700 bg-blue-50" : "text-gray-700 hover:bg-gray-100"
                    }`}
                  >
                    <item.icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                )
              )}
              <div className="flex gap-2 pt-2 border-t">
                <Link href={`/${schoolSlug}/admissions/status`} className="flex-1">
                  <Button variant="outline" className="w-full text-sm">Check Status</Button>
                </Link>
                <Link href={`/${schoolSlug}/admissions/apply`} className="flex-1">
                  <Button className="w-full text-sm" style={{ backgroundColor: theme.primary_color }}>Apply Now</Button>
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Footer */}
      <footer className="text-white" style={{ backgroundColor: "#111827" }}>
        <div className="container mx-auto px-4 py-14">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
            {/* Brand */}
            <div>
              <div className="flex items-center gap-3 mb-4">
                {theme.logo_url ? (
                  <img src={theme.logo_url} alt={theme.school_name} className="h-10 w-auto" />
                ) : (
                  <div
                    className="h-10 w-10 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: theme.primary_color }}
                  >
                    <School className="h-6 w-6 text-white" />
                  </div>
                )}
                <div>
                  <div className="font-bold text-lg">{theme.school_name}</div>
                  <div className="text-gray-400 text-xs">{theme.tagline}</div>
                </div>
              </div>
              <p className="text-gray-400 text-sm leading-relaxed mb-5">
                Committed to excellence in education, nurturing tomorrow's leaders today.
              </p>
              <div className="flex items-center gap-3">
                {theme.facebook_url && (
                  <a
                    href={theme.facebook_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 w-9 rounded-full bg-gray-800 hover:bg-blue-600 flex items-center justify-center transition-colors"
                  >
                    <Facebook className="h-4 w-4" />
                  </a>
                )}
                {theme.instagram_url && (
                  <a
                    href={theme.instagram_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 w-9 rounded-full bg-gray-800 hover:bg-pink-600 flex items-center justify-center transition-colors"
                  >
                    <Instagram className="h-4 w-4" />
                  </a>
                )}
                {theme.youtube_url && (
                  <a
                    href={theme.youtube_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 w-9 rounded-full bg-gray-800 hover:bg-red-600 flex items-center justify-center transition-colors"
                  >
                    <Youtube className="h-4 w-4" />
                  </a>
                )}
                {theme.twitter_url && (
                  <a
                    href={theme.twitter_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 w-9 rounded-full bg-gray-800 hover:bg-sky-500 flex items-center justify-center transition-colors"
                  >
                    <Twitter className="h-4 w-4" />
                  </a>
                )}
              </div>
            </div>

            {/* Quick Links */}
            <div>
              <h4 className="font-semibold text-base mb-4 border-b border-gray-700 pb-2">Quick Links</h4>
              <ul className="space-y-2.5 text-sm text-gray-400">
                {[
                  { href: `/${schoolSlug}/about`, label: "About Us" },
                  { href: `/${schoolSlug}/faculty`, label: "Faculty & Staff" },
                  { href: `/${schoolSlug}/admissions`, label: "Admissions" },
                  { href: `/${schoolSlug}/fee-structure`, label: "Fee Structure" },
                  { href: `/${schoolSlug}/gallery`, label: "Photo Gallery" },
                  { href: `/${schoolSlug}/events`, label: "Events" },
                  { href: `/${schoolSlug}/notice-board`, label: "Notice Board" },
                  { href: `/${schoolSlug}/results`, label: "Results" },
                ].map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="hover:text-white flex items-center gap-1.5 transition-colors">
                      <span className="w-1 h-1 rounded-full bg-gray-500" />
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Admissions */}
            <div>
              <h4 className="font-semibold text-base mb-4 border-b border-gray-700 pb-2">Admissions</h4>
              <ul className="space-y-2.5 text-sm text-gray-400">
                <li><Link href={`/${schoolSlug}/admissions/apply`} className="hover:text-white transition-colors">Apply Online</Link></li>
                <li><Link href={`/${schoolSlug}/admissions/status`} className="hover:text-white transition-colors">Check Status</Link></li>
                <li><Link href={`/${schoolSlug}/fee-structure`} className="hover:text-white transition-colors">Fee Structure</Link></li>
                <li><Link href={`/${schoolSlug}/news`} className="hover:text-white transition-colors">Latest News</Link></li>
                <li><Link href={`/${schoolSlug}/contact`} className="hover:text-white transition-colors">Contact Admissions</Link></li>
              </ul>
              <div className="mt-5">
                <Link href={`/${schoolSlug}/admissions/apply`}>
                  <Button size="sm" style={{ backgroundColor: theme.primary_color }} className="w-full">
                    Apply for Admission
                  </Button>
                </Link>
              </div>
            </div>

            {/* Contact Info */}
            <div>
              <h4 className="font-semibold text-base mb-4 border-b border-gray-700 pb-2">Contact Us</h4>
              <ul className="space-y-4 text-sm text-gray-400">
                {theme.address && (
                  <li className="flex items-start gap-3">
                    <MapPin className="h-4 w-4 mt-0.5 flex-shrink-0 text-gray-500" />
                    <span>{theme.address}</span>
                  </li>
                )}
                {theme.phone && (
                  <li className="flex items-center gap-3">
                    <Phone className="h-4 w-4 flex-shrink-0 text-gray-500" />
                    <a href={`tel:${theme.phone}`} className="hover:text-white transition-colors">{theme.phone}</a>
                  </li>
                )}
                {theme.email && (
                  <li className="flex items-center gap-3">
                    <Mail className="h-4 w-4 flex-shrink-0 text-gray-500" />
                    <a href={`mailto:${theme.email}`} className="hover:text-white transition-colors">{theme.email}</a>
                  </li>
                )}
                <li className="flex items-center gap-3">
                  <Globe className="h-4 w-4 flex-shrink-0 text-gray-500" />
                  <span>{schoolSlug}.kynexsis.com</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="border-t border-gray-800">
          <div className="container mx-auto px-4 py-4 flex flex-col sm:flex-row items-center justify-between text-xs text-gray-500 gap-2">
            <div>© {new Date().getFullYear()} {theme.school_name}. All rights reserved.</div>
            <div className="flex items-center gap-4">
              <Link href={`/${schoolSlug}/contact`} className="hover:text-gray-300">Privacy Policy</Link>
              <Link href={`/${schoolSlug}/contact`} className="hover:text-gray-300">Terms of Use</Link>
              <span className="text-gray-600">Powered by Kynex SIS</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Scroll to Top */}
      {showScrollTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          className="fixed bottom-6 right-6 h-10 w-10 rounded-full shadow-lg text-white flex items-center justify-center transition-all hover:scale-110 z-50"
          style={{ backgroundColor: theme.primary_color }}
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
