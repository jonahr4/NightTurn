import CloudKit
import ExpoModulesCore
import Foundation

public class MarginaliaSyncModule: Module {
  // Set by the config plugin alongside the iCloud entitlement. A build without it (or one
  // signed without the capability) must never touch CloudKit, which would crash.
  private static let containerID = Bundle.main.object(forInfoDictionaryKey: "MarginaliaICloudContainer") as? String
  private let cloud: Cloud? = MarginaliaSyncModule.containerID.map { Cloud(containerID: $0) }

  public func definition() -> ModuleDefinition {
    Name("MarginaliaSync")

    Function("isAvailable") { () -> Bool in
      MarginaliaSyncModule.containerID != nil
    }

    AsyncFunction("account") { () async throws -> AccountInfo in
      let cloud = try self.use()
      return AccountInfo(try await Self.run { try await cloud.account() })
    }

    AsyncFunction("fetch") { (token: String?) async throws -> FetchPage in
      let cloud = try self.use()
      return FetchPage(try await Self.run { try await cloud.fetch(token: token) })
    }

    AsyncFunction("save") { (records: [WireRecord]) async throws -> [SaveOutcome] in
      let cloud = try self.use()
      let plain = records.map(\.plain)
      return try await Self.run { try await cloud.save(records: plain) }.map(SaveOutcome.init)
    }
  }

  private func use() throws -> Cloud {
    guard let cloud else { throw NotConfiguredException() }
    return cloud
  }

  private static func run<T: Sendable>(_ task: @Sendable () async throws -> T) async throws -> T {
    do {
      return try await task()
    } catch CloudError.zoneReset {
      throw ZoneResetException()
    } catch let error as CKError {
      throw describe(error)
    }
  }

  /// Tells JavaScript what kind of failure this was, so Settings never shows a broken setup
  /// as "Waiting for a connection".
  private static func describe(_ error: CKError) -> Exception {
    let message = error.localizedDescription
    switch error.code {
    case .networkUnavailable, .networkFailure, .serviceUnavailable, .requestRateLimited, .zoneBusy:
      return CloudOfflineException(message)
    case .notAuthenticated:
      return CloudNoAccountException(message)
    case .badContainer, .missingEntitlement, .permissionFailure, .badDatabase:
      return CloudNotSetUpException(message)
    default:
      return CloudFailedException(message)
    }
  }
}
