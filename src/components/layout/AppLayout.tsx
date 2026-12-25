import React from 'react'
import { Calendar, Users, Activity, Settings, Menu } from 'lucide-react'

export const AppLayout = ({ children }: { children: React.ReactNode }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false)

  const navClass = "w-full flex items-center space-x-3 px-4 py-3 rounded-[10px] text-brand-slate hover:bg-brand-offwhite hover:text-brand-navy transition-colors";

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-brand-offwhite">
      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center justify-between p-4 bg-white border-b border-brand-border">
        <div className="font-bold text-brand-navy text-xl">Dentiq</div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2">
          <Menu className="w-6 h-6 text-brand-navy" />
        </button>
      </div>

      {/* Sidebar (Desktop) / Dropdown (Mobile) */}
      <nav className={`
        ${mobileMenuOpen ? 'block' : 'hidden'} 
        md:block w-full md:w-64 bg-white border-r border-brand-border p-4 shrink-0
      `}>
        <div className="hidden md:block font-bold text-brand-navy text-2xl mb-8 px-4">
          Dentiq<span className="text-brand-teal">.</span>
        </div>
        
        <div className="space-y-2">
          <button className={navClass}>
            <Activity className="w-5 h-5" />
            <span className="font-medium">Dashboard</span>
          </button>
          
          <button className={navClass}>
            <Calendar className="w-5 h-5" />
            <span className="font-medium">Appointments</span>
          </button>
          
          <button className={navClass}>
            <Users className="w-5 h-5" />
            <span className="font-medium">Patients</span>
          </button>
          
          <button className={navClass}>
            <Settings className="w-5 h-5" />
            <span className="font-medium">Settings</span>
          </button>
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 p-4 md:p-8 max-w-7xl mx-auto w-full">
        {children}
      </main>
    </div>
  )
}