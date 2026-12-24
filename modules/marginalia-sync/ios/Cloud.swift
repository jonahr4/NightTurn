import CloudKit

// The CloudKit private database, one zone, one CKRecord per row. Deciding what wins is the
// JavaScript engine's job; this only fetches by change token and saves only over the copy a
// record was based on, reporting the server's copy when it has moved on.

struct CloudRecord: Sendable {
  var kind: String
  var id: String
  var version: Double
  var device: String
  var deleted: Bool
  var fields: String?
  var tag: String?
}

struct CloudAccount: Sendable {
  var status: String
  var user: String?
}

struct CloudPage: Sendable {
  var records: [CloudRecord]
  var token: String
  var more: Bool
}

struct CloudOutcome: Sendable {
  var kind: String
  var id: String
  var ok = false
  var tag: String?
  var conflict: CloudRecord?
  var error: String?
}

enum CloudError: Error {
  /// iCloud no longer has the zone (iCloud data reset, or deleted in Settings).
  case zoneReset
}

actor Cloud {
  private let container: CKContainer
  private let zoneID = CKRecordZone.ID(zoneName: "Library", ownerName: CKCurrentUserDefaultName)
  private var zoneReady = false
  // CloudKit refuses more than 400 records in one request.
  private let batch = 200

  init(containerID: String) {
    container = CKContainer(identifier: containerID)
  }

  private var database: CKDatabase { container.privateCloudDatabase }

  func account() async throws -> CloudAccount {
    let status = try await container.accountStatus()
    var info = CloudAccount(status: "couldNotDetermine")
    switch status {
    case .available: info.status = "available"
    case .noAccount: info.status = "noAccount"
    case .restricted: info.status = "restricted"
    // Signed in, but iOS wants the password again before iCloud can be used.
    case .temporarilyUnavailable: info.status = "temporarilyUnavailable"
    default: break
    }
    if status == .available {
      // Scoped to this app's container: it tells accounts apart without naming anyone.
      info.user = try await container.userRecordID().recordName
    }
    return info
  }

  func fetch(token: String?) async throws -> CloudPage {
    try await ensureZone()
    let since = token.flatMap(Self.decodeToken)
    let changes: (modificationResultsByID: [CKRecord.ID: Result<CKDatabase.RecordZoneChange.Modification, Error>], deletions: [CKDatabase.RecordZoneChange.Deletion], changeToken: CKServerChangeToken, moreComing: Bool)
    do {
      changes = try await database.recordZoneChanges(inZoneWith: zoneID, since: since)
    } catch let error as CKError where error.code == .changeTokenExpired {
      // Start over from nothing; records already applied are recognised and skipped.
      changes = try await database.recordZoneChanges(inZoneWith: zoneID, since: nil)
    } catch let error as CKError where Self.zoneGone(error) {
      zoneReady = false
      throw CloudError.zoneReset
    }

    var records: [CloudRecord] = []
    for result in changes.modificationResultsByID.values {
      // A record that failed to arrive must not be skipped past: fail the page, keep the old token.
      let record = try result.get().record
      if let plain = Self.plain(from: record) { records.append(plain) }
    }
    // Rows are never deleted in CloudKit (a deletion is a record marked deleted), so
    // `changes.deletions` only ever holds what someone removed by hand in the dashboard.
    return CloudPage(records: records, token: try Self.encodeToken(changes.changeToken), more: changes.moreComing)
  }

  func save(records: [CloudRecord]) async throws -> [CloudOutcome] {
    try await ensureZone()
    var outcomes: [CloudOutcome] = []
    var start = 0
    while start < records.count {
      let end = min(start + batch, records.count)
      outcomes += try await saveBatch(Array(records[start..<end]))
      start = end
    }
    return outcomes
  }

  private func saveBatch(_ plains: [CloudRecord]) async throws -> [CloudOutcome] {
    let records = plains.map(record(from:))
    let results: [CKRecord.ID: Result<CKRecord, Error>]
    do {
      results = try await database.modifyRecords(saving: records, deleting: [], savePolicy: .ifServerRecordUnchanged, atomically: false).saveResults
    } catch let error as CKError where Self.zoneGone(error) {
      zoneReady = false
      throw CloudError.zoneReset
    }

    var outcomes: [CloudOutcome] = []
    var fresh: [CloudRecord] = []
    for (plain, sent) in zip(plains, records) {
      var outcome = CloudOutcome(kind: plain.kind, id: plain.id)
      switch results[sent.recordID] {
      case .success(let saved):
        outcome.ok = true
        outcome.tag = Self.encodeTag(saved)
      case .failure(let error):
        let ckError = error as? CKError
        if ckError?.code == .serverRecordChanged, let server = ckError?.serverRecord, let remote = Self.plain(from: server) {
          outcome.conflict = remote
        } else if ckError?.code == .unknownItem, plain.tag != nil {
          // Based on a copy the server no longer has (its zone was recreated): send as new.
          var retry = plain
          retry.tag = nil
          fresh.append(retry)
          continue
        } else if let ckError, Self.zoneGone(ckError) {
          zoneReady = false
          throw CloudError.zoneReset
        } else {
          outcome.error = error.localizedDescription
        }
      case nil:
        outcome.error = "iCloud did not answer for this record"
      }
      outcomes.append(outcome)
    }
    if !fresh.isEmpty { outcomes += try await saveBatch(fresh) }
    return outcomes
  }

  private func ensureZone() async throws {
    if zoneReady { return }
    let zone = CKRecordZone(zoneID: zoneID)
    let saved = try await database.modifyRecordZones(saving: [zone], deleting: [])
    if let result = saved.saveResults[zoneID] { _ = try result.get() }
    zoneReady = true
  }

  private static func zoneGone(_ error: CKError) -> Bool {
    error.code == .zoneNotFound || error.code == .userDeletedZone
  }

  // MARK: Records

  private func recordID(kind: String, id: String) -> CKRecord.ID {
    CKRecord.ID(recordName: "\(kind):\(id)", zoneID: zoneID)
  }

  private func record(from plain: CloudRecord) -> CKRecord {
    let id = recordID(kind: plain.kind, id: plain.id)
    let record: CKRecord
    if let tag = plain.tag, let restored = Self.decodeTag(tag), restored.recordID == id {
      record = restored
    } else {
      record = CKRecord(recordType: Self.recordType(plain.kind), recordID: id)
    }
    record["kind"] = plain.kind as NSString
    record["rowId"] = plain.id as NSString
    record["version"] = NSNumber(value: Int64(plain.version))
    record["device"] = plain.device as NSString
    record["deleted"] = NSNumber(value: plain.deleted ? 1 : 0)
    record["fields"] = plain.deleted ? nil : plain.fields.map { $0 as NSString }
    return record
  }

  private static func plain(from record: CKRecord) -> CloudRecord? {
    guard let kind = record["kind"] as? String, let id = record["rowId"] as? String else { return nil }
    return CloudRecord(
      kind: kind,
      id: id,
      version: (record["version"] as? NSNumber)?.doubleValue ?? 0,
      device: record["device"] as? String ?? "",
      deleted: (record["deleted"] as? NSNumber)?.boolValue ?? false,
      fields: record["fields"] as? String,
      tag: encodeTag(record)
    )
  }

  private static func recordType(_ kind: String) -> String {
    kind.prefix(1).uppercased() + kind.dropFirst()
  }

  // MARK: Opaque strings for JavaScript to store

  /// The record's system fields, including the server's change tag the next save is based on.
  private static func encodeTag(_ record: CKRecord) -> String {
    let coder = NSKeyedArchiver(requiringSecureCoding: true)
    record.encodeSystemFields(with: coder)
    coder.finishEncoding()
    return coder.encodedData.base64EncodedString()
  }

  private static func decodeTag(_ tag: String) -> CKRecord? {
    guard let data = Data(base64Encoded: tag), let coder = try? NSKeyedUnarchiver(forReadingFrom: data) else { return nil }
    coder.requiresSecureCoding = true
    defer { coder.finishDecoding() }
    return CKRecord(coder: coder)
  }

  private static func encodeToken(_ token: CKServerChangeToken) throws -> String {
    try NSKeyedArchiver.archivedData(withRootObject: token, requiringSecureCoding: true).base64EncodedString()
  }

  private static func decodeToken(_ token: String) -> CKServerChangeToken? {
    guard let data = Data(base64Encoded: token) else { return nil }
    return try? NSKeyedUnarchiver.unarchivedObject(ofClass: CKServerChangeToken.self, from: data)
  }
}
