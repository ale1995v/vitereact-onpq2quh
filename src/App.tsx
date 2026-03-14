// @ts-nocheck
import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import { db } from "./firebase";
import { ref, onValue, set, push, remove, update } from "firebase/database";

const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Syne:wght@600;700;800&display=swap');
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #080a12; display: flex; justify-content: center; min-height: 100vh; }
  .tap { transition: all .12s; cursor: pointer; }
  .tap:active { transform: scale(.96); opacity: .85; }
  .fade { animation: fd .3s ease; }
  @keyframes fd { from { opacity:0; transform:translateY(10px); } to { opacity:1; transform:translateY(0); } }
  input[type=date]::-webkit-calendar-picker-indicator { filter: invert(0.5); }
  input[type=time]::-webkit-calendar-picker-indicator { filter: invert(0.5); }
  select option { background: #1e2130; }
  ::-webkit-scrollbar { width: 3px; }
  ::-webkit-scrollbar-thumb { background: #f59e0b; border-radius: 2px; }
`;

const S = {
  shell:    { fontFamily:"'DM Mono','Courier New',monospace", background:"#080a12", minHeight:"100vh", color:"#f0ede8", display:"flex", flexDirection:"column", width:"100%", maxWidth:480, position:"relative" },
  header:   { padding:"14px 18px", borderBottom:"1px solid #1a1d2e", display:"flex", alignItems:"center", justifyContent:"space-between", position:"sticky", top:0, background:"#080a12", zIndex:50 },
  page:     { padding:16 },
  card:     { background:"#1a1d2e", border:"1px solid #2e3248", borderRadius:14 },
  label:    { fontSize:11, color:"#555", letterSpacing:".1em", textTransform:"uppercase" },
  input:    { display:"block", width:"100%", padding:"12px 14px", background:"#0d0f1a", border:"1px solid #2e3248", borderRadius:10, color:"#f0ede8", fontSize:15, fontFamily:"'DM Mono',monospace", marginTop:6, outline:"none" },
  btnAmber: { background:"#f59e0b", color:"#080a12", border:"none", borderRadius:10, fontSize:14, fontFamily:"Syne,sans-serif", fontWeight:800, cursor:"pointer" },
  btnGreen: { background:"#22c55e", color:"#fff", border:"none", borderRadius:12, fontSize:14, fontWeight:700, fontFamily:"Syne,sans-serif", cursor:"pointer", padding:13, flex:1 },
  btnRed:   { background:"#ef4444", color:"#fff", border:"none", borderRadius:12, fontSize:14, fontWeight:700, fontFamily:"Syne,sans-serif", cursor:"pointer", padding:13, flex:1 },
  btnGhost: { background:"#1a1d2e", color:"#888", border:"1px solid #2e3248", borderRadius:10, fontSize:13, cursor:"pointer", padding:"10px 14px", fontFamily:"'DM Mono',monospace" },
  pill:     { padding:"7px 14px", borderRadius:20, fontSize:13, fontFamily:"Syne,sans-serif", fontWeight:600, border:"1px solid #2e3248", cursor:"pointer" },
};

function pad(n) { return String(n).padStart(2,"0"); }
function msToHHMM(ms) { if(!ms||ms<=0) return "0:00"; const m=Math.floor(ms/60000); return Math.floor(m/60)+":"+pad(m%60); }
function msToH(ms) { return ((ms||0)/3600000).toFixed(2); }
function fmtTime(ts) { return ts ? new Date(ts).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}) : "--"; }
function fmtDate(ts) { return ts ? new Date(ts).toLocaleDateString([],{weekday:"short",month:"short",day:"numeric"}) : "--"; }
function fmtDateFull(ts) { return ts ? new Date(ts).toLocaleDateString([],{month:"short",day:"numeric",year:"numeric"}) : "--"; }
function todayStart() { const d=new Date(); d.setHours(0,0,0,0); return d.getTime(); }
function weekStart()  { const d=new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate()-d.getDay()); return d.getTime(); }
function monthStart() { const d=new Date(); return new Date(d.getFullYear(),d.getMonth(),1).getTime(); }
function rangeStart(p) { return {today:todayStart(),week:weekStart(),month:monthStart(),all:0}[p]||0; }
function objToArr(obj) { if(!obj) return []; return Object.entries(obj).map(([firebaseKey,val])=>({...val,firebaseKey})); }

export default function App() {
  const [employees, setEmployees] = useState([]);
  const [entries,   setEntries]   = useState([]);
  const [clockIns,  setClockIns]  = useState({});
  const [session,   setSession]   = useState(null);
  const [tick,      setTick]      = useState(Date.now());
  const [toast,     setToast]     = useState(null);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    const unsubEmps = onValue(ref(db,"employees"), snap => { setEmployees(objToArr(snap.val())); setLoading(false); });
    const unsubEnts = onValue(ref(db,"entries"),   snap => setEntries(objToArr(snap.val())));
    const unsubCIs  = onValue(ref(db,"clockIns"),  snap => setClockIns(snap.val()||{}));
    const timer = setInterval(()=>setTick(Date.now()),1000);
    return () => { unsubEmps(); unsubEnts(); unsubCIs(); clearInterval(timer); };
  }, []);

  function showToast(msg,color) { setToast({msg,color:color||"#22c55e"}); setTimeout(()=>setToast(null),3000); }

  function clockIn(empId) {
    set(ref(db,"clockIns/"+empId), Date.now());
    showToast(employees.find(e=>e.id===empId)?.name+" clocked in ✓");
  }
  function clockOut(empId) {
    const start=clockIns[empId]; if(!start) return;
    const duration=Date.now()-start;
    push(ref(db,"entries"),{empId,start,end:Date.now(),duration,note:"",manual:false});
    remove(ref(db,"clockIns/"+empId));
    showToast(employees.find(e=>e.id===empId)?.name+" — "+msToHHMM(duration)+" logged","#f59e0b");
  }
  function addEntry(entry)        { push(ref(db,"entries"),entry); showToast("Entry saved ✓"); }
  function delEntry(firebaseKey)  { remove(ref(db,"entries/"+firebaseKey)); showToast("Entry removed","#ef4444"); }
  function addEmployee(emp)       { push(ref(db,"employees"),emp); showToast(emp.name+" added ✓"); }
  function removeEmployee(fk)     { remove(ref(db,"employees/"+fk)); showToast("Employee removed","#ef4444"); }
  function updateRate(fk,rate)    { update(ref(db,"employees/"+fk),{hourlyRate:rate}); showToast("Rate updated ✓"); }

  if (loading) return <LoadingScreen />;

  if (employees.length===0) return (
    <SeedScreen onSeed={()=>{
      [{id:1,name:"Alex Rivera",role:"Developer",hourlyRate:35,pin:"1111",color:"#6ee7b7"},
       {id:2,name:"Sam Chen",role:"Designer",hourlyRate:30,pin:"2222",color:"#93c5fd"},
       {id:3,name:"Jordan Lee",role:"Project Manager",hourlyRate:40,pin:"3333",color:"#fca5a5"},
       {id:4,name:"Taylor Brooks",role:"QA Engineer",hourlyRate:28,pin:"4444",color:"#fde68a"}]
      .forEach(emp=>push(ref(db,"employees"),emp));
      showToast("Team loaded ✓");
    }} />
  );

  if (!session) return <LoginScreen employees={employees} onLogin={setSession} />;

  if (session.role==="manager") return (
    <ManagerApp
      employees={employees} entries={entries} clockIns={clockIns} tick={tick}
      onClockIn={clockIn} onClockOut={clockOut} onAddEntry={addEntry} onDelEntry={delEntry}
      onAddEmployee={addEmployee} onRemoveEmployee={removeEmployee} onUpdateRate={updateRate}
      toast={toast} showToast={showToast} onLogout={()=>setSession(null)}
    />
  );

  const emp=employees.find(e=>e.id===session.empId);
  return (
    <EmployeeApp emp={emp} entries={entries.filter(e=>e.empId===session.empId)}
      clockIns={clockIns} tick={tick} onClockIn={clockIn} onClockOut={clockOut}
      onAddEntry={addEntry} onDelEntry={delEntry}
      toast={toast} showToast={showToast} onLogout={()=>setSession(null)}
    />
  );
}

function LoadingScreen() {
  return (
    <div style={{minHeight:"100vh",background:"#080a12",display:"grid",placeItems:"center",fontFamily:"Syne,sans-serif",width:"100%"}}>
      <style>{GLOBAL_CSS}</style>
      <div style={{textAlign:"center"}}>
        <div style={{width:60,height:60,background:"#f59e0b",borderRadius:16,display:"grid",placeItems:"center",fontSize:28,margin:"0 auto 20px"}}>⏱</div>
        <div style={{color:"#fff",fontSize:20,fontWeight:800,letterSpacing:".04em"}}>TIMETRACK</div>
        <div style={{color:"#555",fontSize:13,marginTop:8}}>Connecting…</div>
        <style>{`@keyframes pulse{0%,100%{opacity:.3}50%{opacity:1}}`}</style>
        <div style={{width:40,height:3,background:"#f59e0b",borderRadius:2,margin:"16px auto 0",animation:"pulse 1s infinite"}}/>
      </div>
    </div>
  );
}

function SeedScreen({onSeed}) {
  return (
    <div style={{minHeight:"100vh",background:"#080a12",display:"grid",placeItems:"center",fontFamily:"Syne,sans-serif",padding:24,width:"100%"}}>
      <style>{GLOBAL_CSS}</style>
      <div style={{textAlign:"center",maxWidth:380}}>
        <div style={{width:60,height:60,background:"#f59e0b",borderRadius:16,display:"grid",placeItems:"center",fontSize:28,margin:"0 auto 20px"}}>⏱</div>
        <div style={{color:"#fff",fontSize:22,fontWeight:800,marginBottom:8}}>TIMETRACK</div>
        <div style={{color:"#555",fontSize:13,marginBottom:28,lineHeight:1.6}}>Firebase connected! Load demo team or start fresh.</div>
        <button className="tap" onClick={onSeed} style={{width:"100%",padding:16,background:"#f59e0b",color:"#080a12",border:"none",borderRadius:12,fontSize:15,fontFamily:"Syne,sans-serif",fontWeight:800,cursor:"pointer",marginBottom:10}}>Load Demo Team</button>
        <button className="tap" onClick={onSeed} style={{width:"100%",padding:14,background:"#1a1d2e",color:"#888",border:"1px solid #2e3248",borderRadius:12,fontSize:14,cursor:"pointer",fontFamily:"'DM Mono',monospace"}}>Skip — Add my own team</button>
      </div>
    </div>
  );
}

function LoginScreen({employees,onLogin}) {
  const [mode,setMode]=useState(null);
  const [selEmp,setSelEmp]=useState("");
  const [pin,setPin]=useState("");
  const [mpwd,setMpwd]=useState("");
  const [err,setErr]=useState("");

  function tryManager() { if(mpwd==="admin123") onLogin({role:"manager"}); else setErr("Wrong password"); }
  function tryEmployee() {
    const emp=employees.find(e=>e.firebaseKey===selEmp);
    if(!emp){setErr("Select your name");return;}
    if(emp.pin===pin) onLogin({role:"employee",empId:emp.id,empFirebaseKey:emp.firebaseKey});
    else setErr("Wrong PIN");
  }

  return (
    <div style={{minHeight:"100vh",background:"#080a12",display:"flex",alignItems:"center",justifyContent:"center",padding:24,fontFamily:"'DM Mono',monospace",width:"100%"}}>
      <style>{GLOBAL_CSS}</style>
      <div style={{width:"100%",maxWidth:400}}>
        <div style={{textAlign:"center",marginBottom:48}}>
          <div style={{width:64,height:64,background:"#f59e0b",borderRadius:18,display:"grid",placeItems:"center",fontSize:30,margin:"0 auto 16px"}}>⏱</div>
          <div style={{fontFamily:"Syne,sans-serif",fontWeight:800,fontSize:30,color:"#fff",letterSpacing:".04em"}}>TIMETRACK</div>
          <div style={{fontSize:12,color:"#444",letterSpacing:".14em",marginTop:6}}>WORKFORCE MANAGEMENT</div>
        </div>
        {!mode&&(
          <div className="fade" style={{display:"flex",flexDirection:"column",gap:14}}>
            <div style={{fontSize:12,color:"#555",textAlign:"center",letterSpacing:".1em",marginBottom:4}}>SIGN IN AS</div>
            <button className="tap" onClick={()=>setMode("manager")} style={{padding:20,background:"#f59e0b",color:"#080a12",border:"none",borderRadius:14,fontSize:17,fontFamily:"Syne,sans-serif",fontWeight:800,cursor:"pointer"}}>👔 MANAGER</button>
            <button className="tap" onClick={()=>setMode("employee")} style={{padding:20,background:"#1a1d2e",color:"#c8c5bf",border:"1px solid #2e3248",borderRadius:14,fontSize:17,fontFamily:"Syne,sans-serif",fontWeight:700,cursor:"pointer"}}>👤 EMPLOYEE</button>
          </div>
        )}
        {mode==="manager"&&(
          <div className="fade">
            <div style={{fontFamily:"Syne,sans-serif",fontWeight:700,fontSize:20,color:"#fff",marginBottom:24,textAlign:"center"}}>Manager Login</div>
            <input type="password" placeholder="Enter password" value={mpwd} onChange={e=>{setMpwd(e.target.value);setErr("");}} onKeyDown={e=>e.key==="Enter"&&tryManager()}
              style={{display:"block",width:"100%",padding:"16px",background:"#1a1d2e",border:"1px solid #2e3248",borderRadius:12,color:"#f0ede8",fontSize:16,fontFamily:"'DM Mono',monospace",marginBottom:12,outline:"none"}}/>
            {err&&<div style={{color:"#ef4444",fontSize:13,marginBottom:10}}>{err}</div>}
            <button className="tap" onClick={tryManager} style={{width:"100%",padding:15,background:"#f59e0b",color:"#080a12",border:"none",borderRadius:12,fontSize:16,fontFamily:"Syne,sans-serif",fontWeight:800,cursor:"pointer"}}>ENTER</button>
            <button className="tap" onClick={()=>{setMode(null);setErr("");}} style={{width:"100%",padding:13,background:"none",color:"#555",border:"none",fontSize:14,cursor:"pointer",marginTop:8}}>← Back</button>
          </div>
        )}
        {mode==="employee"&&(
          <div className="fade">
            <div style={{fontFamily:"Syne,sans-serif",fontWeight:700,fontSize:20,color:"#fff",marginBottom:24,textAlign:"center"}}>Employee Login</div>
            <select value={selEmp} onChange={e=>{setSelEmp(e.target.value);setErr("");}}
              style={{display:"block",width:"100%",padding:"16px",background:"#1a1d2e",border:"1px solid #2e3248",borderRadius:12,color:selEmp?"#f0ede8":"#666",fontSize:15,fontFamily:"'DM Mono',monospace",marginBottom:12,outline:"none"}}>
              <option value="">Select your name…</option>
              {employees.map(e=><option key={e.firebaseKey} value={e.firebaseKey}>{e.name}</option>)}
            </select>
            <input type="password" placeholder="Your PIN" maxLength={4} value={pin} onChange={e=>{setPin(e.target.value);setErr("");}} onKeyDown={e=>e.key==="Enter"&&tryEmployee()}
              style={{display:"block",width:"100%",padding:"16px",background:"#1a1d2e",border:"1px solid #2e3248",borderRadius:12,color:"#f0ede8",fontSize:26,letterSpacing:"0.4em",textAlign:"center",fontFamily:"'DM Mono',monospace",marginBottom:12,outline:"none"}}/>
            {err&&<div style={{color:"#ef4444",fontSize:13,marginBottom:10}}>{err}</div>}
            <button className="tap" onClick={tryEmployee} style={{width:"100%",padding:15,background:"#f59e0b",color:"#080a12",border:"none",borderRadius:12,fontSize:16,fontFamily:"Syne,sans-serif",fontWeight:800,cursor:"pointer"}}>SIGN IN</button>
            <button className="tap" onClick={()=>{setMode(null);setErr("");setPin("");}} style={{width:"100%",padding:13,background:"none",color:"#555",border:"none",fontSize:14,cursor:"pointer",marginTop:8}}>← Back</button>
          </div>
        )}
      </div>
    </div>
  );
}

function ManagerApp({employees,entries,clockIns,tick,onClockIn,onClockOut,onAddEntry,onDelEntry,onAddEmployee,onRemoveEmployee,onUpdateRate,toast,showToast,onLogout}) {
  const [tab,setTab]=useState("overview");
  const [selEmp,setSelEmp]=useState(null);
  const [period,setPeriod]=useState("week");
  const [modal,setModal]=useState(null);
  const [manForm,setManForm]=useState({empId:"",date:"",start:"",end:"",note:""});
  const [newEmp,setNewEmp]=useState({name:"",role:"",hourlyRate:"",pin:"",color:"#a78bfa"});
  const [editRate,setEditRate]=useState({});

  function getMs(empId,p){return entries.filter(e=>e.empId===empId&&e.start>=rangeStart(p)).reduce((a,e)=>a+e.duration,0);}

  function exportXLSX(){
    const from=rangeStart(period);
    const wb=XLSX.utils.book_new();
    const sumRows=[["PAYROLL REPORT","Period: "+period.toUpperCase(),"Generated: "+new Date().toLocaleString(),"",""],[]
      ,["Employee","Role","Rate ($/hr)","Hours","Gross Pay ($)"]];
    let grand=0;
    employees.forEach(emp=>{
      const ms=entries.filter(e=>e.empId===emp.id&&e.start>=from).reduce((a,e)=>a+e.duration,0);
      const h=parseFloat(msToH(ms));const pay=parseFloat((h*emp.hourlyRate).toFixed(2));grand+=pay;
      sumRows.push([emp.name,emp.role,emp.hourlyRate,h,pay]);
    });
    sumRows.push(["","","","TOTAL",parseFloat(grand.toFixed(2))]);
    const ws1=XLSX.utils.aoa_to_sheet(sumRows);
    ws1["!cols"]=[22,20,12,10,14].map(w=>({wch:w}));
    XLSX.utils.book_append_sheet(wb,ws1,"Payroll Summary");
    const det=[["Employee","Role","Date","Clock In","Clock Out","Duration","Hours","Rate","Pay ($)","Note","Type"]];
    employees.forEach(emp=>{
      entries.filter(e=>e.empId===emp.id&&e.start>=from).sort((a,b)=>a.start-b.start).forEach(e=>{
        const h=parseFloat(msToH(e.duration));
        det.push([emp.name,emp.role,fmtDateFull(e.start),fmtTime(e.start),fmtTime(e.end),msToHHMM(e.duration),h,emp.hourlyRate,parseFloat((h*emp.hourlyRate).toFixed(2)),e.note||"",e.manual?"Manual":"Clock"]);
      });
    });
    const ws2=XLSX.utils.aoa_to_sheet(det);
    ws2["!cols"]=[22,18,14,10,10,12,10,10,10,20,10].map(w=>({wch:w}));
    XLSX.utils.book_append_sheet(wb,ws2,"Time Entries");
    XLSX.writeFile(wb,"payroll_"+period+"_"+new Date().toISOString().slice(0,10)+".xlsx");
    showToast("📊 XLSX ready!","#6366f1");
  }

  function submitManual(){
    const{empId,date,start,end,note}=manForm;
    if(!empId||!date||!start||!end){showToast("Fill all fields","#ef4444");return;}
    const s=new Date(date+"T"+start).getTime(),e=new Date(date+"T"+end).getTime();
    if(e<=s){showToast("End must be after start","#ef4444");return;}
    const emp=employees.find(e=>e.firebaseKey===empId||String(e.id)===String(empId));
    onAddEntry({empId:emp?.id,start:s,end:e,duration:e-s,note,manual:true});
    setManForm({empId:"",date:"",start:"",end:"",note:""});setModal(null);
  }

  function submitNewEmp(){
    const{name,role,hourlyRate,pin,color}=newEmp;
    if(!name||!role||!hourlyRate||pin.length!==4){showToast("All fields required — PIN must be 4 digits","#ef4444");return;}
    onAddEmployee({id:Date.now(),name,role,hourlyRate:parseFloat(hourlyRate),pin,color});
    setNewEmp({name:"",role:"",hourlyRate:"",pin:"",color:"#a78bfa"});setModal(null);
  }

  const activeCount=Object.keys(clockIns).length;
  const weekPay=employees.reduce((a,emp)=>a+(getMs(emp.id,"week")/3600000)*emp.hourlyRate,0);
  const tabs=[{id:"overview",icon:"⬛",label:"Overview"},{id:"sheets",icon:"📋",label:"Timesheets"},{id:"report",icon:"📊",label:"Payroll"},{id:"team",icon:"👥",label:"Team"}];

  return(
    <div style={S.shell}>
      <style>{GLOBAL_CSS}</style>
      <div style={S.header}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <div style={{width:34,height:34,background:"#f59e0b",borderRadius:8,display:"grid",placeItems:"center",fontSize:18}}>⏱</div>
          <div>
            <div style={{fontFamily:"Syne,sans-serif",fontWeight:800,fontSize:16,color:"#fff",letterSpacing:".04em"}}>TIMETRACK</div>
            <div style={{fontSize:10,color:"#f59e0b",letterSpacing:".1em"}}>MANAGER</div>
          </div>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          {activeCount>0&&<div style={{background:"#f59e0b",borderRadius:20,padding:"3px 10px",fontSize:11,color:"#080a12",fontWeight:700}}>● {activeCount} LIVE</div>}
          <button className="tap" onClick={onLogout} style={{background:"#1a1d2e",border:"1px solid #2e3248",color:"#888",borderRadius:8,padding:"6px 12px",fontSize:12,cursor:"pointer",fontFamily:"'DM Mono',monospace"}}>Logout</button>
        </div>
      </div>

      <div style={{flex:1,overflowY:"auto",paddingBottom:90}}>
        {tab==="overview"&&(
          <div style={S.page}>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:20}}>
              {[{label:"WEEK PAYROLL",val:"$"+weekPay.toFixed(2),sub:"est. gross",accent:true},{label:"ACTIVE NOW",val:activeCount,sub:"clocked in"},{label:"TEAM SIZE",val:employees.length,sub:"employees"},{label:"WEEK ENTRIES",val:entries.filter(e=>e.start>=rangeStart("week")).length,sub:"entries"}]
                .map((item,i)=>(
                <div key={i} style={{...S.card,borderColor:item.accent?"#f59e0b":"#2e3248",padding:"14px 16px"}}>
                  <div style={{fontSize:10,color:"#555",letterSpacing:".1em"}}>{item.label}</div>
                  <div style={{fontSize:item.accent?22:24,fontFamily:"Syne,sans-serif",fontWeight:800,color:item.accent?"#f59e0b":"#fff",marginTop:4}}>{item.val}</div>
                  <div style={{fontSize:11,color:"#555",marginTop:2}}>{item.sub}</div>
                </div>
              ))}
            </div>
            {employees.map(emp=>{
              const active=!!clockIns[emp.id];
              const elapsed=active?tick-clockIns[emp.id]:0;
              const todayMs=getMs(emp.id,"today")+(active?elapsed:0);
              const weekMs=getMs(emp.id,"week")+(active?elapsed:0);
              const weekPay2=(weekMs/3600000*emp.hourlyRate).toFixed(2);
              return(
                <div key={emp.firebaseKey} style={{...S.card,marginBottom:10,padding:16,borderColor:active?"#f59e0b":"#2e3248",transition:"border-color .3s"}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:10}}>
                    <div style={{display:"flex",alignItems:"center",gap:10}}>
                      <Avatar emp={emp} size={36}/>
                      <div>
                        <div style={{fontFamily:"Syne,sans-serif",fontWeight:700,fontSize:15,color:"#fff"}}>{emp.name}</div>
                        <div style={{fontSize:11,color:"#666",marginTop:1}}>{emp.role} · <span style={{color:"#f59e0b"}}>${emp.hourlyRate}/hr</span></div>
                      </div>
                    </div>
                    {active&&<div style={{background:"#f59e0b22",border:"1px solid #f59e0b",borderRadius:20,padding:"3px 10px",fontSize:11,color:"#f59e0b",fontWeight:700}}>● LIVE</div>}
                  </div>
                  {active&&(
                    <div style={{background:"#080a12",borderRadius:10,padding:10,textAlign:"center",marginBottom:10}}>
                      <div style={{fontSize:10,color:"#555",letterSpacing:".1em"}}>SESSION</div>
                      <div style={{fontSize:28,color:"#f59e0b",fontFamily:"Syne,sans-serif",fontWeight:800,letterSpacing:".06em"}}><LiveTimer ms={elapsed}/></div>
                      <div style={{fontSize:11,color:"#555"}}>since {fmtTime(clockIns[emp.id])}</div>
                    </div>
                  )}
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8,marginBottom:12}}>
                    {[["TODAY",msToHHMM(todayMs)],["WEEK HRS",msToHHMM(weekMs)],["WEEK PAY","$"+weekPay2]].map(([l,v])=>(
                      <div key={l} style={{background:"#080a12",borderRadius:8,padding:"8px 10px"}}>
                        <div style={{fontSize:9,color:"#555",letterSpacing:".1em"}}>{l}</div>
                        <div style={{fontSize:14,color:l==="WEEK PAY"?"#f59e0b":"#f0ede8",fontFamily:"Syne,sans-serif",fontWeight:700,marginTop:2}}>{v}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{display:"flex",gap:8}}>
                    {!active?<button className="tap" onClick={()=>onClockIn(emp.id)} style={S.btnGreen}>CLOCK IN</button>
                            :<button className="tap" onClick={()=>onClockOut(emp.id)} style={S.btnRed}>CLOCK OUT</button>}
                    <button className="tap" onClick={()=>{setManForm(f=>({...f,empId:emp.firebaseKey}));setModal("manual");}} style={S.btnGhost}>+ Entry</button>
                    <button className="tap" onClick={()=>{setSelEmp(emp.firebaseKey);setTab("sheets");}} style={S.btnGhost}>Sheet</button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab==="sheets"&&(
          <div style={S.page}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
              <div style={{fontFamily:"Syne,sans-serif",fontWeight:800,fontSize:20,color:"#fff"}}>Timesheets</div>
              <button className="tap" onClick={()=>setModal("manual")} style={{...S.btnAmber,padding:"8px 14px",fontSize:13}}>+ Manual</button>
            </div>
            <div style={{display:"flex",gap:8,overflowX:"auto",paddingBottom:8,marginBottom:16}}>
              <button className="tap" onClick={()=>setSelEmp(null)} style={{...S.pill,background:!selEmp?"#f59e0b":"#1a1d2e",color:!selEmp?"#080a12":"#888",flexShrink:0}}>All</button>
              {employees.map(e=>(
                <button key={e.firebaseKey} className="tap" onClick={()=>setSelEmp(selEmp===e.firebaseKey?null:e.firebaseKey)}
                  style={{...S.pill,background:selEmp===e.firebaseKey?e.color+"33":"#1a1d2e",color:selEmp===e.firebaseKey?e.color:"#888",border:"1px solid "+(selEmp===e.firebaseKey?e.color:"#2e3248"),flexShrink:0}}>
                  {e.name.split(" ")[0]}
                </button>
              ))}
            </div>
            {(selEmp?employees.filter(e=>e.firebaseKey===selEmp):employees).map(emp=>{
              const empEnt=entries.filter(e=>e.empId===emp.id).sort((a,b)=>b.start-a.start);
              return(
                <div key={emp.firebaseKey} style={{...S.card,marginBottom:12,overflow:"hidden"}}>
                  <div style={{padding:"12px 16px",borderBottom:"1px solid #1e2130",display:"flex",justifyContent:"space-between",alignItems:"center",background:"#0f1120"}}>
                    <div style={{display:"flex",alignItems:"center",gap:10}}>
                      <Avatar emp={emp} size={28}/>
                      <div>
                        <span style={{fontFamily:"Syne,sans-serif",fontWeight:700,color:"#fff",fontSize:14}}>{emp.name}</span>
                        <span style={{fontSize:11,color:"#555",marginLeft:8}}>{empEnt.length} entries · {msToHHMM(empEnt.reduce((a,e)=>a+e.duration,0))} total</span>
                      </div>
                    </div>
                    <div style={{fontSize:14,color:"#f59e0b",fontFamily:"Syne,sans-serif",fontWeight:700}}>${emp.hourlyRate}/hr</div>
                  </div>
                  {empEnt.length===0&&<div style={{padding:20,color:"#555",textAlign:"center",fontSize:13}}>No entries yet</div>}
                  {empEnt.map(e=>{
                    const h=parseFloat(msToH(e.duration));const pay=(h*emp.hourlyRate).toFixed(2);
                    return(
                      <div key={e.firebaseKey} style={{padding:"12px 16px",borderBottom:"1px solid #0d0f18",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                        <div style={{flex:1}}>
                          <div style={{fontSize:13,color:"#c8c5bf"}}>{fmtDate(e.start)}</div>
                          <div style={{fontSize:12,color:"#555",marginTop:2}}>{fmtTime(e.start)} → {fmtTime(e.end)}{e.manual?" · manual":""}</div>
                          {e.note?<div style={{fontSize:11,color:"#888",marginTop:1,fontStyle:"italic"}}>{e.note}</div>:null}
                        </div>
                        <div style={{textAlign:"right",marginRight:12}}>
                          <div style={{fontSize:15,color:"#f59e0b",fontFamily:"Syne,sans-serif",fontWeight:700}}>{msToHHMM(e.duration)}</div>
                          <div style={{fontSize:12,color:"#888"}}>${pay}</div>
                        </div>
                        <button className="tap" onClick={()=>onDelEntry(e.firebaseKey)} style={{background:"none",border:"none",color:"#444",fontSize:18,cursor:"pointer",padding:"4px 8px"}}>✕</button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        )}

        {tab==="report"&&(
          <div style={S.page}>
            <div style={{fontFamily:"Syne,sans-serif",fontWeight:800,fontSize:20,color:"#fff",marginBottom:4}}>Payroll Report</div>
            <div style={{fontSize:12,color:"#555",marginBottom:20}}>Export and send to main office</div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:6,marginBottom:20}}>
              {["today","week","month","all"].map(p=>(
                <button key={p} className="tap" onClick={()=>setPeriod(p)}
                  style={{padding:"10px 4px",background:period===p?"#f59e0b":"#1a1d2e",color:period===p?"#080a12":"#888",border:"1px solid "+(period===p?"#f59e0b":"#2e3248"),borderRadius:10,fontSize:12,fontFamily:"Syne,sans-serif",fontWeight:600,cursor:"pointer",textTransform:"capitalize"}}>
                  {p==="all"?"All Time":p.charAt(0).toUpperCase()+p.slice(1)}
                </button>
              ))}
            </div>
            {employees.map(emp=>{
              const ms=entries.filter(e=>e.empId===emp.id&&e.start>=rangeStart(period)).reduce((a,e)=>a+e.duration,0);
              const hrs=parseFloat(msToH(ms));const pay=(hrs*emp.hourlyRate).toFixed(2);
              return(
                <div key={emp.firebaseKey} style={{...S.card,padding:"14px 16px",marginBottom:10,display:"flex",alignItems:"center",gap:12}}>
                  <Avatar emp={emp} size={38}/>
                  <div style={{flex:1}}>
                    <div style={{fontFamily:"Syne,sans-serif",fontWeight:700,color:"#fff",fontSize:15}}>{emp.name}</div>
                    <div style={{fontSize:11,color:"#666",marginTop:1}}>{emp.role} · ${emp.hourlyRate}/hr</div>
                  </div>
                  <div style={{textAlign:"right"}}>
                    <div style={{fontSize:20,color:"#f59e0b",fontFamily:"Syne,sans-serif",fontWeight:800}}>${pay}</div>
                    <div style={{fontSize:12,color:"#888",marginTop:1}}>{msToHHMM(ms)} · {hrs}h</div>
                  </div>
                </div>
              );
            })}
            <div style={{...S.card,padding:16,margin:"16px 0",borderColor:"#f59e0b",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <div style={{fontFamily:"Syne,sans-serif",fontWeight:800,color:"#fff",fontSize:16}}>TOTAL PAYROLL</div>
              <div style={{fontFamily:"Syne,sans-serif",fontWeight:800,color:"#f59e0b",fontSize:28}}>
                ${employees.reduce((a,emp)=>{const ms=entries.filter(e=>e.empId===emp.id&&e.start>=rangeStart(period)).reduce((s,e)=>s+e.duration,0);return a+parseFloat(msToH(ms))*emp.hourlyRate;},0).toFixed(2)}
              </div>
            </div>
            <button className="tap" onClick={exportXLSX} style={{...S.btnAmber,width:"100%",padding:16,fontSize:16,borderRadius:14,display:"flex",alignItems:"center",justifyContent:"center",gap:10}}>
              <span style={{fontSize:22}}>📊</span> Download XLSX to Email
            </button>
            <div style={{fontSize:12,color:"#555",textAlign:"center",marginTop:10}}>Summary + detailed entries · ready to attach</div>
          </div>
        )}

        {tab==="team"&&(
          <div style={S.page}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
              <div style={{fontFamily:"Syne,sans-serif",fontWeight:800,fontSize:20,color:"#fff"}}>Team</div>
              <button className="tap" onClick={()=>setModal("addEmp")} style={{...S.btnAmber,padding:"8px 14px",fontSize:13}}>+ Add Employee</button>
            </div>
            {employees.map(emp=>{
              const totalMs=entries.filter(e=>e.empId===emp.id).reduce((a,e)=>a+e.duration,0);
              const editing=editRate[emp.firebaseKey]!==undefined;
              return(
                <div key={emp.firebaseKey} style={{...S.card,padding:16,marginBottom:12}}>
                  <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:12}}>
                    <Avatar emp={emp} size={44}/>
                    <div style={{flex:1}}>
                      <div style={{fontFamily:"Syne,sans-serif",fontWeight:700,color:"#fff",fontSize:16}}>{emp.name}</div>
                      <div style={{fontSize:12,color:"#666",marginTop:1}}>{emp.role} · PIN: <span style={{color:emp.color}}>{emp.pin}</span></div>
                    </div>
                    <button className="tap" onClick={()=>{if(window.confirm("Remove "+emp.name+"?"))onRemoveEmployee(emp.firebaseKey);}}
                      style={{background:"#2e1a1a",border:"1px solid #3a2020",color:"#ef4444",borderRadius:8,padding:"6px 10px",fontSize:12,cursor:"pointer"}}>Remove</button>
                  </div>
                  <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,marginBottom:12}}>
                    {[["ALL-TIME HRS",msToHHMM(totalMs)],["ENTRIES",entries.filter(e=>e.empId===emp.id).length],["STATUS",clockIns[emp.id]?"CLOCKED IN":"OFF"]].map(([l,v])=>(
                      <div key={l} style={{background:"#080a12",borderRadius:8,padding:"8px 10px"}}>
                        <div style={{fontSize:9,color:"#555",letterSpacing:".1em"}}>{l}</div>
                        <div style={{fontSize:13,color:l==="STATUS"&&v==="CLOCKED IN"?"#f59e0b":"#f0ede8",fontFamily:"Syne,sans-serif",fontWeight:700,marginTop:2}}>{v}</div>
                      </div>
                    ))}
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:8,background:"#080a12",borderRadius:10,padding:"10px 14px"}}>
                    <span style={{fontSize:11,color:"#555",letterSpacing:".1em",flex:1}}>HOURLY RATE</span>
                    {editing?(
                      <>
                        <span style={{color:"#888"}}>$</span>
                        <input type="number" defaultValue={emp.hourlyRate} autoFocus onChange={e=>setEditRate(p=>({...p,[emp.firebaseKey]:e.target.value}))}
                          style={{width:70,background:"#1a1d2e",border:"1px solid #f59e0b",borderRadius:6,padding:"4px 8px",color:"#f59e0b",fontSize:15,fontFamily:"'DM Mono',monospace",outline:"none",textAlign:"center"}}/>
                        <button className="tap" onClick={()=>{onUpdateRate(emp.firebaseKey,parseFloat(editRate[emp.firebaseKey]));setEditRate(p=>{const n={...p};delete n[emp.firebaseKey];return n;});}}
                          style={{background:"#f59e0b",color:"#080a12",border:"none",borderRadius:6,padding:"4px 10px",fontSize:12,fontFamily:"Syne,sans-serif",fontWeight:700,cursor:"pointer"}}>Save</button>
                        <button className="tap" onClick={()=>setEditRate(p=>{const n={...p};delete n[emp.firebaseKey];return n;})}
                          style={{background:"#2e3248",color:"#888",border:"none",borderRadius:6,padding:"4px 10px",fontSize:12,cursor:"pointer"}}>✕</button>
                      </>
                    ):(
                      <>
                        <span style={{fontFamily:"Syne,sans-serif",fontWeight:800,color:"#f59e0b",fontSize:18}}>${emp.hourlyRate}<span style={{fontSize:12,color:"#888",fontWeight:400}}>/hr</span></span>
                        <button className="tap" onClick={()=>setEditRate(p=>({...p,[emp.firebaseKey]:emp.hourlyRate}))}
                          style={{background:"#2e3248",color:"#888",border:"none",borderRadius:6,padding:"4px 10px",fontSize:12,cursor:"pointer",fontFamily:"'DM Mono',monospace"}}>Edit</button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <BottomNav tabs={tabs} tab={tab} setTab={setTab}/>
      {modal&&(
        <BottomModal onClose={()=>setModal(null)}>
          {modal==="manual"&&<ManualEntryForm form={manForm} setForm={setManForm} employees={employees} onSubmit={submitManual} onCancel={()=>setModal(null)}/>}
          {modal==="addEmp"&&<AddEmpForm form={newEmp} setForm={setNewEmp} onSubmit={submitNewEmp} onCancel={()=>setModal(null)}/>}
        </BottomModal>
      )}
      {toast&&<Toast toast={toast}/>}
    </div>
  );
}

function EmployeeApp({emp,entries,clockIns,tick,onClockIn,onClockOut,onAddEntry,onDelEntry,toast,showToast,onLogout}) {
  const [tab,setTab]=useState("clock");
  const [modal,setModal]=useState(false);
  const [form,setForm]=useState({date:"",start:"",end:"",note:""});

  if(!emp) return null;
  const active=!!clockIns[emp.id];
  const elapsed=active?tick-clockIns[emp.id]:0;
  const todayMs=entries.filter(e=>e.start>=todayStart()).reduce((a,e)=>a+e.duration,0)+(active?elapsed:0);
  const weekMs=entries.filter(e=>e.start>=weekStart()).reduce((a,e)=>a+e.duration,0)+(active?elapsed:0);
  const totalMs=entries.reduce((a,e)=>a+e.duration,0)+(active?elapsed:0);

  function submitManual(){
    const{date,start,end,note}=form;
    if(!date||!start||!end){showToast("Fill all fields","#ef4444");return;}
    const s=new Date(date+"T"+start).getTime(),e=new Date(date+"T"+end).getTime();
    if(e<=s){showToast("End must be after start","#ef4444");return;}
    onAddEntry({empId:emp.id,start:s,end:e,duration:e-s,note,manual:true});
    setForm({date:"",start:"",end:"",note:""});setModal(false);
  }

  const tabs=[{id:"clock",icon:"⏱",label:"Clock"},{id:"log",icon:"📋",label:"My Log"}];

  return(
    <div style={S.shell}>
      <style>{GLOBAL_CSS}</style>
      <div style={S.header}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <Avatar emp={emp} size={36}/>
          <div>
            <div style={{fontFamily:"Syne,sans-serif",fontWeight:700,fontSize:15,color:"#fff"}}>{emp.name}</div>
            <div style={{fontSize:10,color:"#555",marginTop:1}}>{emp.role}</div>
          </div>
        </div>
        <button className="tap" onClick={onLogout} style={{background:"#1a1d2e",border:"1px solid #2e3248",color:"#888",borderRadius:8,padding:"6px 12px",fontSize:12,cursor:"pointer",fontFamily:"'DM Mono',monospace"}}>Logout</button>
      </div>
      <div style={{flex:1,overflowY:"auto",paddingBottom:90}}>
        {tab==="clock"&&(
          <div style={S.page}>
            <div style={{...S.card,padding:24,textAlign:"center",marginBottom:16,borderColor:active?"#f59e0b":"#2e3248",transition:"border-color .3s"}}>
              {active?(
                <>
                  <div style={{fontSize:11,color:"#f59e0b",letterSpacing:".15em",marginBottom:8}}>SESSION IN PROGRESS</div>
                  <div style={{fontSize:48,color:"#f59e0b",fontFamily:"Syne,sans-serif",fontWeight:800,letterSpacing:".04em"}}><LiveTimer ms={elapsed}/></div>
                  <div style={{fontSize:13,color:"#888",marginTop:6}}>Clocked in at {fmtTime(clockIns[emp.id])}</div>
                  <button className="tap" onClick={()=>onClockOut(emp.id)} style={{...S.btnRed,marginTop:20,width:"100%",padding:18,fontSize:18,borderRadius:14}}>CLOCK OUT</button>
                </>
              ):(
                <>
                  <div style={{fontSize:11,color:"#555",letterSpacing:".15em",marginBottom:8}}>NOT CLOCKED IN</div>
                  <div style={{fontSize:48,color:"#333",fontFamily:"Syne,sans-serif",fontWeight:800}}>--:--:--</div>
                  <div style={{fontSize:13,color:"#555",marginTop:6}}>Ready to start your shift</div>
                  <button className="tap" onClick={()=>onClockIn(emp.id)} style={{...S.btnGreen,marginTop:20,width:"100%",padding:18,fontSize:18,borderRadius:14}}>CLOCK IN</button>
                </>
              )}
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:10,marginBottom:16}}>
              {[["TODAY",msToHHMM(todayMs)],["THIS WEEK",msToHHMM(weekMs)],["ALL TIME",msToHHMM(totalMs)]].map(([l,v])=>(
                <div key={l} style={{...S.card,padding:"12px 10px",textAlign:"center"}}>
                  <div style={{fontSize:9,color:"#555",letterSpacing:".1em"}}>{l}</div>
                  <div style={{fontSize:18,color:"#fff",fontFamily:"Syne,sans-serif",fontWeight:700,marginTop:4}}>{v}</div>
                </div>
              ))}
            </div>
            <button className="tap" onClick={()=>setModal(true)} style={{...S.btnGhost,width:"100%",padding:14}}>+ Add Manual Entry</button>
          </div>
        )}
        {tab==="log"&&(
          <div style={S.page}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
              <div style={{fontFamily:"Syne,sans-serif",fontWeight:800,fontSize:20,color:"#fff"}}>My Timesheet</div>
              <button className="tap" onClick={()=>setModal(true)} style={{...S.btnAmber,padding:"8px 14px",fontSize:13}}>+ Entry</button>
            </div>
            {entries.length===0&&<div style={{...S.card,padding:40,textAlign:"center",color:"#555"}}>No entries yet. Clock in to get started!</div>}
            {entries.sort((a,b)=>b.start-a.start).map(e=>(
              <div key={e.firebaseKey} style={{...S.card,padding:"14px 16px",marginBottom:10,display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <div style={{flex:1}}>
                  <div style={{fontSize:13,color:"#c8c5bf",fontFamily:"Syne,sans-serif",fontWeight:600}}>{fmtDate(e.start)}</div>
                  <div style={{fontSize:12,color:"#666",marginTop:3}}>{fmtTime(e.start)} → {fmtTime(e.end)}</div>
                  {e.note?<div style={{fontSize:11,color:"#888",marginTop:2,fontStyle:"italic"}}>{e.note}</div>:null}
                  {e.manual?<div style={{fontSize:10,color:"#555",marginTop:2}}>manual entry</div>:null}
                </div>
                <div style={{display:"flex",alignItems:"center",gap:12}}>
                  <div style={{textAlign:"right"}}>
                    <div style={{fontSize:18,color:"#f59e0b",fontFamily:"Syne,sans-serif",fontWeight:800}}>{msToHHMM(e.duration)}</div>
                    <div style={{fontSize:12,color:"#888"}}>{msToH(e.duration)}h</div>
                  </div>
                  <button className="tap" onClick={()=>onDelEntry(e.firebaseKey)} style={{background:"none",border:"none",color:"#444",fontSize:18,cursor:"pointer",padding:"4px 8px"}}>✕</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <BottomNav tabs={tabs} tab={tab} setTab={setTab}/>
      {modal&&(
        <BottomModal onClose={()=>setModal(false)}>
          <div style={{fontFamily:"Syne,sans-serif",fontWeight:700,fontSize:18,color:"#fff",marginBottom:20}}>Add Manual Entry</div>
          <ManualEntryForm form={{...form,empId:emp.id}} setForm={f=>setForm({date:f.date,start:f.start,end:f.end,note:f.note})} employees={[emp]} hidePicker onSubmit={submitManual} onCancel={()=>setModal(false)}/>
        </BottomModal>
      )}
      {toast&&<Toast toast={toast}/>}
    </div>
  );
}

function Avatar({emp,size}) {
  return(
    <div style={{width:size,height:size,borderRadius:size*0.28,background:emp.color+"22",border:"2px solid "+emp.color,display:"grid",placeItems:"center",fontSize:size*0.45,fontFamily:"Syne,sans-serif",fontWeight:800,color:emp.color,flexShrink:0}}>
      {emp.name[0]}
    </div>
  );
}
function LiveTimer({ms}){const s=Math.floor(ms/1000);return pad(Math.floor(s/3600))+":"+pad(Math.floor((s%3600)/60))+":"+pad(s%60);}
function BottomNav({tabs,tab,setTab}){
  return(
    <div style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",width:"100%",maxWidth:480,background:"#0a0c18",borderTop:"1px solid #1e2130",display:"grid",gridTemplateColumns:"repeat("+tabs.length+",1fr)",padding:"8px 0 20px",zIndex:100}}>
      {tabs.map(t=>(
        <button key={t.id} className="tap" onClick={()=>setTab(t.id)} style={{background:"none",border:"none",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:3,padding:"6px 0"}}>
          <span style={{fontSize:20}}>{t.icon}</span>
          <span style={{fontSize:10,fontFamily:"Syne,sans-serif",fontWeight:700,color:tab===t.id?"#f59e0b":"#444",letterSpacing:".05em"}}>{t.label}</span>
          {tab===t.id&&<div style={{width:4,height:4,background:"#f59e0b",borderRadius:"50%"}}/>}
        </button>
      ))}
    </div>
  );
}
function BottomModal({children,onClose}){
  return(
    <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,.88)",zIndex:200,display:"flex",alignItems:"flex-end",justifyContent:"center"}}>
      <div onClick={e=>e.stopPropagation()} style={{background:"#141722",borderRadius:"20px 20px 0 0",padding:"24px 20px 44px",width:"100%",maxWidth:480,maxHeight:"88vh",overflowY:"auto"}}>
        <div style={{width:36,height:4,background:"#2e3248",borderRadius:2,margin:"0 auto 22px"}}/>
        {children}
      </div>
    </div>
  );
}
function ManualEntryForm({form,setForm,employees,hidePicker,onSubmit,onCancel}){
  return(
    <div>
      <div style={{fontFamily:"Syne,sans-serif",fontWeight:700,fontSize:18,color:"#fff",marginBottom:20}}>Manual Entry</div>
      {!hidePicker&&(
        <div style={{marginBottom:14}}>
          <label style={S.label}>Employee</label>
          <select value={form.empId} onChange={e=>setForm({...form,empId:e.target.value})} style={S.input}>
            <option value="">Select…</option>
            {employees.map(e=><option key={e.firebaseKey||e.id} value={e.firebaseKey||e.id}>{e.name}</option>)}
          </select>
        </div>
      )}
      <div style={{marginBottom:14}}>
        <label style={S.label}>Date</label>
        <input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})} style={S.input}/>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:14}}>
        <div><label style={S.label}>Start Time</label><input type="time" value={form.start} onChange={e=>setForm({...form,start:e.target.value})} style={S.input}/></div>
        <div><label style={S.label}>End Time</label><input type="time" value={form.end} onChange={e=>setForm({...form,end:e.target.value})} style={S.input}/></div>
      </div>
      <div style={{marginBottom:14}}>
        <label style={S.label}>Note (optional)</label>
        <input type="text" value={form.note} onChange={e=>setForm({...form,note:e.target.value})} placeholder="e.g. Overtime, Client work" style={S.input}/>
      </div>
      <button className="tap" onClick={onSubmit} style={{...S.btnAmber,width:"100%",padding:14,borderRadius:12,fontSize:15,marginTop:4}}>Save Entry</button>
      <button className="tap" onClick={onCancel} style={{width:"100%",padding:13,background:"none",border:"1px solid #2e3248",borderRadius:12,color:"#555",fontSize:14,cursor:"pointer",marginTop:8,fontFamily:"'DM Mono',monospace"}}>Cancel</button>
    </div>
  );
}
function AddEmpForm({form,setForm,onSubmit,onCancel}){
  const colors=["#6ee7b7","#93c5fd","#fca5a5","#fde68a","#c4b5fd","#fb923c","#34d399","#f472b6"];
  return(
    <div>
      <div style={{fontFamily:"Syne,sans-serif",fontWeight:700,fontSize:18,color:"#fff",marginBottom:20}}>Add Employee</div>
      {[{l:"Full Name",k:"name",t:"text",ph:"Jane Smith"},{l:"Role / Position",k:"role",t:"text",ph:"Developer"},{l:"Hourly Rate ($)",k:"hourlyRate",t:"number",ph:"30"},{l:"4-Digit PIN",k:"pin",t:"text",ph:"e.g. 5678",max:4}].map(f=>(
        <div key={f.k} style={{marginBottom:14}}>
          <label style={S.label}>{f.l}</label>
          <input type={f.t} maxLength={f.max} placeholder={f.ph} value={form[f.k]} onChange={e=>setForm({...form,[f.k]:e.target.value})} style={S.input}/>
        </div>
      ))}
      <div style={{marginBottom:18}}>
        <label style={S.label}>Colour</label>
        <div style={{display:"flex",gap:8,marginTop:8,flexWrap:"wrap"}}>
          {colors.map(c=>(
            <button key={c} className="tap" onClick={()=>setForm({...form,color:c})}
              style={{width:32,height:32,borderRadius:8,background:c,border:form.color===c?"3px solid #fff":"3px solid transparent",cursor:"pointer"}}/>
          ))}
        </div>
      </div>
      <button className="tap" onClick={onSubmit} style={{...S.btnAmber,width:"100%",padding:14,borderRadius:12,fontSize:15}}>Add Employee</button>
      <button className="tap" onClick={onCancel} style={{width:"100%",padding:13,background:"none",border:"1px solid #2e3248",borderRadius:12,color:"#555",fontSize:14,cursor:"pointer",marginTop:8,fontFamily:"'DM Mono',monospace"}}>Cancel</button>
    </div>
  );
}
function Toast({toast}){
  const light=["#22c55e","#6366f1"].includes(toast.color);
  return(
    <div style={{position:"fixed",top:72,left:"50%",transform:"translateX(-50%)",background:toast.color,color:light?"#fff":"#080a12",padding:"10px 22px",borderRadius:30,fontSize:13,fontWeight:700,fontFamily:"Syne,sans-serif",zIndex:300,whiteSpace:"nowrap",boxShadow:"0 4px 24px "+toast.color+"66"}}>
      {toast.msg}
    </div>
  );
}