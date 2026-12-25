"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Account } from "@/schemas/api";
const C=createContext<{account?:Account;loading:boolean;refresh:()=>Promise<void>;logout:()=>Promise<void>}>({loading:true,refresh:async()=>{},logout:async()=>{}});
export function AccountProvider({children}:{children:React.ReactNode}) { const [account,setAccount]=useState<Account>(); const [loading,setLoading]=useState(true); const refresh=async()=>{try{setAccount(await api.accountMe())}catch{setAccount(undefined)}finally{setLoading(false)}}; useEffect(()=>{const load=async()=>{try{setAccount(await api.accountMe())}catch{setAccount(undefined)}finally{setLoading(false)}}; void load()},[]); const logout=async()=>{await api.accountLogout();setAccount(undefined)}; return <C.Provider value={{account,loading,refresh,logout}}>{children}</C.Provider> }
export const useAccount=()=>useContext(C);
