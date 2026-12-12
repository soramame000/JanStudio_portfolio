import AppKit
import WebKit
import UniformTypeIdentifiers

final class StudioApplication: NSObject, NSApplicationDelegate, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    private var window: NSWindow!
    private var webView: WKWebView!
    private var loading: NSStackView!
    private var child: Process?
    private var output = Data()
    private var adminURL: URL?
    private var previewURL: URL?
    private var projectURL: URL!
    private var dirty = false
    private var busy = true
    private var discardApproved = false
    private var terminating = false
    private let instance = UUID().uuidString
    private var startupTimer: Timer?

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.regular)
        NSApp.appearance = NSAppearance(named: .darkAqua)
        makeMenu()
        let settings = WKWebViewConfiguration()
        settings.websiteDataStore = .nonPersistent()
        settings.userContentController.add(self, name: "studioState")
        webView = WKWebView(frame: .zero, configuration: settings)
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = false
        webView.isHidden = true
        window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 1240, height: 860), styleMask: [.titled, .closable, .miniaturizable, .resizable], backing: .buffered, defer: false)
        window.title = "JAN STUDIO 管理"
        window.minSize = NSSize(width: 780, height: 620)
        window.delegate = self
        window.setFrameAutosaveName("StudioManagerWindow")
        let content = NSView()
        content.wantsLayer = true
        content.layer?.backgroundColor = NSColor(red: 8/255, green: 15/255, blue: 21/255, alpha: 1).cgColor
        window.contentView = content
        let spinner = NSProgressIndicator()
        spinner.style = .spinning
        spinner.startAnimation(nil)
        let title = NSTextField(labelWithString: "JAN STUDIO を起動しています…")
        title.textColor = .white
        title.font = .systemFont(ofSize: 18, weight: .medium)
        loading = NSStackView(views: [spinner, title])
        loading.orientation = .vertical
        loading.spacing = 20
        for view in [loading!, webView!] { view.translatesAutoresizingMaskIntoConstraints = false; content.addSubview(view) }
        NSLayoutConstraint.activate([
            loading.centerXAnchor.constraint(equalTo: content.centerXAnchor), loading.centerYAnchor.constraint(equalTo: content.centerYAnchor),
            webView.leadingAnchor.constraint(equalTo: content.leadingAnchor), webView.trailingAnchor.constraint(equalTo: content.trailingAnchor),
            webView.topAnchor.constraint(equalTo: content.topAnchor), webView.bottomAnchor.constraint(equalTo: content.bottomAnchor)
        ])
        window.center()
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        do {
            guard let config = Bundle.main.url(forResource: "project", withExtension: "json"),
                  let data = try JSONSerialization.jsonObject(with: Data(contentsOf: config)) as? [String: String],
                  let root = data["root"] else { throw StartupError.invalidProject }
            projectURL = URL(fileURLWithPath: UserDefaults.standard.string(forKey: "projectRoot") ?? root, isDirectory: true)
            if !validProject(projectURL) { guard let selected = chooseProject() else { NSApp.terminate(nil); return }; projectURL = selected }
            try startServer()
        } catch { fail("起動できませんでした", detail: error.localizedDescription) }
    }

    private func validProject(_ url: URL) -> Bool {
        ["tools/studio/server.mjs", "content/gallery.json", "content/collection.json", "content/shop.json"].allSatisfy { FileManager.default.fileExists(atPath: url.appendingPathComponent($0).path) }
    }

    private func chooseProject() -> URL? {
        let panel = NSOpenPanel()
        panel.message = "ポートフォリオサイトのフォルダを選択してください。写真と設定はこのフォルダに保存します。"
        panel.canChooseDirectories = true; panel.canChooseFiles = false; panel.allowsMultipleSelection = false
        guard panel.runModal() == .OK, let selected = panel.url, validProject(selected) else { return nil }
        UserDefaults.standard.set(selected.path, forKey: "projectRoot")
        return selected
    }

    private func startServer() throws {
        guard let runtime = Bundle.main.url(forResource: "node", withExtension: nil, subdirectory: "runtime") else { throw StartupError.missingRuntime }
        let process = Process()
        let pipe = Pipe()
        process.executableURL = runtime
        process.arguments = [projectURL.appendingPathComponent("tools/studio/server.mjs").path]
        process.currentDirectoryURL = projectURL
        process.environment = ["STUDIO_PORT": "0", "STUDIO_APP_INSTANCE": instance, "STUDIO_PARENT_PID": String(ProcessInfo.processInfo.processIdentifier), "LANG": "ja_JP.UTF-8"]
        process.standardOutput = pipe
        process.standardError = FileHandle.nullDevice
        pipe.fileHandleForReading.readabilityHandler = { [weak self] handle in
            let bytes = handle.availableData
            if bytes.isEmpty { handle.readabilityHandler = nil; return }
            DispatchQueue.main.async { self?.receive(bytes) }
        }
        process.terminationHandler = { [weak self] _ in
            DispatchQueue.main.async {
                guard let self, !self.terminating else { return }
                self.busy = false
                self.fail("管理サーバーが停止しました", detail: "保存されていない変更は反映されません。アプリを開き直してください。サイトフォルダのファイルに問題がある場合は、ターミナルから npm run studio で診断できます。")
            }
        }
        child = process
        try process.run()
        startupTimer = Timer.scheduledTimer(withTimeInterval: 30, repeats: false) { [weak self] _ in
            self?.fail("管理画面の起動に時間がかかっています", detail: "サイトフォルダが利用できるか確認して、アプリを開き直してください。")
        }
    }

    private func receive(_ bytes: Data) {
        output.append(bytes)
        while let newline = output.firstIndex(of: 10) {
            let line = String(decoding: output[..<newline], as: UTF8.self)
            output.removeSubrange(...newline)
            guard line.hasPrefix("JANSTUDIO_READY "), let data = line.dropFirst(16).data(using: .utf8),
                  let ready = try? JSONSerialization.jsonObject(with: data) as? [String: Any], ready["instance"] as? String == instance,
                  let port = ready["port"] as? Int, (1024...65535).contains(port),
                  let preview = ready["previewUrl"] as? String, let url = URL(string: preview), url.host == "127.0.0.1", url.scheme == "http" else { continue }
            adminURL = URL(string: "http://127.0.0.1:\(port)/")
            previewURL = url
            webView.load(URLRequest(url: adminURL!))
        }
        if output.count > 64_000 { output.removeAll() }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        startupTimer?.invalidate()
        loading.isHidden = true
        webView.isHidden = false
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        if (error as NSError).code != NSURLErrorCancelled { fail("管理画面を表示できませんでした", detail: "アプリを開き直してください。") }
    }

    private func isAdmin(_ url: URL) -> Bool { url.scheme == "http" && url.host == adminURL?.host && url.port == adminURL?.port }
    private func openExternal(_ url: URL) {
        if url.scheme == "https" || (url.scheme == "http" && url.host == previewURL?.host && url.port == previewURL?.port) { NSWorkspace.shared.open(url) }
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = navigationAction.request.url else { decisionHandler(.cancel); return }
        if isAdmin(url), navigationAction.targetFrame?.isMainFrame != false { decisionHandler(.allow) }
        else { if navigationAction.navigationType == .linkActivated { openExternal(url) }; decisionHandler(.cancel) }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let url = message.frameInfo.request.url, isAdmin(url), let state = message.body as? [String: Bool] else { return }
        dirty = state["dirty"] ?? true; busy = state["busy"] ?? true
        window.isDocumentEdited = dirty
    }

    func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
        guard let url = frame.request.url, isAdmin(url) else { completionHandler(nil); return }
        let panel = NSOpenPanel()
        panel.message = "展示する写真を選択してください。元画像は変更しません。"
        panel.allowedContentTypes = [.jpeg, .png, .webP]
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.canChooseDirectories = false
        panel.beginSheetModal(for: window) { result in completionHandler(result == .OK ? panel.urls : nil) }
    }

    private func canLeave() -> Bool {
        if discardApproved { return true }
        if busy {
            let alert = NSAlert(); alert.messageText = "処理の完了をお待ちください"; alert.informativeText = "写真の変換・保存中は管理画面を閉じられません。"; alert.runModal()
            return false
        }
        if !dirty { return true }
        let alert = NSAlert()
        alert.messageText = "保存されていない変更があります"
        alert.informativeText = "保存するには管理画面に戻り、「変更を保存」を押してください。"
        alert.addButton(withTitle: "管理画面に戻る")
        alert.addButton(withTitle: "保存せずに閉じる")
        return alert.runModal() == .alertSecondButtonReturn
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool { let result = canLeave(); if result { discardApproved = true }; return result }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply { canLeave() ? .terminateNow : .terminateCancel }
    func applicationWillTerminate(_ notification: Notification) { terminating = true; startupTimer?.invalidate(); if child?.isRunning == true { child?.terminate() } }
    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool { window.makeKeyAndOrderFront(nil); return true }

    @objc private func save() { if !busy { webView.evaluateJavaScript("document.getElementById('save').click()", completionHandler: nil) } }
    @objc private func reload() { if canLeave() { dirty = false; busy = true; webView.reload() } }
    @objc private func revealProject() { if let projectURL { NSWorkspace.shared.selectFile(nil, inFileViewerRootedAtPath: projectURL.path) } }
    @objc private func about() {
        NSApp.orderFrontStandardAboutPanel(options: [.applicationName: "JAN STUDIO 管理", .applicationVersion: "1.0", .credits: NSAttributedString(string: "写真・受賞作・限定プリントを、このMacで管理。\nWeb UI / WebKit / Node.js\n保存と本番公開は別の操作です。")])
    }

    private func makeMenu() {
        let menu = NSMenu()
        let app = NSMenuItem(); menu.addItem(app); app.submenu = NSMenu(title: "JAN STUDIO 管理")
        app.submenu?.addItem(withTitle: "JAN STUDIO 管理について", action: #selector(about), keyEquivalent: "").target = self
        app.submenu?.addItem(.separator())
        app.submenu?.addItem(withTitle: "JAN STUDIO 管理を終了", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let file = NSMenuItem(); menu.addItem(file); file.submenu = NSMenu(title: "ファイル")
        file.submenu?.addItem(withTitle: "変更を保存", action: #selector(save), keyEquivalent: "s").target = self
        file.submenu?.addItem(withTitle: "サイトフォルダを開く", action: #selector(revealProject), keyEquivalent: "").target = self
        file.submenu?.addItem(withTitle: "ウインドウを閉じる", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        let edit = NSMenuItem(); menu.addItem(edit); edit.submenu = NSMenu(title: "編集")
        for (title, selector, key) in [("取り消す", "undo:", "z"), ("切り取り", "cut:", "x"), ("コピー", "copy:", "c"), ("ペースト", "paste:", "v"), ("すべてを選択", "selectAll:", "a")] { edit.submenu?.addItem(withTitle: title, action: Selector(selector), keyEquivalent: key) }
        let view = NSMenuItem(); menu.addItem(view); view.submenu = NSMenu(title: "表示")
        view.submenu?.addItem(withTitle: "管理画面を再読み込み", action: #selector(reload), keyEquivalent: "r").target = self
        NSApp.mainMenu = menu
    }

    private func fail(_ title: String, detail: String) {
        guard !terminating else { return }
        startupTimer?.invalidate()
        let alert = NSAlert(); alert.messageText = title; alert.informativeText = detail; alert.runModal()
        terminating = true; busy = false; dirty = false; NSApp.terminate(nil)
    }

    private enum StartupError: LocalizedError {
        case invalidProject, missingRuntime
        var errorDescription: String? { self == .invalidProject ? "サイトフォルダの設定が見つかりません。アプリを作り直してください。" : "起動用ランタイムが見つかりません。アプリを作り直してください。" }
    }
}

let application = NSApplication.shared
let delegate = StudioApplication()
application.delegate = delegate
application.run()
