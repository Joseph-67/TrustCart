import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react'
import {
  StellarWalletsKit,
  initWalletsKit,
  isValidPublicKey,
} from '@/lib/stellar'
interface StellarContextValue {
  publicKey: string | null
  isConnecting: boolean
  isConnected: boolean
  connectWallet: () => Promise<string>
  disconnectWallet: () => void
  signTransaction: (xdr: string) => Promise<string>
}

const StellarContext = createContext<StellarContextValue | null>(null)

export function StellarProvider({ children }: { children: ReactNode }) {
  const [publicKey, setPublicKey] = useState<string | null>(
    () => localStorage.getItem('tc_stellar_pk'),
  )
  const [isConnecting, setIsConnecting] = useState(false)

  // Initialise the kit once on mount
  useEffect(() => {
    initWalletsKit()
  }, [])

  const connectWallet = useCallback(async (): Promise<string> => {
    setIsConnecting(true)
    try {
      // authModal resolves once the user picks a wallet and connects (v2 API)
      const { address } = await StellarWalletsKit.authModal({})
      if (!isValidPublicKey(address)) {
        throw new Error('Invalid Stellar public key returned by wallet')
      }
      // The kit already persisted @StellarWalletsKit/selectedModuleId.
      // Re-init so signTransaction uses the correct module going forward.
      initWalletsKit()
      setPublicKey(address)
      localStorage.setItem('tc_stellar_pk', address)
      return address
    } finally {
      setIsConnecting(false)
    }
  }, [])

  const disconnectWallet = useCallback(() => {
    StellarWalletsKit.disconnect().catch(() => {/* ignore */})
    setPublicKey(null)
    localStorage.removeItem('tc_stellar_pk')
  }, [])

  const signTransaction = useCallback(
    async (xdr: string): Promise<string> => {
      const result = await StellarWalletsKit.signTransaction(xdr)
      return result.signedTxXdr
    },
    [],
  )

  return (
    <StellarContext.Provider
      value={{
        publicKey,
        isConnecting,
        isConnected: !!publicKey,
        connectWallet,
        disconnectWallet,
        signTransaction,
      }}
    >
      {children}
    </StellarContext.Provider>
  )
}

export function useStellar(): StellarContextValue {
  const ctx = useContext(StellarContext)
  if (!ctx) throw new Error('useStellar must be used inside StellarProvider')
  return ctx
}
