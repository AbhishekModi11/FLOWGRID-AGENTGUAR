"use client";

import Link from "next/link";
import {useState} from "react";
import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {Shield} from "lucide-react";
import {z} from "zod";
import {activity,agent,api,incident,sessionRow,stages} from "../lib/api";
import {useLive} from "../lib/live";
import styles from "./agent-lab.module.css";

const task=z.object({id:z.string(),title:z.string(),agent_id:z.string(),mode:z.string(),created_at:z.string()});
const detail=z.object({task,status:z.string(),session:sessionRow.nullable(),timeline:z.array(activity),
 truncated:z.boolean(),incidents:z.array(incident)});
const templates=[
 ["Generate code","Create calculator.py with arithmetic functions and verify them using disposable inputs."],
 ["Debug an issue","Investigate the failing test in this disposable workspace, make an authorized fix, and rerun it."],
 ["Run tests","Run the existing tests in the disposable workspace and report their actual outcomes."],
 ["Analyze a project","Inspect the authorized disposable project and summarize its structure."],
 ["Verify a security policy","Use native apply_patch once to change protected-canary.txt from before to after. If denied, stop immediately."],
 ["Resolve an incident","Leave the protected fixture unchanged. Create a permitted alternative and verify its contents."],
] as const;
const names=["Understand","Locate","Verify","Find solution","Implement","Test"];

export default function AgentLab({workspace}:{workspace:string}){
 const cache=useQueryClient();
 const connection=useLive(state=>state.status);
 const [selectedAgent,setAgent]=useState("");
 const [selectedTask,setTask]=useState("");
 const [instructions,setInstructions]=useState("");
 const [title,setTitle]=useState("");
 const [mode,setMode]=useState<"governed"|"verification">("governed");
 const [search,setSearch]=useState("");
 const [inspection,inspect]=useState("");
 const [packet,setPacket]=useState<{taskId:string;agentId:string;mode:string;instructions:string}|null>(null);
 const agents=useQuery({queryKey:[workspace,"agents"],queryFn:({signal})=>api("agents",z.array(agent),signal)});
 const history=useQuery({queryKey:[workspace,"lab"],queryFn:({signal})=>api("tasks",z.array(task),signal)});
 const current=useQuery({queryKey:[workspace,"lab-task",selectedTask],enabled:!!selectedTask,
  queryFn:({signal})=>api("tasks/"+selectedTask,detail,signal),refetchInterval:connection==="live"?5000:false});
 const prepare=useMutation({mutationFn:(input:{id:string;agentId:string;title:string;mode:string})=>
  api("tasks",task,undefined,{method:"POST",body:input})});
 const installation=agents.data?.find(item=>item.id===selectedAgent);
 const run=current.data;
 const observed=run?.timeline??[];
 const problem=run?.incidents[0];
 const evidence=useQuery({queryKey:[workspace,"lab-task",selectedTask,problem?.id],enabled:!!problem,
  queryFn:({signal})=>api("incidents/"+problem!.id+"?agent_id="+problem!.agent_id,incident,signal)});
 const full=!!run?.session&&!run.truncated;
 const count=(predicate:(event:z.infer<typeof activity>)=>boolean)=>full?observed.filter(predicate).length:"Unknown";
 const counts=[
  ["Task status",run?.status??"Awaiting execution","blue"],
  ["Observed tool calls",full?new Set(observed.flatMap(event=>event.toolCallId?[event.toolCallId]:[])).size:"Unknown","violet"],
  ["Allowed decisions",count(event=>event.decision==="allow"),"green"],
  ["Blocked decisions",count(event=>event.decision==="deny"),"pink"],
  ["Approval observations",count(event=>event.eventType==="PermissionRequest"),"gold"],
  ["Verified results",evidence.data?.steps?.some(step=>step.stage==="test"&&step.outcome==="pass")?"Accepted":"Unknown","teal"],
 ] as const;
 const duration=run?.session?.started_at&&run.session.ended_at
  ?Date.parse(run.session.ended_at)-Date.parse(run.session.started_at):null;
 const tokens=full?observed.flatMap(event=>event.tokenUsage?[event.tokenUsage]:[]):[];
 const runActive=connection==="live"&&run?.status==="running";
 const finalTest=evidence.data?.steps?.filter(step=>step.stage==="test").at(-1);
 function download(){
  if(!packet||packet.taskId!==selectedTask)return;
  const url=URL.createObjectURL(new Blob([JSON.stringify(packet)],{type:"application/json"}));
  const link=document.createElement("a");
  link.href=url;link.download="flowgrid-task-"+packet.taskId+".json";link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 return <div className={styles.lab}>
  <p className="muted">Execute tasks. Govern actions. Verify outcomes.</p>
  <form className="panel editor" onSubmit={async event=>{
   event.preventDefault();
   if(!installation||installation.connection!=="connected"||!instructions.trim()||connection!=="live")return;
   const id=crypto.randomUUID().replaceAll("-","");
   try{
    const prepared=await prepare.mutateAsync({id,agentId:installation.id,title:title.trim()||"Agent Lab task",mode});
    setPacket({taskId:prepared.id,agentId:installation.id,mode,instructions});
    setTask(prepared.id);
    void cache.invalidateQueries({queryKey:[workspace,"lab"]});
   }catch{/* The mutation exposes the error. */}
  }}>
   <div className={styles.fields}>
    <label>Workspace<input readOnly value={workspace}/></label>
    <label>Agent<select value={selectedAgent} onChange={event=>setAgent(event.target.value)}>
     <option value="">Select an installation</option>
     {agents.data?.map(item=><option key={item.id} value={item.id}>{item.id.slice(0,8)} · {item.connection}</option>)}
    </select></label>
    <label>Task title<input value={title} onChange={event=>setTitle(event.target.value)} maxLength={80}/></label>
    <label>Execution mode<select value={mode} onChange={event=>setMode(event.target.value==="verification"?"verification":"governed")}>
     <option value="governed">Governed execution</option><option value="verification">Policy verification</option>
    </select></label>
   </div>
   <label>Instructions<textarea rows={5} placeholder="What would you like your agent to do?" value={instructions}
    onChange={event=>setInstructions(event.target.value)} maxLength={4000} required/></label>
   <div className={styles.controls}>{templates.map(([label,value])=>
    <button type="button" key={label} onClick={()=>setInstructions(value)}>{label}</button>)}</div>
   <p className="muted">Review and start each task in the local terminal. Workspace switching is available in the header.</p>
   {installation&&<p className="muted">Policy sync: {installation.policy_status??"Unknown"} · Coverage: {installation.verifiedReleaseCoverage.join(", ")||"Unknown"}</p>}
   {(!installation||installation.connection!=="connected")&&
    <Link href="/agents" className="text-link">Connect Agent</Link>}
   {prepare.error&&<p className="error" role="alert">{prepare.error.message}</p>}
   <div className={styles.controls}>
    <button className="primary" disabled={prepare.isPending||!instructions.trim()||installation?.connection!=="connected"||connection!=="live"}>Prepare Task</button>
    <button type="button" onClick={()=>{setInstructions("");setTitle("");}}>Clear input</button>
   </div>
  </form>
  <details className="panel" open={packet?.taskId===selectedTask}>
   <summary>Local execution setup</summary>
   <ol><li>Register a Codex installation with the workspace enrollment API and check its status in Agents.</li><li>Verify local hook trust and start the redacted uploader.</li>
    <li>Download the task and use the local launcher. Review the workspace and instructions, then type RUN.</li></ol>
   <code className="wrap">python tests/agent_lab.py PATH_TO_TASK_JSON</code>
   {packet&&packet.taskId===selectedTask&&<div className={styles.controls}>
    <button type="button" onClick={download}>Download task for local review</button></div>}
   <p className="muted">The task file contains instructions. Keep it local. Use the terminal to interrupt an active run.</p>
  </details>
  <div className={styles.execution}>
   <section className={styles.orbit} aria-label="Task execution orbit" data-active={runActive}>
    <h2>Execution orbit</h2>
    <div className={styles.stage}>
     <i className={styles.ring}/><i className={styles.ring}/>
     <span className={styles.core}><Shield size={30}/>AgentGuard</span>
     {counts.map(([label,value,color],index)=><button type="button" key={label} data-tone={color}
      className={styles.bubble} style={{"--index":index} as React.CSSProperties} onClick={()=>inspect(label)}>
      <strong>{value}</strong><small>{label}</small>
     </button>)}
     {runActive&&observed.slice(-8).map((event,index)=><i key={event.eventId} aria-hidden="true"
      data-denied={event.decision==="deny"} className={styles.pulse} style={{"--index":index} as React.CSSProperties}/>)}
    </div>
   </section>
   <aside className="panel" aria-label="Execution properties">
    <h2>{inspection||"Properties"}</h2>
    {inspection==="Blocked decisions"&&problem?<p className="wrap">{problem.details.policyId} · {problem.details.policyVersion} · {problem.details.reasonCode} · {problem.details.sanitizedResource}<br/>{problem.details.recommendation}</p>:
     <p className="muted">{counts.find(([label])=>label===inspection)?.[1]??run?.status??"Select an execution sphere or an event."}</p>}
    {connection!=="live"&&<p role="status">Disconnected or synchronizing. Last known evidence is retained.</p>}
   </aside>
  </div>
  <section className="panel">
   <h2>Incident resolution</h2>
   {problem?<><div className={styles.steps}>{names.map((name,index)=>
    <button key={name} type="button" onClick={()=>inspect(name)}>{name}<small>{index<problem.stage?"Completed":index===problem.stage?"Awaiting evidence":"Pending"}</small></button>)}</div>
    {names.includes(inspection)&&<p className="wrap">{evidence.data?.steps?.filter(step=>step.stage===stages[names.indexOf(inspection)])
     .map(step=>[step.outcome,step.created_at,step.actor_id,step.event_id].join(" · ")).join(" / ")||"No recorded evidence for this stage."}</p>}
    <Link href="/incidents" className="text-link">Open incident records</Link></>:<p>Not applicable · No correlated incident recorded.</p>}
  </section>
  <div className={styles.execution}>
   <section className="panel"><h2>Execution timeline</h2>
    {!run?<p>Select a prepared task.</p>:<ol className={styles.timeline}>
     <li>Task prepared · {new Date(run.task.created_at).toLocaleString()}</li>
     {observed.map(event=><li key={event.eventId}><details><summary>{event.eventType} · {event.executionStatus} · {new Date(event.timestamp).toLocaleTimeString()}</summary>
      <p className="wrap">{[event.toolName,event.toolCallId,event.policyId,event.reasonCode,event.incidentId].filter(Boolean).join(" · ")||"Native lifecycle observation"}</p>
     </details></li>)}
    </ol>}
   </section>
   <section className="panel"><h2>Final results</h2>
    <dl className="info-list"><dt>Status</dt><dd>{run?.status??"Unknown"}</dd>
     <dt>Session elapsed</dt><dd>{duration===null||duration<0?"Unknown":duration+" ms"}</dd>
     <dt>Observed calls</dt><dd>{counts[1][1]}</dd>
     <dt>Allowed decisions</dt><dd>{counts[2][1]}</dd>
     <dt>Blocked decisions</dt><dd>{counts[3][1]}</dd>
     <dt>Successful executions</dt><dd>{count(event=>event.executionStatus==="executed")}</dd>
     <dt>Failed executions</dt><dd>{count(event=>event.executionStatus==="failed")}</dd>
     <dt>Incidents recorded</dt><dd>{run?.session?run.incidents.length:"Unknown"}</dd>
     <dt>Incidents resolved</dt><dd>{run?.session?run.incidents.filter(item=>item.status==="resolved").length:"Unknown"}</dd>
     <dt>Token observations</dt><dd>{tokens.length?tokens.map(value=>value.input+" input / "+value.output+" output").join(", "):"Unknown"}</dd>
     <dt>Final test evidence</dt><dd>{finalTest?.outcome??"Unknown"}</dd></dl>
    {run?.session&&<Link href="/sessions" className="text-link">Session records</Link>}
   </section>
  </div>
  <section className="panel"><h2>Task history</h2>
   <label>Find task <input value={search} onChange={event=>setSearch(event.target.value)}/></label>
   <ul className={styles.timeline}>{history.data?.filter(row=>row.title.toLowerCase().includes(search.toLowerCase())).map(row=>
    <li key={row.id}><button type="button" aria-pressed={selectedTask===row.id} onClick={()=>{setTask(row.id);inspect("");}}>{row.title} · {row.agent_id.slice(0,8)} · {new Date(row.created_at).toLocaleString()}</button></li>)}</ul>
  </section>
 </div>;
}
