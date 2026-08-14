import React, { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { 
  LayoutDashboard, 
  MessageSquare, 
  Users, 
  Settings, 
  LogOut,
  Bell,
  Smartphone,
  Send,
  Key,
  CreditCard,
  Package,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Receipt
} from "lucide-react";
import { cn } from "../../lib/utils";

interface DashboardLayoutProps {
  children: React.ReactNode;
  isAdmin?: boolean;
}

export function DashboardLayout({ children, isAdmin = false }: DashboardLayoutProps) {
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  
  const [msgLimit, setMsgLimit] = useState(0);
  const [msgSent, setMsgSent] = useState(0);
  const [appConfig, setAppConfig] = useState<any>({ APP_NAME: "WA SaaS", LOGO_URL: "" });

  useEffect(() => {
    fetch("/api/app-config")
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          setAppConfig(prev => ({...prev, ...data.data}));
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

  useEffect(() => {
    if (!isAdmin) {
      const fetchLimits = async () => {
        try {
          const res = await fetch("/api/sessions", {
            headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
          });
          const data = await res.json();
          if (data.success) {
            setMsgLimit(data.messageLimit || 0);
            setMsgSent(data.messagesSentThisCycle || 0);
          }
        } catch (err) {}
      };
      fetchLimits();
      const interval = setInterval(fetchLimits, 15000);
      return () => clearInterval(interval);
    }
  }, [isAdmin]);

  const adminNav = [
    { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
    { name: "Transactions", href: "/admin/transactions", icon: Receipt },
    { name: "Packages", href: "/admin/packages", icon: Package },
    { name: "Users", href: "/admin/users", icon: Users },
    { name: "Settings", href: "/admin/settings", icon: Settings },
  ];

  const userNav = [
    { name: "Overview", href: "/dashboard", icon: LayoutDashboard },
    { name: "Connections", href: "/dashboard/connections", icon: Smartphone },
    { name: "Messages", href: "/dashboard/messages", icon: MessageSquare },
    { name: "Campaigns", href: "/dashboard/campaigns", icon: Send },
    { name: "Contacts", href: "/dashboard/contacts", icon: Users },
    { name: "API Keys", href: "/dashboard/api-keys", icon: Key },
    { name: "Billing", href: "/dashboard/billing", icon: CreditCard },
    { name: "Settings", href: "/dashboard/settings", icon: Settings },
  ];

  const navigation = isAdmin ? adminNav : userNav;

  const SidebarContent = () => (
    <>
      <div className={cn(
        "flex items-center flex-shrink-0 h-16",
        isCollapsed ? "justify-center px-0 flex-col pt-4 pb-2 h-auto gap-4" : "justify-between px-4"
      )}>
        <div className="flex items-center overflow-hidden">
          {appConfig.LOGO_URL ? (
            <img src={appConfig.LOGO_URL} alt="Logo" className={cn("flex-shrink-0 object-contain", isCollapsed ? "h-6 max-w-[40px]" : "h-8 max-w-[120px]")} />
          ) : (
            <MessageSquare className={cn("flex-shrink-0 text-brand", isCollapsed ? "h-6 w-6" : "h-8 w-8")} />
          )}
          {!isCollapsed && (
            <span className="ml-3 text-xl font-bold text-white tracking-tight whitespace-nowrap">
              {appConfig.APP_NAME || "WA SaaS"}
            </span>
          )}
        </div>

        {/* Collapse toggle (Desktop only) */}
        <button 
          onClick={() => setIsCollapsed(!isCollapsed)} 
          className="hidden md:flex items-center justify-center group"
          title={isCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          <div className="inline-flex items-center justify-center h-8 w-8 rounded-full bg-dark-bg text-gray-400 group-hover:text-white hover:bg-dark-border transition-colors">
            {isCollapsed ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
          </div>
        </button>
      </div>
      
      <div className="mt-4 flex-1 flex flex-col overflow-y-auto overflow-x-hidden">
        <nav className="flex-1 px-3 space-y-1">
          {navigation.map((item) => {
            const isActive = location.pathname === item.href;
            return (
              <Link
                key={item.name}
                to={item.href}
                className={cn(
                  isActive 
                    ? "bg-brand/10 text-brand" 
                    : "text-gray-400 hover:bg-dark-border/50 hover:text-white",
                  "group flex items-center px-3 py-2.5 text-sm font-medium rounded-md transition-colors",
                  isCollapsed && "justify-center px-0"
                )}
                title={isCollapsed ? item.name : undefined}
              >
                <item.icon
                  className={cn(
                    isActive ? "text-brand" : "text-gray-400 group-hover:text-white",
                    "flex-shrink-0 h-5 w-5 transition-colors",
                    !isCollapsed && "mr-3"
                  )}
                  aria-hidden="true"
                />
                {!isCollapsed && <span className="whitespace-nowrap">{item.name}</span>}
              </Link>
            );
          })}
        </nav>
      </div>
      
      <div className="flex-shrink-0 flex flex-col border-t border-dark-border p-4 space-y-4">

        <Link to="/login" className="flex-shrink-0 w-full group block" onClick={() => setIsMobileMenuOpen(false)}>
          <div className={cn("flex items-center", isCollapsed && "justify-center")}>
            <div className="inline-flex items-center justify-center h-9 w-9 rounded-full bg-dark-border text-gray-300">
              <LogOut className="h-4 w-4" />
            </div>
            {!isCollapsed && (
              <div className="ml-3">
                <p className="text-sm font-medium text-white group-hover:text-brand transition-colors">
                  Logout
                </p>
              </div>
            )}
          </div>
        </Link>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-dark-bg flex">
      {/* Mobile menu overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="fixed inset-y-0 left-0 flex flex-col w-64 bg-dark-surface border-r border-dark-border shadow-xl transform transition-transform duration-300 ease-in-out">
            <div className="absolute top-0 right-0 -mr-12 pt-4">
              <button
                type="button"
                className="ml-1 flex items-center justify-center h-10 w-10 rounded-full focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white"
                onClick={() => setIsMobileMenuOpen(false)}
              >
                <span className="sr-only">Close sidebar</span>
                <X className="h-6 w-6 text-white" aria-hidden="true" />
              </button>
            </div>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Desktop Sidebar */}
      <div 
        className={cn(
          "hidden md:flex md:flex-col md:fixed md:inset-y-0 bg-dark-surface border-r border-dark-border transition-all duration-300 ease-in-out z-20",
          isCollapsed ? "md:w-20" : "md:w-64"
        )}
      >
        <SidebarContent />
      </div>

      {/* Main content */}
      <div 
        className={cn(
          "flex flex-col flex-1 w-full transition-all duration-300 ease-in-out",
          isCollapsed ? "md:pl-20" : "md:pl-64"
        )}
      >
        <div className="sticky top-0 z-10 flex-shrink-0 h-16 bg-dark-surface border-b border-dark-border flex">
          <div className="flex-1 px-4 flex justify-between">
            <div className="flex-1 flex items-center">
              <button
                type="button"
                className="md:hidden p-2 rounded-md text-gray-400 hover:text-white hover:bg-dark-border focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand mr-3"
                onClick={() => setIsMobileMenuOpen(true)}
              >
                <span className="sr-only">Open sidebar</span>
                <Menu className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>
            <div className="ml-4 flex items-center space-x-4">
              {!isAdmin && (
                <div className="hidden sm:flex items-center justify-center mr-2 space-x-2">
                  <span className="text-[10px] text-gray-400 uppercase tracking-wider font-bold">Quota</span>
                  <div className="flex items-center space-x-1.5 bg-[#0a1910] border border-[#0f3d1e] px-2.5 py-1 rounded-md shadow-[0_0_10px_rgba(0,255,100,0.1)]">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#00ff66] animate-pulse"></div>
                    <span className="text-[#00ff66] text-xs font-mono font-bold tracking-tight">
                      {msgLimit - msgSent} <span className="text-[#00ff66]/60 font-medium">/ {msgLimit}</span>
                    </span>
                  </div>
                </div>
              )}
              <button className="bg-dark-surface p-1 rounded-full text-gray-400 hover:text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-dark-bg focus:ring-brand">
                <span className="sr-only">View notifications</span>
                <Bell className="h-5 w-5" aria-hidden="true" />
              </button>
              
              <div className="h-8 w-8 rounded-full bg-brand/20 flex items-center justify-center border border-brand/50">
                <span className="text-brand text-sm font-bold">
                  {isAdmin ? 'A' : 'U'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <main className="flex-1 focus:outline-none">
          <div className="py-6">
            <div className="w-full px-4 sm:px-6 md:px-8">
              {children}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
