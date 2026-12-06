import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, X, Bell } from "lucide-react";
import type { Transaction } from "../data/types";
import { formatRupiah, getAppLanguage } from "../lib/format";
import { apiUrl } from "../lib/apiBase";
import { getStoredToken, useFinanceData } from "../lib/useFinanceData";

type Reminder = { id:string; title:string; date:string; amount?:number; kind:"subscription"|"insurance"|"debt"|"bill"|"other"; recurringMonthly?:boolean };
const kinds = { subscription:["Subscription","Subscription"], insurance:["Asuransi","Insurance"], debt:["Utang","Debt"], bill:["Tagihan","Bill"], other:["Lainnya","Other"] } as const;
const keyOf=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
const parse=(s:string)=>{const m=String(s||"").match(/^(?:([0-9]{4})[-/.]([0-9]{1,2})[-/.]([0-9]{1,2})|([0-9]{1,2})[/. -]([0-9]{1,2})[/. -]([0-9]{2,4}))/); if(!m)return null; const y=Number(m[1]||m[6]), mo=Number(m[2]||m[5]), d=Number(m[3]||m[4]); const x=new Date(y<100?y+2000:y,mo-1,d); return x.getFullYear()===(y<100?y+2000:y)&&x.getMonth()===mo-1&&x.getDate()===d?x:null};

export function HomeMonthlyCalendar({transactions,userId}:{transactions:Transaction[];userId?:string|null}){
 const [language,setLanguage]=useState(getAppLanguage()), [cursor,setCursor]=useState(new Date()), [selected,setSelected]=useState(keyOf(new Date())), [reminders,setReminders]=useState<Reminder[]>([]), [editing,setEditing]=useState<Reminder|null>(null), [open,setOpen]=useState(false), [dayPicked,setDayPicked]=useState(false);
 const id=language==="id", storage=userId?`wealthplanner_home_reminders_${userId}`:(getStoredToken()?"":"wealthplanner_home_reminders_guest");
 // Semua transaksi lintas bulan (URL sama dengan halaman Transaksi, jadi berbagi cache),
 // supaya saat kalender digeser ke bulan lain catatan pemasukan/pengeluaran tetap tampil.
 const allData=useFinanceData(undefined,true,undefined,true);
 const sourceTx=allData.isRealData?allData.transactions:transactions;
 const [synced,setSynced]=useState(false),[syncError,setSyncError]=useState("");
 useEffect(()=>{const f=()=>setLanguage(getAppLanguage());window.addEventListener("wealthplanner:language-changed",f);return()=>window.removeEventListener("wealthplanner:language-changed",f)},[]);
 const readLocal=(key:string):Reminder[]=>{try{const v=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(v)?v:[]}catch{return[]}};
 const callApi=async(body:Record<string,unknown>)=>{const token=getStoredToken();if(!token)throw new Error("no-token");const r=await fetch(apiUrl("/reminders"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,...body})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Gagal menyimpan pengingat");return d};
 // Pengingat disimpan di Google Sheet customer (tab "Reminders"); localStorage hanya cache.
 // Jangan pernah memuat/menyimpan saat userId belum diketahui, agar tidak tertulis ke key "guest".
 useEffect(()=>{
  if(!storage){setSynced(false);return}
  let cancelled=false;
  const local=readLocal(storage);
  setReminders(local);
  const token=getStoredToken();
  if(!token||!userId){setSynced(true);return}
  fetch(`${apiUrl("/reminders")}?token=${encodeURIComponent(token)}`).then(async r=>{const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Gagal memuat pengingat");return d}).then(async d=>{
   if(cancelled)return;
   const server:Reminder[]=Array.isArray(d.reminders)?d.reminders:[];
   const ids=new Set(server.map(r=>r.id));
   const pending=local.filter((r,i,a)=>r&&r.id&&!ids.has(r.id)&&a.findIndex(x=>x.id===r.id)===i);
   let merged=server;
   if(pending.length){try{await callApi({action:"import",reminders:pending});merged=[...server,...pending]}catch{merged=[...server,...pending]}}
   if(cancelled)return;
   setReminders(merged);try{localStorage.setItem(storage,JSON.stringify(merged))}catch{}
   setSyncError("");setSynced(true);
  }).catch(()=>{if(!cancelled){setSyncError(id?"Pengingat belum tersinkron. Coba muat ulang halaman.":"Reminders are not synced yet. Try reloading.");setSynced(true)}});
  return()=>{cancelled=true};
 },[storage]);
 const persist=async(v:Reminder[],change:{action:"upsert";reminder:Reminder}|{action:"delete";id:string})=>{
  const prev=reminders;setReminders(v);try{localStorage.setItem(storage,JSON.stringify(v))}catch{}
  if(!userId||!getStoredToken())return;
  try{await callApi(change);setSyncError("")}catch(e){setReminders(prev);try{localStorage.setItem(storage,JSON.stringify(prev))}catch{};setSyncError(e instanceof Error&&e.message!=="no-token"?e.message:(id?"Gagal menyimpan pengingat.":"Failed to save reminder."))}
 };
 const y=cursor.getFullYear(),m=cursor.getMonth(), days=new Date(y,m+1,0).getDate(), offset=(new Date(y,m,1).getDay()+6)%7;
 const tx=useMemo(()=>sourceTx.flatMap(t=>{const d=parse(t.date);return d&&d.getFullYear()===y&&d.getMonth()===m?[{id:`tx-${t.sheetRow||t.date}-${t.description}`,date:keyOf(d),title:t.description||t.type,type:t.type,amount:Number(t.amount||0)}]:[]}),[sourceTx,y,m]);
 const rm=reminders.flatMap(r=>{const d=parse(r.date);if(!d)return[];if(d.getFullYear()===y&&d.getMonth()===m)return[r];if(r.recurringMonthly&&d.getDate()<=days)return[{...r,date:keyOf(new Date(y,m,d.getDate()))}];return[]});
 const events=(k:string)=>[...tx.filter(e=>e.date===k),...rm.filter(e=>e.date===k)], selectedEvents=events(selected);
 const save=(r:Reminder)=>{persist(editing?reminders.map(x=>x.id===editing.id?r:x):[...reminders,r],{action:"upsert",reminder:r});setOpen(false);setEditing(null);setSelected(r.date)};
 const month=cursor.toLocaleDateString(id?"id-ID":"en-US",{month:"long",year:"numeric"});
 const weekdays=id?["Sen","Sel","Rab","Kam","Jum","Sab","Min"]:["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
 // Daftar pengingat bulan ini (urut tanggal) untuk panel kanan, mengikuti mockup.
 const monthReminders=[...rm].sort((p,q)=>p.date.localeCompare(q.date));
 const listEvents=dayPicked?selectedEvents:monthReminders;
 const shortMonth=(k:string)=>new Date(k+"T00:00:00").toLocaleDateString(id?"id-ID":"en-US",{month:"short"});
 return <section className="wpm-card home-calendar flex h-full flex-col p-5">
  <div className="flex items-center justify-between gap-2"><button onClick={()=>{const n=new Date();setCursor(n);setSelected(keyOf(n));setDayPicked(false)}} className="text-[16px] font-semibold wpm-ink capitalize">{month}</button><div className="flex gap-1.5"><button aria-label={id?"Bulan sebelumnya":"Previous month"} onClick={()=>setCursor(new Date(y,m-1,1))} className="wpm-icon-btn !h-8 !w-8"><ChevronLeft size={16}/></button><button aria-label={id?"Bulan berikutnya":"Next month"} onClick={()=>setCursor(new Date(y,m+1,1))} className="wpm-icon-btn !h-8 !w-8"><ChevronRight size={16}/></button></div></div>
  <div className="mt-3 grid grid-cols-7 gap-y-0.5">{weekdays.map(d=><div key={d} className="py-1 text-center text-[11px] font-medium wpm-mut">{d}</div>)}{Array.from({length:Math.ceil((offset+days)/7)*7},(_,i)=>{const n=i-offset+1;if(n<1||n>days)return <div key={i} className="h-9"/>;const d=new Date(y,m,n),k=keyOf(d),es=events(k),today=k===keyOf(new Date()),sel=dayPicked&&k===selected;const hasRem=es.some(e=>!("type"in e)),hasIn=es.some(e=>"type"in e&&e.type==="Income"),hasOut=es.some(e=>"type"in e&&e.type==="Expense");return <button key={k} onClick={()=>{setSelected(k);setDayPicked(true)}} aria-label={d.toLocaleDateString(id?"id-ID":"en-US",{day:"numeric",month:"long"})} className="flex h-9 flex-col items-center justify-start bg-transparent"><span className={`flex h-7 w-7 items-center justify-center rounded-full text-[13px] wpm-num ${today?"wpm-today font-semibold":sel?"wpm-soft font-semibold wpm-ink":"wpm-ink2"}`}>{n}</span><span className="mt-0.5 flex h-1 gap-0.5">{hasRem&&<i className="h-1 w-1 rounded-full" style={{background:"var(--wpm-acc)"}}/>}{hasIn&&<i className="h-1 w-1 rounded-full bg-emerald-400"/>}{hasOut&&<i className="h-1 w-1 rounded-full bg-rose-400"/>}</span></button>})}</div>
  {syncError&&<p role="status" className="mt-2 rounded-lg px-2.5 py-1.5 text-[11px] wpm-warn">{syncError}</p>}
  <div className="mt-3 border-t pt-3 wpm-line flex-1">
   <div className="mb-1 flex items-center justify-between gap-2">{dayPicked?<button onClick={()=>setDayPicked(false)} className="flex items-center gap-1 text-[14px] font-semibold wpm-ink"><ChevronLeft size={15}/>{new Date(selected+"T00:00:00").toLocaleDateString(id?"id-ID":"en-US",{weekday:"short",day:"numeric",month:"short"})}</button>:<p className="text-[14px] font-semibold wpm-ink">{id?"Pengingat":"Reminders"}</p>}<button disabled={!synced} onClick={()=>{setEditing(null);setOpen(true)}} className="wpm-link inline-flex items-center gap-1 disabled:opacity-50"><Plus size={14}/>{id?"Pengingat":"Reminder"}</button></div>
   {listEvents.length?<div>{listEvents.slice(0,dayPicked?8:4).map(e=>{const isReminder=!("type" in e);const txEvent=isReminder?null:(e as any);const reminderEvent=isReminder?(e as Reminder):null;const day=new Date(e.date+"T00:00:00");return <div key={e.id+e.date} className="wpm-row !py-2.5">{!dayPicked&&<div className="w-9 shrink-0 text-center leading-none"><p className="text-[15px] font-semibold wpm-ink wpm-num">{day.getDate()}</p><p className="mt-1 text-[10.5px] wpm-mut">{shortMonth(e.date)}</p></div>}{dayPicked&&<span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg wpm-soft wpm-mut">{isReminder?<Bell size={13}/>:txEvent?.type==="Income"?"+":"−"}</span>}<button type="button" disabled={!isReminder} onClick={()=>{if(reminderEvent){setEditing(reminders.find(x=>x.id===reminderEvent.id)||reminderEvent);setOpen(true)}}} className="min-w-0 flex-1 bg-transparent text-left"><p className="truncate text-[13.5px] wpm-ink">{e.title}</p>{dayPicked&&<p className="text-[11px] wpm-mut">{isReminder?kinds[reminderEvent!.kind][id?0:1]:(txEvent?.type==="Income"?(id?"Pemasukan":"Income"):(id?"Pengeluaran":"Expense"))}</p>}</button>{Number(e.amount||0)>0&&<span className={`shrink-0 text-[13px] font-semibold wpm-num ${isReminder?"wpm-ink":txEvent?.type==="Income"?"wpm-up":"wpm-ink"}`}>{isReminder?"":txEvent?.type==="Income"?"+":"−"}{formatRupiah(Number(e.amount))}</span>}</div>})}</div>:<p className="py-3 text-[12px] wpm-mut">{dayPicked?(id?"Belum ada aktivitas atau pengingat di tanggal ini.":"No activity or reminder on this date."):(id?"Belum ada pengingat bulan ini. Tambahkan tagihan, cicilan, atau premi supaya tidak lupa.":"No reminders this month yet.")}</p>}
  </div>
  {open&&<ReminderModal id={id} initialDate={selected} reminder={editing} onClose={()=>{setOpen(false);setEditing(null)}} onSave={save} onDelete={editing?()=>{persist(reminders.filter(x=>x.id!==editing.id),{action:"delete",id:editing.id});setOpen(false);setEditing(null)}:undefined}/>}
 </section>
}

function ReminderModal({id,initialDate,reminder,onClose,onSave,onDelete}:{id:boolean;initialDate:string;reminder:Reminder|null;onClose:()=>void;onSave:(r:Reminder)=>void;onDelete?:()=>void}){
 const [title,setTitle]=useState(reminder?.title||""),[date,setDate]=useState(reminder?.date||initialDate),[amount,setAmount]=useState(reminder?.amount?String(reminder.amount):""),[kind,setKind]=useState<Reminder["kind"]>(reminder?.kind||"bill"),[monthly,setMonthly]=useState(!!reminder?.recurringMonthly);
 return <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/35 p-4 sm:items-center"><div className="w-full max-w-md rounded-3xl bg-white p-4 shadow-2xl"><div className="mb-4 flex items-center justify-between"><div><h3 className="text-[16px] font-semibold text-forest-900">{reminder?(id?"Edit Pengingat":"Edit Reminder"):(id?"Tambah Pengingat":"Add Reminder")}</h3><p className="text-[10.5px] text-charcoal/45">{id?"Atur jadwal pembayaran yang ingin kamu ingat.":"Set a payment schedule you want to remember."}</p></div><button onClick={onClose}><X size={18}/></button></div><div className="space-y-3"><input value={title} onChange={e=>setTitle(e.target.value)} placeholder={id?"Contoh: Premi kesehatan / Netflix / Cicilan KPR":"e.g. Insurance premium / Netflix / Mortgage"} className="w-full rounded-xl border border-charcoal/10 px-3 py-2.5 text-[12px]"/><div className="grid grid-cols-2 gap-2"><input type="date" value={date} onChange={e=>setDate(e.target.value)} className="rounded-xl border border-charcoal/10 px-3 py-2.5 text-[12px]"/><input inputMode="numeric" value={amount} onChange={e=>setAmount(e.target.value.replace(/\D/g,""))} placeholder="Nominal" className="rounded-xl border border-charcoal/10 px-3 py-2.5 text-[12px]"/></div><div className="grid grid-cols-5 gap-1.5">{(Object.keys(kinds) as Reminder["kind"][]).map(k=><button key={k} onClick={()=>setKind(k)} className={`rounded-xl border px-1 py-2 text-[9px] font-semibold ${kind===k?"border-forest-200 bg-forest-50 text-forest-700":"border-charcoal/8 text-charcoal/50"}`}>{kinds[k][id?0:1]}</button>)}</div><label className="flex items-center gap-2 rounded-xl bg-forest-50/60 px-3 py-2.5 text-[11px] font-medium"><input type="checkbox" checked={monthly} onChange={e=>setMonthly(e.target.checked)}/>{id?"Ulangi setiap bulan":"Repeat monthly"}</label></div><div className="mt-4 flex justify-between"><div>{onDelete&&<button onClick={onDelete} className="rounded-full px-3 py-2 text-[11px] font-semibold text-rose-500">{id?"Hapus":"Delete"}</button>}</div><div className="flex gap-2"><button onClick={onClose} className="rounded-full border px-4 py-2 text-[11px]">{id?"Batal":"Cancel"}</button><button disabled={!title.trim()||!date} onClick={()=>onSave({id:reminder?.id||`rem-${Date.now()}`,title:title.trim(),date,amount:Number(amount)||undefined,kind,recurringMonthly:monthly})} className="rounded-full bg-forest-900 px-4 py-2 text-[11px] font-semibold text-white disabled:opacity-40">{id?"Simpan":"Save"}</button></div></div></div></div>
}