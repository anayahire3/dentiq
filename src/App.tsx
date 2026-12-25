import { AppLayout } from './components/layout/AppLayout'
import { Button } from './components/ui/Button'

function App() {
  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="text-3xl font-bold text-brand-navy">Welcome to Dentiq</h1>
        <p className="text-brand-slate">
          Smarter Dentistry. Healthier Smiles. Your secure clinic dashboard is ready.
        </p>
        
        <div className="p-6 bg-white border border-brand-border rounded-[12px] shadow-card">
          <h2 className="text-xl font-semibold text-brand-navy mb-4">Phase 1 Test Component</h2>
          <div className="flex gap-4">
            <Button variant="primary">Primary Action</Button>
            <Button variant="secondary">Secondary Action</Button>
            <Button variant="danger">Delete</Button>
          </div>
        </div>
      </div>
    </AppLayout>
  )
}

export default App