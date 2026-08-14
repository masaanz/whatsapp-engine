import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { MessageSquare, Link as LinkIcon, Users, Zap, Shield, Image as ImageIcon } from 'lucide-react';

export function Landing() {
  const navigate = useNavigate();
  const [config, setConfig] = useState<any>({});
  const [packages, setPackages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Fetch SEO Config
    fetch('/api/app-config')
      .then(r => r.json())
      .then(data => {
        if (data.success && data.data) {
          setConfig(data.data);
          
          // Inject SEO Meta Tags dynamically
          if (data.data.SEO_TITLE) document.title = data.data.SEO_TITLE;
          
          const setMetaTag = (name: string, content: string) => {
            if (!content) return;
            let meta = document.querySelector(`meta[name="${name}"]`) || document.querySelector(`meta[property="${name}"]`);
            if (!meta) {
              meta = document.createElement('meta');
              if (name.startsWith('og:')) {
                meta.setAttribute('property', name);
              } else {
                meta.setAttribute('name', name);
              }
              document.head.appendChild(meta);
            }
            meta.setAttribute('content', content);
          };

          setMetaTag('description', data.data.SEO_DESCRIPTION);
          setMetaTag('keywords', data.data.SEO_KEYWORDS);
          setMetaTag('og:title', data.data.SEO_TITLE);
          setMetaTag('og:description', data.data.SEO_DESCRIPTION);
          if (data.data.SEO_OG_IMAGE) {
            setMetaTag('og:image', data.data.SEO_OG_IMAGE);
          }
          if (data.data.FAVICON_URL) {
            let link: any = document.querySelector("link[rel~='icon']");
            if (!link) {
              link = document.createElement('link');
              link.rel = 'icon';
              document.head.appendChild(link);
            }
            link.href = data.data.FAVICON_URL;
          }
        }
      });

    // Fetch Packages
    fetch('/api/public-packages')
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          setPackages(data.data);
        }
        setLoading(false);
      });
  }, []);

  const formatRupiah = (num: string) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(parseFloat(num));
  };

  return (
    <div className="min-h-screen bg-dark-bg text-white font-sans selection:bg-brand/30">
      {/* Navigation */}
      <nav className="border-b border-dark-border bg-dark-surface/50 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-3 cursor-pointer" onClick={() => window.scrollTo(0, 0)}>
              {config.LOGO_URL ? (
                <img src={config.LOGO_URL} alt="Logo" className="h-8 w-8 object-contain rounded" />
              ) : (
                <div className="bg-brand p-2 rounded-lg">
                  <MessageSquare className="h-5 w-5 text-white" />
                </div>
              )}
              <span className="font-bold text-xl tracking-tight">{config.APP_NAME || 'WA SaaS'}</span>
            </div>
            <div className="flex items-center space-x-4">
              <Button variant="outline" className="hidden sm:inline-flex" onClick={() => navigate('/login')}>Login</Button>
              <Button variant="primary" onClick={() => navigate('/register')}>Daftar Sekarang</Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-24 pb-32 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-brand/10 to-transparent"></div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative text-center">
          <h1 className="text-5xl md:text-6xl font-extrabold tracking-tight mb-6 leading-tight">
            Kirim Pesan WhatsApp <br className="hidden sm:block" />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand to-teal-400">Secara Otomatis</span>
          </h1>
          <p className="mt-4 text-xl text-gray-400 max-w-2xl mx-auto mb-10">
            Platform terbaik untuk manajemen notifikasi WhatsApp, campaign broadcast, dan integrasi API yang mudah untuk bisnis Anda.
          </p>
          <div className="flex flex-col sm:flex-row justify-center items-center space-y-4 sm:space-y-0 sm:space-x-4">
            <Button variant="primary" className="h-14 px-8 text-lg w-full sm:w-auto" onClick={() => navigate('/register')}>
              Mulai Gratis
            </Button>
            <Button variant="outline" className="h-14 px-8 text-lg w-full sm:w-auto bg-dark-surface/50 border-gray-700" onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}>
              Lihat Harga
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 bg-dark-surface/20 border-y border-dark-border">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight mb-4">Fitur Lengkap Untuk Kebutuhan Anda</h2>
            <p className="text-gray-400 max-w-2xl mx-auto">Kami menyediakan berbagai macam fitur yang dirancang khusus untuk memaksimalkan strategi komunikasi WhatsApp bisnis Anda.</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            <FeatureCard 
              icon={<Zap className="h-6 w-6 text-brand" />}
              title="Notifikasi Otomatis"
              description="Integrasikan sistem Anda dengan mudah. Kirim notifikasi transaksi, pengingat, dan pesan otomatis lainnya secara instan."
            />
            <FeatureCard 
              icon={<LinkIcon className="h-6 w-6 text-brand" />}
              title="Multi-Device Management"
              description="Hubungkan dan kelola banyak nomor WhatsApp sekaligus dalam satu dashboard yang tersentralisasi dan mudah digunakan."
            />
            <FeatureCard 
              icon={<Users className="h-6 w-6 text-brand" />}
              title="Manajemen Kontak Dinamis"
              description="Kelola ribuan kontak Anda dengan mudah. Tambahkan, perbarui, dan import kontak Anda secara massal dengan format CSV."
            />
            <FeatureCard 
              icon={<MessageSquare className="h-6 w-6 text-brand" />}
              title="Broadcast Campaign"
              description="Kirim pesan promosi ke banyak pelanggan sekaligus dengan jeda waktu yang bisa diatur untuk menghindari pemblokiran."
            />
            <FeatureCard 
              icon={<ImageIcon className="h-6 w-6 text-brand" />}
              title="Dukungan Media Lengkap"
              description="Tidak hanya teks! Kirim gambar, video, hingga dokumen secara langsung kepada pelanggan Anda."
            />
            <FeatureCard 
              icon={<Shield className="h-6 w-6 text-brand" />}
              title="API Developer-Friendly"
              description="Sistem API yang mudah dipahami dengan dukungan endpoint lengkap untuk integrasi dari platform mana saja."
            />
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-bold tracking-tight mb-4">Pilih Paket Terbaik Untuk Anda</h2>
            <p className="text-gray-400 max-w-2xl mx-auto">Tersedia berbagai pilihan paket yang dapat disesuaikan dengan skala dan kebutuhan bisnis Anda.</p>
          </div>

          {loading ? (
            <div className="text-center text-gray-400">Memuat paket harga...</div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto">
              {packages.map(pkg => (
                <div key={pkg.id} className="bg-dark-surface border border-dark-border rounded-2xl overflow-hidden shadow-xl hover:border-brand/50 transition-colors flex flex-col">
                  <div className="p-8 border-b border-dark-border">
                    <h3 className="text-xl font-bold mb-2">{pkg.name}</h3>
                    <div className="flex items-baseline mb-4">
                      <span className="text-4xl font-extrabold">{formatRupiah(pkg.priceMonthly)}</span>
                      <span className="text-gray-400 ml-2">/bulan</span>
                    </div>
                  </div>
                  <div className="p-8 flex-1 flex flex-col">
                    <ul className="space-y-4 mb-8 flex-1 text-sm text-gray-300">
                      <li className="flex items-center">
                        <CheckIcon className="h-5 w-5 text-brand mr-3 flex-shrink-0" />
                        <span>Batas {pkg.messageLimit} Pesan/bulan</span>
                      </li>
                      <li className="flex items-center">
                        <CheckIcon className="h-5 w-5 text-brand mr-3 flex-shrink-0" />
                        <span>Maksimal {pkg.deviceLimit} Device/Nomor</span>
                      </li>
                      <li className="flex items-center">
                        {pkg.featureMediaAttachment ? (
                           <CheckIcon className="h-5 w-5 text-brand mr-3 flex-shrink-0" />
                        ) : (
                           <XIcon className="h-5 w-5 text-gray-600 mr-3 flex-shrink-0" />
                        )}
                        <span className={!pkg.featureMediaAttachment ? 'text-gray-500' : ''}>Kirim Gambar & Dokumen</span>
                      </li>
                      <li className="flex items-center">
                        <CheckIcon className="h-5 w-5 text-brand mr-3 flex-shrink-0" />
                        <span>Dukungan API REST</span>
                      </li>
                      <li className="flex items-center">
                        <CheckIcon className="h-5 w-5 text-brand mr-3 flex-shrink-0" />
                        <span>Broadcast Campaign</span>
                      </li>
                    </ul>
                    <Button variant="primary" className="w-full" onClick={() => navigate('/register')}>Pilih {pkg.name}</Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-dark-surface border-t border-dark-border py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center text-gray-400 text-sm">
          <div className="flex items-center space-x-2 mb-4 md:mb-0">
             {config.LOGO_URL ? (
                <img src={config.LOGO_URL} alt="Logo" className="h-6 w-6 object-contain rounded" />
              ) : (
                <MessageSquare className="h-5 w-5 text-brand" />
              )}
            <span className="font-semibold">{config.APP_NAME || 'WA SaaS'}</span>
          </div>
          <p>© {new Date().getFullYear()} {config.APP_NAME || 'WA SaaS'}. Hak Cipta Dilindungi.</p>
        </div>
      </footer>
    </div>
  );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
  return (
    <div className="bg-dark-surface/50 border border-dark-border p-6 rounded-2xl hover:bg-dark-surface transition-colors">
      <div className="bg-dark-bg border border-dark-border w-12 h-12 rounded-xl flex items-center justify-center mb-6">
        {icon}
      </div>
      <h3 className="text-xl font-bold mb-3">{title}</h3>
      <p className="text-gray-400 text-sm leading-relaxed">{description}</p>
    </div>
  );
}

function CheckIcon(props: any) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

function XIcon(props: any) {
  return (
    <svg {...props} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
