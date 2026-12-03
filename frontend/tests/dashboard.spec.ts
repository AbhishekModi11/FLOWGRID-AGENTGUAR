import {test,expect,type Page} from "@playwright/test";
import {execFileSync,spawn,type ChildProcess} from "node:child_process";
import {mkdirSync} from "node:fs";
import path from "node:path";

const backend=path.resolve("../backend");
const python=path.join(backend,".venv",process.platform==="win32"?"Scripts/python.exe":"bin/python");
const fixture=path.resolve("tests/native_fixture.py");
const screenshot=path.resolve("../docs/screenshots");
const enabled=process.env.FLOWGRID_TEST_DATABASE==="1"&&!!process.env.FLOWGRID_NATIVE_RUN;
let service:ChildProcess|undefined;
async function start(){
 const child=spawn(python,["-m","uvicorn","app.main:app","--host","127.0.0.1","--port","8000","--no-access-log"],{cwd:backend,stdio:["ignore","ignore","pipe"],windowsHide:true});
 service=child;
 let diagnostic="unavailable";
 child.stderr?.on("data",chunk=>{
  const message=String(chunk);
  if(/10048|address already in use/i.test(message))diagnostic="port in use";
  else if(/application startup failed/i.test(message))diagnostic="application startup failed";
 });
 child.on("error",()=>{diagnostic="process launch failed";});
 const deadline=Date.now()+45000;
 while(Date.now()<deadline){
  if(child.exitCode!==null||child.signalCode!==null)throw Error(`Disposable backend exited during startup (${diagnostic})`);
  if(await fetch("http://127.0.0.1:8000/health/ready",{signal:AbortSignal.timeout(2000)}).then(r=>r.ok).catch(()=>false))return;
  await new Promise(resolve=>setTimeout(resolve,150));
 }
 throw Error(`Disposable backend failed readiness (${diagnostic})`);
}
async function stop(){
 const child=service;service=undefined;
 if(!child||child.exitCode!==null||child.signalCode!==null)return;
 await new Promise<void>(resolve=>{child.once("exit",()=>resolve());child.kill();});
}
test.afterEach(stop);
async function login(page:Page,workspace:string,token:string){
 await page.getByLabel("Workspace ID").fill(workspace);
 await page.getByLabel("Dashboard credential").fill(token);
 await page.getByRole("button",{name:"Open command center"}).click();
}
test("native Codex telemetry, policy controls, SSE restart, and responsive views",async({page,browser})=>{
 test.skip(!enabled,"Requires disposable PostgreSQL and a fresh native canary run");
 mkdirSync(screenshot,{recursive:true});
 await start();
 const account=JSON.parse(execFileSync(python,[fixture,"seed"],{encoding:"utf8"})) as {workspace:string;token:string;viewer:string};
 const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
 await page.goto("/");
 expect((await page.request.get("/api/gateway/agents")).status()).toBe(401);
 await login(page,account.workspace,"fgd_"+"x".repeat(43));
 await expect(page.getByText("The credential or workspace was rejected.")).toBeVisible();
 await login(page,account.workspace,account.token);
 await expect(page.getByText("Backend connected")).toBeVisible();
 const headers={Authorization:"Bearer "+account.token,"X-Workspace-Id":account.workspace};
 const enrollment=await fetch("http://127.0.0.1:8000/api/v1/agents/register",{method:"POST",headers:{...headers,"Content-Type":"application/json"},
 body:JSON.stringify({harness:"codex",harnessVersion:"0.172.0",pluginVersion:"0.2.0",capabilities:["hooks","token-usage"]})});
 expect(enrollment.status).toBe(201);const registered=await enrollment.json();
 const agentHeaders={Authorization:"Bearer "+registered.credential,"Content-Type":"application/json"};
 const heart=await fetch("http://127.0.0.1:8000/api/v1/agents/heartbeat",{method:"POST",headers:agentHeaders,body:"{}"});
 expect(heart.ok).toBe(true);
 await expect(page.getByRole("button",{name:/1 Connected agents/i})).toBeVisible();
 execFileSync(python,[fixture,"allow"],{env:{...process.env,FLOWGRID_TEST_AGENT_TOKEN:registered.credential}});
 await expect(page.getByRole("button",{name:/1 Allowed decisions/i})).toBeVisible();
 await page.getByRole("link",{name:"Sessions",exact:true}).click();
 await expect(page.getByRole("table")).toBeVisible();
 await page.getByRole("table").getByRole("button").first().click();
 await page.getByRole("complementary",{name:"Session detail"}).locator("details summary").first().click();
 await expect(page.getByRole("complementary",{name:"Session detail"}).getByText("executed",{exact:true}).first()).toBeVisible();
 await page.getByRole("link",{name:"Command center"}).click();
 execFileSync(python,[fixture,"deny"],{env:{...process.env,FLOWGRID_TEST_AGENT_TOKEN:registered.credential}});
 await expect(page.getByRole("button",{name:/1 Blocked decisions/i})).toBeVisible();
 await page.getByRole("button",{name:/blocked decisions/i}).click();
 await expect(page.getByRole("complementary",{name:"Properties inspector"}).getByRole("heading",{name:"Blocked decisions"})).toBeVisible();
 const sample=await page.evaluate(async()=>{
  const times:number[]=[];
  await new Promise<void>(resolve=>{
   function tick(now:number){times.push(now);if(times.length<31)requestAnimationFrame(tick);else resolve();}
   requestAnimationFrame(tick);
  });
  const intervals=times.slice(1).map((time,index)=>time-times[index]).sort((a,b)=>a-b);
  const navigation=performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming|undefined;
  const js=performance.getEntriesByType("resource") as PerformanceResourceTiming[];
  return {frameIntervalP95:Math.round(intervals[28]*10)/10,domInteractive:Math.round(navigation?.domInteractive??0),
   jsEncodedBytes:js.filter(e=>e.name.includes("/_next/static/")&&e.name.endsWith(".js")).reduce((sum,e)=>sum+e.encodedBodySize,0),
   canvasCount:document.querySelectorAll(".orbit-canvas canvas").length};
 });
 console.log("Browser performance sample",JSON.stringify(sample));
 await page.screenshot({path:path.join(screenshot,"command-center.png"),fullPage:true,animations:"disabled"});
 await page.emulateMedia({reducedMotion:"reduce"});
 await page.getByRole("link",{name:"Incidents",exact:true}).first().click();
 await page.getByRole("button",{name:/protected/i}).click();
 await expect(page.getByRole("heading",{name:"Resolution workflow"})).toBeVisible();
 await expect(page.getByText("No accepted test evidence.")).toBeVisible();
 await page.screenshot({path:path.join(screenshot,"incident.png"),fullPage:true,animations:"disabled"});
 await page.getByRole("link",{name:"Policies",exact:true}).click();
 await page.getByRole("button",{name:"Create policy"}).click();
 await page.getByLabel("Name",{exact:true}).first().fill("Canary guard");
 await page.getByLabel("New version").fill("browser-1");
 await page.getByLabel("id",{exact:true}).fill("Browser-001");
 await page.getByLabel("name",{exact:true}).last().fill("Canary rule");
 await page.getByLabel("description",{exact:true}).fill("Browser verification rule");
 await page.getByLabel("recommendation",{exact:true}).fill("Use an authorized fixture");
 await page.getByLabel("Assignment").selectOption(registered.agentId);
 await page.getByLabel("Enable distribution").check();
 await page.getByLabel(/I confirm/).check();
 await page.getByRole("button",{name:"Save policy"}).click();
 await expect(page.getByRole("button",{name:"Canary guard"})).toBeVisible();
 const assigned=await fetch("http://127.0.0.1:8000/api/v1/agents/policy",{headers:agentHeaders}).then(r=>r.json());
 expect(assigned.version).toBe("browser-1");
 const ack=await fetch("http://127.0.0.1:8000/api/v1/agents/policy/ack",{method:"POST",headers:agentHeaders,
 body:JSON.stringify({policyId:assigned.policyId,version:assigned.version,digest:assigned.digest,status:"rejected"})});
 expect(ack.ok).toBe(true);
 await page.getByRole("button",{name:"Refresh acknowledgments"}).click();
 await expect(page.getByText("rejected",{exact:true})).toBeVisible();
 execFileSync(python,[fixture,"apply-policy"],{env:{...process.env,FLOWGRID_TEST_AGENT_TOKEN:registered.credential,
  FLOWGRID_TEST_POLICY_DIGEST:assigned.digest}});
 await expect(page.getByText("applied",{exact:true})).toBeVisible();
 await page.getByRole("button",{name:"Canary guard"}).click();
 await expect(page.getByRole("heading",{name:"Version history"})).toBeVisible();
 await page.screenshot({path:path.join(screenshot,"policies.png"),fullPage:true,animations:"disabled"});
 await page.getByRole("link",{name:"Command center"}).click();
 await expect(page.getByRole("button",{name:/1 Blocked decisions/i})).toBeVisible();
 await expect(page.getByText("Backend connected",{exact:true})).toBeVisible();
 await stop();
 await expect(page.getByRole("status")).toContainText("Showing stale data");
 await expect(page.getByRole("button",{name:/1 Blocked decisions/i})).toBeVisible();
 await page.screenshot({path:path.join(screenshot,"disconnected.png"),fullPage:true,animations:"disabled"});
 await start();
 await expect(page.getByText("Backend connected")).toBeVisible({timeout:20000});
 await expect(page.getByRole("button",{name:/1 Blocked decisions/i})).toBeVisible();
 const mobile=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:1,reducedMotion:"reduce"});
 await mobile.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;Object.defineProperty(HTMLCanvasElement.prototype,"getContext",{value:function(type:string,...args:unknown[]){return type.startsWith("webgl")?null:Reflect.apply(original,this,[type,...args]);}});});
 const mobilePage=await mobile.newPage();await mobilePage.goto("/");await login(mobilePage,account.workspace,account.viewer);
 await expect(mobilePage.getByRole("button",{name:/1 Blocked decisions/i})).toBeVisible();
 expect(await mobilePage.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 await expect(mobilePage.getByRole("application")).toBeVisible();
 expect(await mobilePage.evaluate(()=>document.documentElement.scrollWidth)).toBe(390);
 await mobilePage.screenshot({path:path.join(screenshot,"mobile.png"),fullPage:true,animations:"disabled"});
 await mobilePage.getByRole("button",{name:"Toggle navigation"}).click();await mobilePage.getByRole("link",{name:"Policies",exact:true}).click();
 await expect(mobilePage.getByRole("heading",{name:"Policy library"})).toBeVisible();
 await expect(mobilePage.getByRole("button",{name:"Create policy"})).toHaveCount(0);
 expect((await mobilePage.request.post("/api/gateway/policies",{headers:{Origin:"http://127.0.0.1:3000"},data:{}})).status()).toBe(403);
 await mobile.close();
 await page.getByRole("button",{name:/^Workspace /}).click();
 await page.getByRole("button",{name:"Switch workspace",exact:true}).click();
 await expect(page.getByRole("heading",{name:"Command center"})).toBeVisible();
 await page.getByRole("button",{name:"Sign out",exact:true}).click();
 await expect(page.getByRole("button",{name:"Open command center"})).toBeVisible();
 expect((await page.request.get("/api/gateway/agents")).status()).toBe(401);
 expect(errors).toEqual([]);
});
