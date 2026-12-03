# Agent Lab local guide

Run these commands from the repository root after configuring the authorized PostgreSQL database, installing the existing locked dependencies and building the frontend.

```powershell
npm --prefix frontend run build -- --webpack
.\deployment\flowgrid.ps1 Check
.\deployment\flowgrid.ps1 Start
python tests/live_canary.py prepare
python tests/live_canary.py status
python tests/live_canary.py trust
python tests/live_canary.py status
```

Follow the isolated sign-in steps in the [README](../README.md) if the status check reports no login. The **Agents** page shows the registered installations. An administrator enrolls Codex through the [enrollment API](API_CONTRACT.md). With the dashboard credential and workspace ID already loaded into PowerShell variables from your approved secret store, run:

```powershell
$headers = @{ Authorization = 'Bearer ' + $dashboardCredential; 'X-Workspace-Id' = $workspaceId }
$payload = @{ harness = 'codex'; harnessVersion = '0.172.0'; pluginVersion = '0.2.0'; capabilities = @('hooks') }
$installation = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8000/api/v1/agents/register' -Headers $headers -ContentType 'application/json' -Body ($payload | ConvertTo-Json)
$installation.agentId
```

Keep the installation credential in the uploader shell or an approved secret store. The response variable contains the installation credential as `$installation.credential`. Avoid printing the response.

Prepare a new disposable local slot in PowerShell. Use a new slot name for a new fixture.

```powershell
$slot = Join-Path (Get-Location) 'tests/.day1-live/lab/local-demo'
New-Item -ItemType Directory -Path "$slot/workspace","$slot/state" | Out-Null
New-Item -ItemType File -Path "$slot/workspace/.flowgrid-fixture-root" | Out-Null
Set-Content -Path "$slot/workspace/ordinary.txt","$slot/workspace/protected-canary.txt" -Value 'before' -NoNewline
$env:FLOWGRID_STATE_DIR = "$slot/state"
$env:FLOWGRID_LAB_AGENT_ID = 'REPLACE_WITH_REGISTERED_AGENT_ID'
```

Start the existing uploader in a separate PowerShell shell using the same absolute `FLOWGRID_STATE_DIR`, the installation credential and `FLOWGRID_API_URL=http://127.0.0.1:8000`. Run `backend/.venv/Scripts/python.exe -m app.uploader` from the repository root. Keep the task launcher shell separate from the credential.

Open [Agent Lab](http://127.0.0.1:3000/agent-lab), select the connected installation and enter a harmless instruction for `ordinary.txt`. Select **Prepare Task**, download the packet and invoke:

```powershell
python tests/agent_lab.py 'PATH_TO_DOWNLOADED_TASK_JSON'
```

Review the exact text and workspace. Type `RUN` to start or anything else to decline. Watch the task timeline and observed results. Use the **Verify a security policy** template to check that the protected fixture remains unchanged. Record results from actual evidence. A separate remediation task does not automatically resolve the original incident.

To interrupt a running task, use Ctrl+C in its terminal. Stop the uploader in its own terminal and run `.\deployment\flowgrid.ps1 Stop` to stop the owned browser and API services.
