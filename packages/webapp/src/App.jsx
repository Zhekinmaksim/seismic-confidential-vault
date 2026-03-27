import { useState, useEffect, useCallback } from 'react'
import { createPublicClient, http } from 'viem'
import { useAccount } from 'wagmi'
import { ConnectButton } from '@rainbow-me/rainbowkit'
import { useShieldedWallet } from 'seismic-react'
import { seismicTestnet } from 'seismic-react/rainbowkit'
import styles from './App.module.css'

const CONTRACT_ADDRESS = '0x8CD3d8aE68E1126ffB66D1FE00566C301545316d'

const VAULT_ABI = [
  // Write
  { name: 'storeSecret', type: 'function', stateMutability: 'nonpayable',
    inputs: [{ name: '_secret', type: 'suint256' }, { name: '_label', type: 'string' }], outputs: [] },
  { name: 'updateSecret', type: 'function', stateMutability: 'nonpayable',
    inputs: [{ name: '_index', type: 'uint256' }, { name: '_newSecret', type: 'suint256' }], outputs: [] },
  { name: 'deleteSecret', type: 'function', stateMutability: 'nonpayable',
    inputs: [{ name: '_index', type: 'uint256' }], outputs: [] },
  // Public reads — no signature needed
  { name: 'getEntryCount', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'user', type: 'address' }], outputs: [{ name: '', type: 'uint256' }] },
  { name: 'getLabel', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'user', type: 'address' }, { name: '_index', type: 'uint256' }], outputs: [{ name: '', type: 'string' }] },
  { name: 'isActive', type: 'function', stateMutability: 'view',
    inputs: [{ name: 'user', type: 'address' }, { name: '_index', type: 'uint256' }], outputs: [{ name: '', type: 'bool' }] },
  // Shielded read — signed, only for Reveal button
  { name: 'getSecret', type: 'function', stateMutability: 'view',
    inputs: [{ name: '_index', type: 'uint256' }], outputs: [{ name: '', type: 'uint256' }] },
]

// Plain HTTP client — for public reads and waitForTransactionReceipt
const httpClient = createPublicClient({
  chain: seismicTestnet,
  transport: http('https://node-2.seismicdev.net/rpc'),
})

export default function App() {
  const { address, isConnected } = useAccount()
  const { walletClient, loaded, error } = useShieldedWallet()

  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(false)
  const [txStatus, setTxStatus] = useState(null)
  const [showAdd, setShowAdd] = useState(false)
  const [newLabel, setNewLabel] = useState('')
  const [newSecret, setNewSecret] = useState('')
  const [revealedSecrets, setRevealedSecrets] = useState({})
  const [revealLoading, setRevealLoading] = useState({})

  const showStatus = (type, msg, timeout = 5000) => {
    setTxStatus({ type, msg })
    setTimeout(() => setTxStatus(null), timeout)
  }

  const loadEntries = useCallback(async () => {
    if (!address) return
    setLoading(true)
    try {
      // Public reads — no MetaMask popup, just plain eth_call with user address
      const count = await httpClient.readContract({
        address: CONTRACT_ADDRESS,
        abi: VAULT_ABI,
        functionName: 'getEntryCount',
        args: [address],
      })
      const total = Number(count)
      console.log('[Load] count =', total, 'for', address)

      const items = []
      for (let i = 0; i < total; i++) {
        const active = await httpClient.readContract({
          address: CONTRACT_ADDRESS,
          abi: VAULT_ABI,
          functionName: 'isActive',
          args: [address, BigInt(i)],
        })
        if (!active) {
          items.push({ index: i, label: '', active: false })
          continue
        }
        const label = await httpClient.readContract({
          address: CONTRACT_ADDRESS,
          abi: VAULT_ABI,
          functionName: 'getLabel',
          args: [address, BigInt(i)],
        })
        console.log(`[Load] entry ${i}: active=${active} label="${label}"`)
        items.push({ index: i, label, active: true })
      }
      setEntries(items)
    } catch (e) {
      console.error('[Load] error:', e)
    }
    setLoading(false)
  }, [address])

  useEffect(() => {
    if (address && isConnected) loadEntries()
    if (!isConnected) {
      setEntries([])
      setRevealedSecrets({})
    }
  }, [address, isConnected, loadEntries])

  // Reveal uses walletClient (signed read) — one popup per reveal, that's OK
  const revealSecret = async (index) => {
    if (!walletClient) return
    setRevealLoading(p => ({ ...p, [index]: true }))
    try {
      const secret = await walletClient.readContract({
        address: CONTRACT_ADDRESS,
        abi: VAULT_ABI,
        functionName: 'getSecret',
        args: [BigInt(index)],
      })
      console.log('[Reveal] secret:', secret)
      setRevealedSecrets(p => ({ ...p, [index]: secret !== undefined ? secret.toString() : '0' }))
    } catch (e) {
      console.error('[Reveal] error:', e)
      setRevealedSecrets(p => ({ ...p, [index]: 'Error: ' + (e.shortMessage || e.message) }))
    }
    setRevealLoading(p => ({ ...p, [index]: false }))
  }

  const hideSecret = (index) => {
    setRevealedSecrets(p => { const c = { ...p }; delete c[index]; return c })
  }

  const storeSecret = async () => {
    if (!newLabel.trim() || !newSecret.trim()) return
    if (!walletClient) { showStatus('error', 'Wallet not ready'); return }
    if (isNaN(Number(newSecret))) { showStatus('error', 'Secret must be a number'); return }
    showStatus('pending', 'Sending transaction...')
    try {
      const tx = await walletClient.writeContract({
        address: CONTRACT_ADDRESS,
        abi: VAULT_ABI,
        functionName: 'storeSecret',
        args: [BigInt(newSecret), newLabel.trim()],
      })
      showStatus('pending', 'Waiting for confirmation...')
      await httpClient.waitForTransactionReceipt({ hash: tx })
      showStatus('success', `Secret saved! TX: ${tx.slice(0, 10)}...`)
      setNewLabel(''); setNewSecret(''); setShowAdd(false)
      await new Promise(r => setTimeout(r, 1000))
      await loadEntries()
    } catch (e) {
      showStatus('error', e.shortMessage || e.message || 'Error')
    }
  }

  const deleteEntry = async (index) => {
    if (!confirm('Delete this secret permanently?') || !walletClient) return
    showStatus('pending', 'Deleting...')
    try {
      const tx = await walletClient.writeContract({
        address: CONTRACT_ADDRESS,
        abi: VAULT_ABI,
        functionName: 'deleteSecret',
        args: [BigInt(index)],
      })
      await httpClient.waitForTransactionReceipt({ hash: tx })
      showStatus('success', 'Secret deleted')
      await loadEntries()
    } catch (e) {
      showStatus('error', e.shortMessage || e.message || 'Error')
    }
  }

  const activeEntries = entries.filter(e => e.active)

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <div className={styles.logo}>
          <span className={styles.logoIcon}>⬡</span>
          <span className={styles.logoText}>ConfidentialVault</span>
          <span className={styles.logoBadge}>SEISMIC</span>
        </div>
        <ConnectButton />
      </header>

      {txStatus && (
        <div className={`${styles.txBar} ${styles[txStatus.type]}`}>
          {txStatus.type === 'pending' && <span className={styles.spinner} />}
          {txStatus.type === 'success' && '✓ '}
          {txStatus.type === 'error' && '✗ '}
          {txStatus.msg}
        </div>
      )}

      <main className={styles.main}>
        {!isConnected ? (
          <div className={styles.landing}>
            <div className={styles.landingGlyph}>
              <div className={styles.glyphRing} />
              <div className={styles.glyphRing2} />
              <span className={styles.glyphIcon}>🔐</span>
            </div>
            <h1 className={styles.landingTitle}>
              Encrypted<br />
              <span className={styles.accent}>on-chain vault</span>
            </h1>
            <p className={styles.landingDesc}>
              Store secrets and passwords on the Seismic blockchain.<br />
              All values are encrypted — no one but you can read them.
            </p>
            <div className={styles.landingFeatures}>
              <div className={styles.feature}><span className={styles.featureIcon}>◈</span><span>suint256 — values are invisible on-chain</span></div>
              <div className={styles.feature}><span className={styles.featureIcon}>◈</span><span>sbool — flags are encrypted too</span></div>
              <div className={styles.feature}><span className={styles.featureIcon}>◈</span><span>Only your wallet can decrypt your secrets</span></div>
            </div>
            <div className={styles.connectWrap}><ConnectButton label="Connect Wallet" /></div>
            <p className={styles.landingNote}>
              Requires Seismic Devnet + testnet ETH from{' '}
              <a href="https://faucet-2.seismicdev.net/" target="_blank" rel="noreferrer">faucet-2.seismicdev.net</a>
            </p>
          </div>
        ) : (
          <div className={styles.vault}>
            <div className={styles.vaultHeader}>
              <div>
                <h2 className={styles.vaultTitle}>My Secrets</h2>
                <p className={styles.vaultSub}>{loading ? 'Loading...' : `${activeEntries.length} entries`}</p>
              </div>
              <button className={styles.btnAdd} onClick={() => setShowAdd(p => !p)}>
                {showAdd ? '✕ Cancel' : '+ Add Secret'}
              </button>
            </div>

            {showAdd && (
              <div className={`${styles.addForm} fade-in`}>
                <div className={styles.addFormTitle}>New Secret</div>
                <div className={styles.formRow}>
                  <label className={styles.formLabel}>Label (public)</label>
                  <input className={styles.input} placeholder="e.g. gmail-password" value={newLabel} onChange={e => setNewLabel(e.target.value)} />
                </div>
                <div className={styles.formRow}>
                  <label className={styles.formLabel}>Secret value (number, will be encrypted)</label>
                  <input className={styles.input} placeholder="e.g. 123456789" value={newSecret} onChange={e => setNewSecret(e.target.value)} type="number" />
                </div>
                <div className={styles.formNote}>⚠ Secret is stored as uint256. For a password, use its numeric hash.</div>
                <button className={styles.btnSave} onClick={storeSecret} disabled={!newLabel.trim() || !newSecret.trim()}>
                  Save to blockchain
                </button>
              </div>
            )}

            {loading ? (
              <div className={styles.loadingState}><div className={styles.loadingSpinner} /><span>Loading entries...</span></div>
            ) : activeEntries.length === 0 ? (
              <div className={styles.emptyState}>
                <span className={styles.emptyIcon}>◻</span>
                <p>No secrets yet</p>
                <p className={styles.emptySub}>Click «+ Add Secret» to store your first secret</p>
              </div>
            ) : (
              <div className={styles.entryList}>
                {activeEntries.map((entry, i) => (
                  <div key={entry.index} className={styles.entryCard}>
                    <div className={styles.entryLeft}>
                      <span className={styles.entryIndex}>#{entry.index}</span>
                      <div>
                        <div className={styles.entryLabel}>{entry.label || '(no label)'}</div>
                        <div className={styles.entrySecret}>
                          {revealedSecrets[entry.index] !== undefined
                            ? <span className={styles.secretValue}>{revealedSecrets[entry.index]}</span>
                            : <span className={styles.secretHidden}>••••••••</span>}
                        </div>
                      </div>
                    </div>
                    <div className={styles.entryActions}>
                      {revealedSecrets[entry.index] !== undefined
                        ? <button className={styles.btnHide} onClick={() => hideSecret(entry.index)}>Hide</button>
                        : <button className={styles.btnReveal} onClick={() => revealSecret(entry.index)} disabled={revealLoading[entry.index]}>
                            {revealLoading[entry.index] ? <span className={styles.spinner} /> : '👁 Reveal'}
                          </button>}
                      <button className={styles.btnDelete} onClick={() => deleteEntry(entry.index)}>✕</button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className={styles.vaultFooter}>
              <div className={styles.footerItem}>
                <span className={styles.footerLabel}>Contract</span>
                <a href={`https://explorer-2.seismicdev.net/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer" className={styles.footerLink}>
                  {CONTRACT_ADDRESS.slice(0, 10)}...
                </a>
              </div>
              <div className={styles.footerItem}>
                <span className={styles.footerLabel}>Network</span>
                <span className={styles.footerVal}>Seismic Devnet (5124)</span>
              </div>
              <div className={styles.footerItem}>
                <span className={styles.footerLabel}>Encryption</span>
                <span className={styles.footerVal} style={{ color: 'var(--green)' }}>● Active</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
