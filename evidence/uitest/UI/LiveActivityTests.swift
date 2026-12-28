import XCTest

/// Drives the real NightTurn build and iOS's own Lock Screen in the simulator.
final class LiveActivityTests: XCTestCase {
  let app = XCUIApplication(bundleIdentifier: "com.jonahrothman.nightturn")
  let springboard = XCUIApplication(bundleIdentifier: "com.apple.springboard")

  override func setUp() { continueAfterFailure = true }

  func shot(_ name: String) {
    let screen = XCUIScreen.main.screenshot()
    // Straight to the runner's disk too: the result bundle is not always readable.
    try? screen.pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/evidence/\(name).png"))
    let a = XCTAttachment(screenshot: screen)
    a.name = name; a.lifetime = .keepAlways; add(a)
  }
  func tree(_ name: String, _ of: XCUIApplication) {
    let text = of.debugDescription
    try? text.write(toFile: "/tmp/evidence/\(name).txt", atomically: true, encoding: .utf8)
    let a = XCTAttachment(string: text); a.name = name + "-tree"; a.lifetime = .keepAlways; add(a)
  }
  func wait(_ s: TimeInterval) { Thread.sleep(forTimeInterval: s) }
  func any(_ root: XCUIApplication, _ text: String) -> XCUIElement {
    root.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch
  }
  func button(_ root: XCUIApplication, _ text: String) -> XCUIElement {
    root.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch
  }
  func lock() {
    XCUIDevice.shared.perform(NSSelectorFromString("pressLockButton")); wait(2)
    XCUIDevice.shared.press(.home); wait(2)
  }
  func unlock() {
    let from = springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.995))
    from.press(forDuration: 0.05, thenDragTo: springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.2)))
    wait(2)
  }
  func allow() {
    for t in ["Always Allow", "Allow"] where springboard.buttons[t].exists { springboard.buttons[t].tap(); wait(2); return }
  }
  /// Tap a button on the Lock Screen and say how long the Lock Screen took to show the result.
  func press(_ label: String, expect: String, _ name: String) {
    let b = button(springboard, label)
    XCTAssertTrue(b.waitForExistence(timeout: 8), "\(name): no \(label) button")
    guard b.exists else { tree(name, springboard); shot(name + "-missing"); return }
    let began = Date(); b.tap()
    let ok = any(springboard, expect).waitForExistence(timeout: 25)
    print("EVIDENCE \(name): \(label) -> \(expect): \(ok) after \(String(format: "%.1f", Date().timeIntervalSince(began)))s, app state \(app.state.rawValue)")
    XCTAssertTrue(ok, "\(name): \(expect) never appeared")
    wait(1); shot(name)
    if !ok { tree(name, springboard) }
  }

  func testAll() {
    app.launch()
    XCTAssertTrue(any(app, "Start reading").waitForExistence(timeout: 60)); shot("00-tonight")

    // The Settings toggle, and one page laps so a lap passes its usual time within a test.
    app.open(URL(string: "nightturn:///settings-reading")!); wait(4)
    let toggle = app.switches["Live Activity"]
    XCTAssertTrue(toggle.waitForExistence(timeout: 10))
    let field = app.textFields.firstMatch
    field.tap(); field.typeText("1"); app.buttons["Use"].tap(); wait(2)
    // Relaunch puts the keyboard away and shows the setting was saved.
    app.terminate(); app.launch(); wait(4)
    app.open(URL(string: "nightturn:///settings-reading")!); wait(4)
    app.swipeUp(); wait(1); shot("01-settings-toggle"); tree("01-settings", app)
    toggle.tap(); wait(1)
    start(); lock(); shot("02-toggle-off-lock-screen")
    XCTAssertFalse(any(springboard, "usual").exists || any(springboard, "left to beat").exists, "activity shown while off")
    unlock(); app.activate(); wait(2)
    // Turned on during a session, it appears.
    app.open(URL(string: "nightturn:///settings-reading")!); wait(3)
    app.swipeUp(); wait(1)
    toggle.tap(); wait(2)
    app.open(URL(string: "nightturn:///timer")!); wait(3); shot("03-timer")

    // Dynamic Island, over the Home Screen.
    XCUIDevice.shared.press(.home); wait(6); shot("04-island-compact")
    let island = springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.035))
    island.press(forDuration: 1.2); wait(4); shot("05-island-expanded"); tree("05-island", springboard)
    press("Pause", expect: "Resume", "06-island-paused")
    press("Resume", expect: "Lap at page", "07-island-resumed")
    XCUIDevice.shared.press(.home); wait(4); shot("07-island-compact")
    XCUIDevice.shared.press(.home); wait(2)

    // Lock Screen, app asleep.
    lock(); shot("08-lock-first"); tree("08-lock", springboard); allow(); wait(1); shot("09-lock-running")
    press("Pause", expect: "Resume", "10-lock-paused")
    press("Resume", expect: "Lap at page", "11-lock-resumed")
    wait(4)
    press("Lap at page", expect: "Lap 2", "12-lock-lapped")
    // Nothing touches it now: iOS alone must turn it to Behind at about 70 seconds.
    let turned = any(springboard, "Behind").waitForExistence(timeout: 150)
    print("EVIDENCE stale: Behind shown with the app asleep: \(turned)"); XCTAssertTrue(turned)
    lock(); shot("13-lock-behind"); tree("13-behind", springboard)

    // Closed by force: the tap has to start the app in the background.
    unlock(); app.terminate(); wait(3); print("EVIDENCE killed: app state \(app.state.rawValue)")
    lock(); shot("14-killed-lock")
    press("Pause", expect: "Resume", "15-killed-paused")
    press("Resume", expect: "Lap at page", "16-killed-resumed")
    app.terminate(); wait(3)
    press("Lap at page", expect: "Lap 3", "17-killed-lapped")

    // Open the app: the laps are there, and it draws normally after a background start.
    unlock(); app.activate(); wait(5); shot("18-app-after"); tree("18-app", app)
    if button(app, "Back to the timer").exists { button(app, "Back to the timer").tap(); wait(3) }
    shot("19-timer-after"); tree("19-timer", app)
    XCTAssertTrue(any(app, "Lap 2, 1 pages").exists || any(app, "Lap 2").exists)
    // Tapping the activity itself opens the timer.
    // Discard ends the activity.
    button(app, "Discard this session").tap(); wait(1)
    if app.buttons["Discard session"].exists { app.buttons["Discard session"].tap() } else { app.alerts.buttons["Discard session"].tap() }
    wait(3); lock(); shot("20-ended-lock")
    XCTAssertFalse(any(springboard, "your usual").exists || any(springboard, "left to beat").exists, "still shown after the session ended")
  }

  func testQuick() {
    app.launch(); _ = any(app, "Start reading").waitForExistence(timeout: 60)
    start(); shot("q0-timer")
    XCUIDevice.shared.press(.home); wait(3); shot("q0-home")
    let island = springboard.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.035))
    island.press(forDuration: 1.2); wait(2); shot("q0-island"); allow()
    press("Pause", expect: "Resume", "q1-paused")
    press("Resume", expect: "Lap at page", "q2-resumed")
    XCUIDevice.shared.press(.home); wait(2)
    lock(); shot("q3-lock"); allow(); wait(1)
    press("Pause", expect: "Resume", "q4-lock-paused")
    unlock(); app.terminate(); wait(3); lock(); shot("q5-killed")
    press("Resume", expect: "Lap at page", "q6-killed-resumed")
  }

  func start() {
    app.open(URL(string: "nightturn:///start")!); wait(3)
    button(app, "Start the clock").tap(); wait(3)
  }
}
