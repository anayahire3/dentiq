import React from 'react'
import { Calendar, Users, Activity, Settings, Menu, UserCircle } from 'lucide-react'

interface AppLayoutProps {
  children: React.ReactNode;
  currentView?: string;
  onNavigate?: (view: 'dashboard' | 'settings' | 'patients' | 'appointments' | 'account' | 'admin') => void;
  isOwner?: boolean;
  hasClinic?: boolean;
}

export const AppLayout = ({ children, currentView = 'dashboard', onNavigate, isOwner = false, hasClinic = false }: AppLayoutProps) => {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)

  const navItems = [
    { id: 'dashboard', icon: Activity, label: 'Dashboard' },
    { id: 'appointments', icon: Calendar, label: 'Appointments' },
    { id: 'patients', icon: Users, label: 'Patients' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ] as const

  const handleNavigation = (id: any) => {
    if (onNavigate) onNavigate(id)
    setMobileMenuOpen(false) 
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-brand-offwhite">
      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center justify-between p-4 bg-white border-b border-brand-border">
        <div className="font-bold text-brand-navy text-xl">Dentiq</div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2">
          <Menu className="w-6 h-6 text-brand-navy" />
        </button>
      </div>

      {/* Sidebar (Desktop) / Dropdown (Mobile) - NOW STICKY ON DESKTOP! */}
      <nav className={`
        ${mobileMenuOpen ? 'block' : 'hidden'} 
        md:flex flex-col w-full md:w-64 bg-white border-r border-brand-border p-4 shrink-0
        md:sticky md:top-0 md:h-screen
      `}>
        <div className="hidden md:block font-bold text-brand-navy text-2xl mb-8 px-4">
          Dentiq<span className="text-brand-teal">.</span>
        </div>
        
        {/* Main Navigation Links - ONLY VISIBLE TO CLINIC STAFF */}
        <div className="space-y-2 flex-1">
          {hasClinic && navItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            
            return (
              <button 
                key={item.id} 
                onClick={() => handleNavigation(item.id)}
                className={`w-full flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors ${
                  isActive 
                    ? 'bg-brand-offwhite text-brand-techblue font-semibold' 
                    : 'text-brand-slate hover:bg-brand-offwhite hover:text-brand-navy font-medium'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            )
          })}

          {/* SPECIAL OWNER BUTTON */}
          {isOwner && (
            <button 
              onClick={() => handleNavigation('admin')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors bg-brand-navy text-white hover:bg-[#0c2049] shadow-md ${hasClinic ? 'mt-6' : ''}`}
            >
              <Activity className="w-5 h-5 text-brand-teal" />
              <span className="font-bold">Platform Admin</span>
            </button>
          )}
        </div>

        {/* Bottom Account Button - PERFECTLY PINNED TO BOTTOM */}
        <div className="pt-4 mt-4 border-t border-brand-border">
          <button 
            onClick={() => handleNavigation('account')}
            className={`w-full flex items-center space-x-3 px-4 py-3 rounded-[10px] transition-colors ${
              currentView === 'account' 
                ? 'bg-brand-offwhite text-brand-techblue font-semibold' 
                : 'text-brand-slate hover:bg-brand-offwhite hover:text-brand-navy font-medium'
            }`}
          >
            <UserCircle className="w-5 h-5" />
            <span>My Account</span>
          </button>
        </div>
      </nav>

      {/* Main Content Area - SCROLLS INDEPENDENTLY */}
      <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full">
        {children}
      </main>
    </div>
  )
}