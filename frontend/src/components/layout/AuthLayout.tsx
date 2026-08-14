import React, { useState, useEffect } from "react";
import { MessageSquare } from "lucide-react";

interface AuthLayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle: string;
}

export function AuthLayout({ children, title, subtitle }: AuthLayoutProps) {
  const [appConfig, setAppConfig] = useState<any>({});

  useEffect(() => {
    fetch("/api/app-config")
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          setAppConfig(data.data);
          if (data.data.APP_NAME) document.title = data.data.APP_NAME;
          if (data.data.FAVICON_URL) {
            let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
            if (!link) {
              link = document.createElement('link');
              link.rel = 'icon';
              document.head.appendChild(link);
            }
            link.href = data.data.FAVICON_URL;
          }
        }
      })
      .catch(console.error);
  }, []);

  return (
    <div className="min-h-screen bg-dark-bg flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          {appConfig.LOGO_URL ? (
            <img src={appConfig.LOGO_URL} alt="Logo" className="h-16 object-contain" />
          ) : (
            <div className="rounded-full bg-brand/10 p-3">
              <MessageSquare className="w-10 h-10 text-brand" />
            </div>
          )}
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-white">
          {title}
        </h2>
        <p className="mt-2 text-center text-sm text-gray-400">
          {subtitle}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        {children}
      </div>
    </div>
  );
}
