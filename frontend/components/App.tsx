"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther, keccak256, toBytes } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "payable", inputs: [{ name: "label", type: "string" }, { name: "codeHash", type: "bytes32" }, { name: "hasCode", type: "bool" }], outputs: [] },
  { name: "claim", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "code", type: "string" }], outputs: [] },
  { name: "reclaim", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getLink", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "creator", type: "address" }, { name: "amount", type: "uint256" }, { name: "hasCode", type: "bool" }, { name: "label", type: "string" }, { name: "claimed", type: "bool" }, { name: "claimer", type: "address" }] },
  { name: "getCreated", type: "function", stateMutability: "view", inputs: [{ name: "u", type: "address" }], outputs: [{ type: "uint256[]" }] },
  { name: "totalLinks", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"claim"|"create">("create");
  const [viewId, setViewId] = useState("0");
  const [claimCode, setClaimCode] = useState("");
  const [form, setForm] = useState({ label: "", amount: "10", code: "", useCode: false });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalLinks" });
  const { data: l, refetch: rL } = useReadContract({ address: ADDR, abi: ABI, functionName: "getLink", args: [BigInt(viewId||"0")] });
  const { data: mine, refetch: rM } = useReadContract({ address: ADDR, abi: ABI, functionName: "getCreated", args: address ? [address] : undefined, query: { enabled: !!address } });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rL(); rM(); reset(); setForm({label:"",amount:"10",code:"",useCode:false}); setClaimCode(""); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const isCreator = address?.toLowerCase() === l?.[0].toLowerCase();
  const shareUrl = typeof window !== "undefined" ? `${window.location.origin}?id=${viewId}` : "";
  useEffect(() => { if(typeof window==="undefined")return; const p=new URLSearchParams(window.location.search); const id=p.get("id"); if(id){setViewId(id);setTab("claim");} }, []);

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">🔗</span><span className="font-bold text-lg">Arc Paylink</span><span className="text-xs bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} links</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-md mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-cyan-400 to-blue-500 bg-clip-text text-transparent">Payment Links 🔗</h1><p className="text-gray-400 text-sm mt-1">Fund a one-time claimable link</p></div>
        {busy && <div className="text-center text-sm text-cyan-400 bg-cyan-500/10 border border-cyan-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="flex gap-2">{(["create","claim"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-cyan-500 text-black":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t}</button>)}</div>
        {tab === "create" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Label</label><input value={form.label} onChange={e=>setForm(f=>({...f,label:e.target.value}))} placeholder="Gift for Anna" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" /></div>
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Amount (USDC)</label><input value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" /></div>
          <label className="flex items-center gap-2 text-sm text-gray-400"><input type="checkbox" checked={form.useCode} onChange={e=>setForm(f=>({...f,useCode:e.target.checked}))} className="accent-cyan-500" /> Require a secret code</label>
          {form.useCode && <input value={form.code} onChange={e=>setForm(f=>({...f,code:e.target.value}))} placeholder="Secret code" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" />}
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"create",args:[form.label,form.useCode?keccak256(toBytes(form.code)):("0x"+"0".repeat(64)) as `0x${string}`,form.useCode],value:parseEther(form.amount||"0")})} disabled={!isConnected||busy} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-cyan-500 to-blue-500 text-black hover:opacity-90 disabled:opacity-40">{busy?"...":"Create Link 🔗"}</button>
          {mine && mine.length > 0 && <p className="text-xs text-gray-500 text-center">Your link IDs: {mine.map(n=>n.toString()).join(", ")}</p>}
        </div>}
        {tab === "claim" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Link ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-cyan-500" />
          {l && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4 text-center">
            <div className="text-5xl font-black text-cyan-300">{formatEther(l[1])}</div><div className="text-gray-400">USDC</div>
            {l[3] && <div className="text-sm text-gray-400">"{l[3]}"</div>}
            <span className={`inline-block text-xs px-2 py-1 rounded-full font-semibold ${l[4]?"bg-gray-700 text-gray-400":"bg-cyan-500/20 text-cyan-400"}`}>{l[4]?"Claimed":"Available"}</span>
            {shareUrl && isCreator && <div className="flex gap-2"><input readOnly value={shareUrl} className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none" /><button onClick={()=>navigator.clipboard?.writeText(shareUrl)} className="px-3 py-2 bg-cyan-500 text-black font-bold rounded-lg text-sm">Copy</button></div>}
            {!l[4] && <div className="space-y-2">{l[2] && <input value={claimCode} onChange={e=>setClaimCode(e.target.value)} placeholder="Secret code" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-2.5 text-sm focus:outline-none" />}<button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"claim",args:[BigInt(viewId),claimCode]})} disabled={!isConnected||busy} className="w-full py-3 bg-cyan-500 text-black font-bold rounded-xl hover:bg-cyan-400 disabled:opacity-40">{busy?"...":"Claim 🔗"}</button></div>}
            {!l[4] && isCreator && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"reclaim",args:[BigInt(viewId)]})} disabled={busy} className="w-full py-2 bg-gray-700 text-gray-300 font-semibold rounded-xl hover:bg-gray-600 disabled:opacity-40 text-sm">{busy?"...":"Reclaim"}</button>}
          </div>}
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-cyan-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
