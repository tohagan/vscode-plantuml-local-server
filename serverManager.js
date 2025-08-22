// @ts-check
const vscode = require("vscode")
const { spawn } = require("node:child_process")
const http = require("node:http")
const killTree = require("tree-kill")

class ServerManager {
  constructor(ctx) {
    this.ctx = ctx
    this.proc = null
    this.statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100)
    this.output = vscode.window.createOutputChannel("PlantUML Server")
  }

  initStatusBar() {
    this.statusItem.text = "PlantUML: Stopped"
    this.statusItem.tooltip = "PlantUML Local Server"
    this.statusItem.command = "plantumlServer.openHealth"
    this.statusItem.show()
    this.ctx.subscriptions.push(this.statusItem, this.output)
  }

  async start() {
    if (this.proc && !this.proc.killed) {
      this.log("Server already running.")
      return
    }

    const cfg = vscode.workspace.getConfiguration()
    const jarPath = String(cfg.get("plantumlServer.jarPath", "")).trim()
    const javaPath = String(cfg.get("plantumlServer.javaPath", "")).trim() || "java"
    const port = Number(cfg.get("plantumlServer.port", 8080))
    const jvmArgs = cfg.get("plantumlServer.jvmArgs", [])
    const extraArgs = cfg.get("plantumlServer.extraArgs", [])
    const envExtra = cfg.get("plantumlServer.env", {})

    if (!jarPath) {
      vscode.window.showErrorMessage("Set plantumlServer.jarPath to your plantuml.jar")
      return
    }

    const args = [...(Array.isArray(jvmArgs) ? jvmArgs : []), "-jar", jarPath, "-picoweb", "-port", String(port)]
    const fullArgs = [...args, ...(Array.isArray(extraArgs) ? extraArgs : [])]
    this.log(`Starting: ${javaPath} ${fullArgs.join(" ")}`)

    this.proc = spawn(javaPath, fullArgs, { env: { ...process.env, ...(envExtra || {}) }, windowsHide: true })
    this.proc.stdout.on("data", (d) => this.log(String(d).trim()))
    this.proc.stderr.on("data", (d) => this.log(`[stderr] ${String(d).trim()}`))
    this.proc.on("exit", (code, sig) => {
      this.log(`Server exited code=${code} signal=${sig}`)
      this.proc = null
      this.updateStatus(false)
    })

    try {
      await this.waitHealthy(port)
      this.updateStatus(true, port)
      vscode.window.setStatusBarMessage(`PlantUML started on :${port}`, 3000)
    } catch (e) {
      this.log(`Healthcheck failed: ${e?.message || e}`)
      vscode.window.showErrorMessage("PlantUML server failed to start. See Output: PlantUML Server.")
      await this.stop()
    }
  }

  async stop() {
    if (!this.proc) {
      this.updateStatus(false)
      return
    }
    const child = this.proc
    const pid = child.pid
    if (!pid) {
      this.log("No process ID found for PlantUML server.")
      this.updateStatus(false)
      return
    }

    this.log(`Stopping PlantUML server (pid=${pid})...`)

    // Graceful first
    await new Promise((resolve) => killTree(pid, "SIGTERM", () => resolve(1)))
    const exited = await this.waitForExit(child, 1500)

    if (!exited) {
      // Escalate
      await new Promise((resolve) => killTree(pid, "SIGKILL", () => resolve(1)))
      await this.waitForExit(child, 500)
    }

    this.proc = null
    this.updateStatus(false)
  }

  async restart() {
    await this.stop()
    await this.start()
  }

  openHealth() {
    const cfg = vscode.workspace.getConfiguration()
    const port = Number(cfg.get("plantumlServer.port", 8080))
    const healthPath = String(cfg.get("plantumlServer.healthPath", "/")) || "/"
    vscode.env.openExternal(vscode.Uri.parse(`http://127.0.0.1:${port}${healthPath}`))
  }

  updateStatus(running, port) {
    if (running) {
      this.statusItem.text = `PlantUML: ${port}`
      this.statusItem.backgroundColor = undefined
    } else {
      this.statusItem.text = "PlantUML: Stopped"
      this.statusItem.backgroundColor = new vscode.ThemeColor("statusBarItem.errorBackground")
    }
  }

  waitHealthy(port, timeoutMs = 8000) {
    const cfg = vscode.workspace.getConfiguration()
    const healthPath = String(cfg.get("plantumlServer.healthPath", "/")) || "/"
    const deadline = Date.now() + timeoutMs
    return new Promise((resolve, reject) => {
      const tryOnce = () => {
        const req = http.get({ host: "127.0.0.1", port, path: healthPath }, (res) => {
          if (res.statusCode && res.statusCode < 500) resolve(1)
          else retry()
        })
        req.on("error", retry)
      }
      const retry = () => {
        if (Date.now() > deadline) {
          reject(new Error("PlantUML server healthcheck timed out."))
          return
        }
        setTimeout(tryOnce, 300)
      }
      tryOnce()
    })
  }

  waitForExit(proc, timeoutMs) {
    return new Promise((resolve) => {
      const t = setTimeout(() => resolve(false), timeoutMs)
      proc.once("exit", () => {
        clearTimeout(t)
        resolve(true)
      })
    })
  }

  log(msg) {
    this.output.appendLine(`[PlantUML] ${msg}`)
  }
}

module.exports = { ServerManager }
