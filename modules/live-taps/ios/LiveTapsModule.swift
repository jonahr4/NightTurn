import Expo
import ExpoModulesCore
import React
import UIKit

/// A button on the Live Activity runs expo-widgets' LiveActivityIntent in this process, which
/// posts a notification and is finished, before JavaScript has done anything. iOS then has no
/// reason to keep the app going. So this:
/// - keeps the tap on disk until JavaScript takes it;
/// - starts React Native if iOS had closed the app. Expo's scene delegate normally does that,
///   and a tap brings no scene;
/// - holds the intent open until the result is on the Lock Screen, so iOS runs the app at full
///   speed until then.
final class LiveTaps {
  static let shared = LiveTaps()

  /// `onUserInteraction` in expo-widgets' WidgetsModule.swift. tests/live-activity.test.ts checks it.
  static let posted = Notification.Name("onExpoWidgetsUserInteraction")
  private static let key = "NightTurnLiveTaps"
  /// Long enough to start React Native and open the library. iOS allows about 30 seconds.
  private static let longest: TimeInterval = 20

  /// One tap being worked on: background time, and the intent waiting for it.
  private final class Hold {
    var task = UIBackgroundTaskIdentifier.invalid
    let shown = DispatchSemaphore(value: 0)
  }

  private let lock = NSLock()
  /// Taps not yet taken, and taps taken but not yet shown.
  private var held: [Hold] = []
  private var working: [Hold] = []
  private var waitingIntent = false
  /// Tells JavaScript there is something to take. Nil until it is listening.
  private var tell: (() -> Void)?

  func listen() {
    // Runs on the intent's own thread, inside its perform().
    NotificationCenter.default.addObserver(forName: Self.posted, object: nil, queue: nil) { [weak self] note in
      guard let data = note.userInfo?["eventData"] as? [String: Any],
            let target = data["target"] as? String,
            let timestamp = data["timestamp"] as? Int else { return }
      self?.add(target: target, timestamp: timestamp)
    }
  }

  func onTap(_ tell: (() -> Void)?) {
    lock.withLock { self.tell = tell }
  }

  private func add(target: String, timestamp: Int) {
    let hold = Hold()
    hold.task = UIApplication.shared.beginBackgroundTask(withName: "Live Activity button") { [weak self] in self?.end(hold) }
    let (tell, wait) = lock.withLock { () -> ((() -> Void)?, Bool) in
      // On disk, so a tap is not lost even if the app is closed before it is applied.
      UserDefaults.standard.set(stored() + [["target": target, "timestamp": timestamp]], forKey: Self.key)
      held.append(hold)
      // One at a time: the thread is from the small pool the update itself needs.
      let wait = !waitingIntent && !Thread.isMainThread && (self.tell != nil || Self.startsReactNative)
      if wait { waitingIntent = true }
      return (self.tell, wait)
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + Self.longest) { [weak self] in self?.end(hold) }
    if let tell { tell() } else { DispatchQueue.main.async { Self.startReactNative() } }
    if wait {
      _ = hold.shown.wait(timeout: .now() + Self.longest)
      lock.withLock { waitingIntent = false }
    }
  }

  var waiting: Bool { lock.withLock { !stored().isEmpty } }

  func take() -> [[String: Any]] {
    lock.withLock {
      let taps = stored()
      UserDefaults.standard.removeObject(forKey: Self.key)
      working += held
      held = []
      return taps
    }
  }

  /// The taps last taken are saved and on the Lock Screen.
  func done() {
    lock.withLock { working }.forEach(end)
  }

  private func end(_ hold: Hold) {
    let mine = lock.withLock { () -> Bool in
      let had = (held + working).contains { $0 === hold }
      held.removeAll { $0 === hold }
      working.removeAll { $0 === hold }
      return had
    }
    guard mine else { return }
    hold.shown.signal()
    UIApplication.shared.endBackgroundTask(hold.task)
  }

  private func stored() -> [[String: Any]] {
    UserDefaults.standard.array(forKey: Self.key) as? [[String: Any]] ?? []
  }

  /// Not in development builds: the dev launcher picks their bundle.
  private static var startsReactNative: Bool {
    #if DEBUG
    false
    #else
    true
    #endif
  }

  /// Starts JavaScript without a screen. Does nothing if it is already running, and the scene
  /// delegate uses the same host when the app is opened.
  @MainActor
  private static func startReactNative() {
    #if !DEBUG
    guard let provider = UIApplication.shared.delegate as? ExpoReactNativeFactoryProvider,
          let factory = provider.reactNativeFactory else { return }
    // Not RCTDevMenuConfiguration.default(): it is nil in release builds, which Swift is not told.
    factory.rootViewFactory.initializeReactHost(
      launchOptions: nil,
      bundleConfiguration: factory.bundleConfiguration,
      devMenuConfiguration: factory.devMenuConfiguration ?? RCTDevMenuConfiguration()
    )
    #endif
  }
}

public final class LiveTapsAppDelegateSubscriber: ExpoAppDelegateSubscriber {
  public func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    LiveTaps.shared.listen()
    return true
  }
}

public final class LiveTapsModule: Module {
  public func definition() -> ModuleDefinition {
    Name("NightTurnLiveTaps")
    Events("tap")
    OnStartObserving("tap") { LiveTaps.shared.onTap { [weak self] in self?.sendEvent("tap") } }
    OnStopObserving("tap") { LiveTaps.shared.onTap(nil) }
    Function("waiting") { LiveTaps.shared.waiting }
    Function("take") { LiveTaps.shared.take() }
    Function("done") { LiveTaps.shared.done() }
  }
}
