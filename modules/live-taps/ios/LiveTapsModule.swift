import Expo
import ExpoModulesCore
import React
import UIKit

/// A button on the Live Activity runs expo-widgets' LiveActivityIntent in this process, which
/// posts a notification and is finished. That is enough while JavaScript is running. This covers
/// the other two cases:
/// - the app is suspended: iOS would suspend it again before JavaScript had saved the tap;
/// - iOS had closed the app: it is started in the background, where nothing starts React Native
///   (Expo's scene delegate does that, and no scene connects).
final class LiveTaps {
  static let shared = LiveTaps()

  /// `onUserInteraction` in expo-widgets' WidgetsModule.swift. tests/live-activity.test.ts checks it.
  static let posted = Notification.Name("onExpoWidgetsUserInteraction")
  private static let key = "NightTurnLiveTaps"
  /// Long enough to start React Native and open the library; iOS allows about 30 seconds.
  private static let longest: TimeInterval = 20

  private let lock = NSLock()
  /// Background time held for taps not yet taken, and for taps taken but not yet shown.
  private var held: [UIBackgroundTaskIdentifier] = []
  private var working: [UIBackgroundTaskIdentifier] = []

  func listen() {
    NotificationCenter.default.addObserver(forName: Self.posted, object: nil, queue: nil) { [weak self] note in
      guard let data = note.userInfo?["eventData"] as? [String: Any],
            let target = data["target"] as? String,
            let timestamp = data["timestamp"] as? Int else { return }
      self?.add(target: target, timestamp: timestamp)
    }
  }

  private func add(target: String, timestamp: Int) {
    let app = UIApplication.shared
    var task = UIBackgroundTaskIdentifier.invalid
    task = app.beginBackgroundTask(withName: "Live Activity button") { [weak self] in self?.end(task) }
    lock.withLock {
      // On disk, so a tap is not lost even if the app is closed before it is applied.
      UserDefaults.standard.set(stored() + [["target": target, "timestamp": timestamp]], forKey: Self.key)
      held.append(task)
    }
    DispatchQueue.main.asyncAfter(deadline: .now() + Self.longest) { [weak self] in self?.end(task) }
    DispatchQueue.main.async { Self.startReactNative() }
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
    let finished = lock.withLock { () -> [UIBackgroundTaskIdentifier] in
      defer { working = [] }
      return working
    }
    finished.forEach { UIApplication.shared.endBackgroundTask($0) }
  }

  private func end(_ task: UIBackgroundTaskIdentifier) {
    let mine = lock.withLock { () -> Bool in
      let had = held.contains(task) || working.contains(task)
      held.removeAll { $0 == task }
      working.removeAll { $0 == task }
      return had
    }
    if mine { UIApplication.shared.endBackgroundTask(task) }
  }

  private func stored() -> [[String: Any]] {
    UserDefaults.standard.array(forKey: Self.key) as? [[String: Any]] ?? []
  }

  /// Starts JavaScript without a screen. Does nothing if it is already running, and the scene
  /// delegate uses the same host when the app is opened. Not in development builds: the dev launcher picks their bundle.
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
    Function("waiting") { LiveTaps.shared.waiting }
    Function("take") { LiveTaps.shared.take() }
    Function("done") { LiveTaps.shared.done() }
  }
}
