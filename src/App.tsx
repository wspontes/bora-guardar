import { supa } from './supabaseClient'
import { useState, useEffect } from 'react'
import { BoraGuardarProvider } from './authContext'
import { GoalsList } from './components/GoalsList'
import './index.css'

export default function App() {
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  // Check auth state on mount
  useEffect(() => {
    supa.auth.getSession().then(({ data: { session } }) => {
      setIsLoggedIn(!!session?.user?.id)
    })
  }, [])

  const handleGoogleLogin = async () => {
    try {
      const { error } = await supa.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: window.location.origin,
        },
      })
      if (error) throw error
    } catch (err) {
      console.error('Erro no login:', err)
    }
  }

  const handleLogout = async () => {
    try {
      await supa.auth.signOut()
      setIsLoggedIn(false)
    } catch (err) {
      console.error('Erro ao fazer logout:', err)
    }
  }

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-background text-foreground p-6 sm:p-8">
        <div className="max-w-md mx-auto text-center">
          <h1 className="text-4xl font-bold mb-4">Bora Guardar</h1>
          <p className="text-lg text-muted-foreground">
            Acompanhe suas metas de economia
          </p>
          <div className="mt-8">
            <button
              onClick={handleGoogleLogin}
              className="inline-block bg-primary text-primary-foreground rounded-lg px-8 py-3 text-lg hover:bg-primary/90 transition-colors"
            >
              Continuar com Google
            </button>
          </div>
        </div>
      </div>
    )
  }

  // User is logged in
  return (
    <BoraGuardarProvider>
      <div className="min-h-screen bg-background text-foreground">
        <header className="border-b border-border px-6 py-4 flex items-center justify-between">
          <h1 className="text-3xl font-bold">Bora Guardar</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-muted-foreground">
              Bem-vindo!
            </span>
            <button
              onClick={handleLogout}
              className="text-sm text-destructive hover:text-destructive/90"
            >
              Sair
            </button>
          </div>
        </header>

        <main className="p-6 sm:p-8 max-w-3xl mx-auto">
          <GoalsList open={modalOpen} setOpen={setModalOpen} />
        </main>
      </div>
    </BoraGuardarProvider>
  )
}