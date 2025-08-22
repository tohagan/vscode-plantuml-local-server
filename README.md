# PlantUML Local Server extension for Visual Studio Code

VS Code extension that runs PlantUML server in the background _only when VS Code is running_.

After installing, download your [PlantUML Jar file](https://plantuml.com/download) and configure it's location `plantumlServer.jarPath` in your user settings.
You can might also want to change port number as it defaults to `8080` which might conflict with your projects.

## Build the VSIX (vsce generates manifests for you)
```bash
npm i
npx @vscode/vsce package
# or
npm run package  # uses the local vsce binary
```
This produces `plantuml-local-server-js-0.1.2.vsix` in the project root.

## Configure in Settings
- `plantumlServer.jarPath` (required): absolute path to `plantuml.jar`
  - Windows supports forward slashes: `C:/Tools/plantuml/plantuml.jar`
- Optional: `plantumlServer.javaPath`, `plantumlServer.port`, `plantumlServer.autostart`

## Commands
- PlantUML Server: Start / Stop / Restart / Open Healthcheck

## Renderer setup
- **jebbs.plantuml**
  ```json
  "plantuml.render": "PlantUMLServer",
  "plantuml.server": "http://127.0.0.1:8080/plantuml"
  ```
- **Markdown Preview Enhanced**
  ```json
  "markdown-preview-enhanced.plantumlServer": "http://127.0.0.1:8080",
  "plantuml.render": "PlantUMLServer",
  "plantuml.server": "http://127.0.0.1:8080/plantuml"
  ```

## Notes
- The extension does **not** bundle PlantUML; download the JAR and accept its license.
- If you use Remote/WSL/SSH, install the VSIX in that context as well.
