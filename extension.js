// @ts-check
const vscode = require('vscode');
const { ServerManager } = require('./serverManager');

let manager = null;

/** @param {vscode.ExtensionContext} ctx */
async function activate(ctx) {
  manager = new ServerManager(ctx);

  ctx.subscriptions.push(
    vscode.commands.registerCommand('plantumlServer.start', () => manager?.start()),
    vscode.commands.registerCommand('plantumlServer.stop', () => manager?.stop()),
    vscode.commands.registerCommand('plantumlServer.restart', () => manager?.restart()),
    vscode.commands.registerCommand('plantumlServer.openHealth', () => manager?.openHealth())
  );

  manager.initStatusBar();

  const autostart = vscode.workspace.getConfiguration().get('plantumlServer.autostart', true);
  if (autostart) manager.start();
}

async function deactivate() { await manager?.stop(); }

module.exports = { activate, deactivate };
