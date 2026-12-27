import React, { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Button } from '../components/ui/Button'

export const Login = ({ onLogin }: { onLogin: () => void }) => {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    // Call Supabase to log the user in
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    })

    if (error) {
      setError(error.message)
      setLoading(false)
    } else {
      onLogin() // Tell App.tsx that login was successful!
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-brand-offwhite p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-card p-8 border border-brand-border">
        
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-brand-navy mb-2">
            Dentiq<span className="text-brand-teal">.</span>
          </h1>
          <p className="text-brand-slate text-sm">Smarter Dentistry. Healthier Smiles.</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-status-danger-bg text-status-danger-text rounded-lg text-sm text-center">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-brand-darkslate mb-1">Email</label>
            <input 
              type="email" 
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-brand-border focus:ring-2 focus:ring-brand-techblue focus:border-brand-techblue outline-none transition-all"
              placeholder="doctor@clinic.com"
            />
          </div>
          
          <div>
            <label className="block text-sm font-medium text-brand-darkslate mb-1">Password</label>
            <input 
              type="password" 
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2 rounded-lg border border-brand-border focus:ring-2 focus:ring-brand-techblue focus:border-brand-techblue outline-none transition-all"
              placeholder="••••••••"
            />
          </div>

          <Button 
            type="submit" 
            variant="primary" 
            className="w-full mt-2" 
            disabled={loading}
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

      </div>
    </div>
  )
}