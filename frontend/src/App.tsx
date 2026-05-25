import { useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { parseEther, formatEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ACCENT = "#34d399";

const ABI = [
  { name: "create", type: "function", stateMutability: "payable", inputs: [{ name: "label", type: "string" }, { name: "recipient", type: "address" }, { name: "unlockAt", type: "uint256" }], outputs: [{ type: "uint256" }] },
  { name: "claim", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getDrop", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "creator", type: "address" }, { name: "label", type: "string" }, { name: "amount", type: "uint256" }, { name: "unlockAt", type: "uint256" }, { name: "recipient", type: "address" }, { name: "claimed", type: "bool" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getMyDrops", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256[]" }] },
  { name: "getMyReceived", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256[]" }] },
  { name: "totalDrops", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;

const s: Record<string, React.CSSProperties> = {
  page: { minHeight: "100vh", background: "#080b14", color: "#e2e8f0", fontFamily: "Inter,sans-serif", padding: "24px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 32 },
  title: { fontSize: 24, fontWeight: 700, color: ACCENT },
  tabs: { display: "flex", gap: 8, marginBottom: 24 },
  tab: (a: boolean) => ({ padding: "8px 20px", borderRadius: 8, border: "none", cursor: "pointer", background: a ? ACCENT : "#1e2533", color: a ? "#000" : "#94a3b8", fontWeight: 600 }),
  card: { background: "#111827", borderRadius: 12, padding: 20, marginBottom: 16, border: "1px solid #1e2533" },
  label: { display: "block", fontSize: 13, color: "#94a3b8", marginBottom: 6 },
  input: { width: "100%", background: "#1e2533", border: "1px solid #374151", borderRadius: 8, padding: "10px 14px", color: "#e2e8f0", fontSize: 14, boxSizing: "border-box" as const, marginBottom: 14 },
  btn: { background: ACCENT, color: "#000", border: "none", borderRadius: 8, padding: "10px 20px", fontWeight: 700, cursor: "pointer", fontSize: 14, marginRight: 8 },
};

type Drop = { creator: string; label: string; amount: bigint; unlockAt: bigint; recipient: string; claimed: boolean; createdAt: bigint };

function DropCard({ id }: { id: bigint }) {
  const { address } = useAccount();
  const { data } = useReadContract({ address: ADDR, abi: ABI, functionName: "getDrop", args: [id] });
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading } = useWaitForTransactionReceipt({ hash });
  if (!data) return null;
  const d = data as Drop;
  const now = Date.now() / 1000;
  const unlocked = now >= Number(d.unlockAt);
  const isRecipient = d.recipient.toLowerCase() === address?.toLowerCase();
  const canClaim = isRecipient && unlocked && !d.claimed;
  const timeLeft = Number(d.unlockAt) - now;
  const days = Math.floor(timeLeft / 86400);
  const hrs = Math.floor((timeLeft % 86400) / 3600);

  return (
    <div style={s.card}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
        <span style={{ fontWeight: 700 }}>🔒 {d.label || `Drop #${id}`}</span>
        <span style={{ fontSize: 11, padding: "2px 8px", borderRadius: 12, background: d.claimed ? "#1e2533" : unlocked ? ACCENT + "22" : "#15803d22", color: d.claimed ? "#64748b" : unlocked ? ACCENT : "#4ade80" }}>
          {d.claimed ? "Claimed" : unlocked ? "Unlocked!" : `${days}d ${hrs}h`}
        </span>
      </div>
      <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 8 }}>
        Amount: <span style={{ color: ACCENT, fontWeight: 700 }}>{formatEther(d.amount)} ETH</span>
      </div>
      <div style={{ fontSize: 12, color: "#64748b", marginBottom: 8 }}>
        To: {d.recipient.slice(0, 16)}... • Unlocks: {new Date(Number(d.unlockAt) * 1000).toLocaleDateString()}
      </div>
      {canClaim && (
        <button style={{ ...s.btn, opacity: isPending || isLoading ? 0.6 : 1 }} onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "claim", args: [id] })} disabled={isPending || isLoading}>
          {isPending || isLoading ? "Claiming..." : "Claim ETH 🎁"}
        </button>
      )}
    </div>
  );
}

export default function App() {
  const { isConnected } = useAccount();
  const [tab, setTab] = useState<"sent" | "received" | "create">("sent");
  const [form, setForm] = useState({ label: "", recipient: "", amount: "0.01", unlockDate: "" });
  const { writeContract, data: hash, isPending } = useWriteContract();
  const { isLoading: confirming } = useWaitForTransactionReceipt({ hash });
  const { data: myDrops } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyDrops" });
  const { data: myReceived } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyReceived" });
  const { data: total } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalDrops" });

  const handleCreate = () => {
    const unlockAt = BigInt(Math.floor(new Date(form.unlockDate).getTime() / 1000));
    writeContract({ address: ADDR, abi: ABI, functionName: "create", args: [form.label, form.recipient as `0x${string}`, unlockAt], value: parseEther(form.amount || "0") });
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div><div style={s.title}>🔒 LockDrop</div><div style={{ fontSize: 13, color: "#64748b" }}>Time-locked ETH drops on-chain • {total?.toString() ?? 0} drops</div></div>
        <ConnectButton />
      </div>
      {!isConnected ? <div style={{ textAlign: "center", padding: 60, color: "#64748b" }}>Connect wallet to send or receive drops</div> : (
        <>
          <div style={s.tabs}>
            <button style={s.tab(tab === "sent")} onClick={() => setTab("sent")}>Sent</button>
            <button style={s.tab(tab === "received")} onClick={() => setTab("received")}>Received</button>
            <button style={s.tab(tab === "create")} onClick={() => setTab("create")}>Create Drop</button>
          </div>
          {tab === "sent" && <div>{(myDrops as bigint[])?.length ? (myDrops as bigint[]).map(id => <DropCard key={id.toString()} id={id} />) : <div style={{ color: "#64748b", padding: 20 }}>No drops sent yet</div>}</div>}
          {tab === "received" && <div>{(myReceived as bigint[])?.length ? (myReceived as bigint[]).map(id => <DropCard key={id.toString()} id={id} />) : <div style={{ color: "#64748b", padding: 20 }}>No drops received yet</div>}</div>}
          {tab === "create" && (
            <div style={s.card}>
              <div style={{ fontWeight: 700, marginBottom: 16 }}>Create a Lock Drop</div>
              <div style={{ fontSize: 13, color: "#94a3b8", marginBottom: 16 }}>Lock ETH for someone — they can only claim it after the unlock date.</div>
              <label style={s.label}>Label</label>
              <input style={s.input} value={form.label} onChange={e => setForm({ ...form, label: e.target.value })} placeholder="Birthday gift, bonus, surprise..." />
              <label style={s.label}>Recipient Address</label>
              <input style={s.input} value={form.recipient} onChange={e => setForm({ ...form, recipient: e.target.value })} placeholder="0x..." />
              <label style={s.label}>Amount (ETH)</label>
              <input type="number" style={s.input} value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} step="0.001" />
              <label style={s.label}>Unlock Date</label>
              <input type="datetime-local" style={s.input} value={form.unlockDate} onChange={e => setForm({ ...form, unlockDate: e.target.value })} />
              <button style={{ ...s.btn, opacity: (isPending || confirming) ? 0.6 : 1 }} onClick={handleCreate} disabled={isPending || confirming}>
                {isPending || confirming ? "Creating..." : "Lock Drop 🔒"}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
