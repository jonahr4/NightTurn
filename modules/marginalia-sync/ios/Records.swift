import ExpoModulesCore

// The shapes that cross to JavaScript. They mirror `lib/sync/wire.ts`, with a record's
// fields kept as the JSON text JavaScript wrote, so nothing here needs to know the schema.

// swiftlint:disable redundant_optional_initialization
struct WireRecord: Record {
  @Field var kind: String = ""
  @Field var id: String = ""
  @Field var version: Double = 0
  @Field var device: String = ""
  @Field var deleted: Bool = false
  @Field var fields: String? = nil
  @Field var tag: String? = nil

  init() {}

  init(_ r: CloudRecord) {
    kind = r.kind
    id = r.id
    version = r.version
    device = r.device
    deleted = r.deleted
    fields = r.fields
    tag = r.tag
  }

  var plain: CloudRecord {
    CloudRecord(kind: kind, id: id, version: version, device: device, deleted: deleted, fields: fields, tag: tag)
  }
}

struct AccountInfo: Record {
  @Field var status: String = "temporarilyUnavailable"
  @Field var user: String? = nil

  init() {}

  init(_ a: CloudAccount) {
    status = a.status
    user = a.user
  }
}

struct FetchPage: Record {
  @Field var records: [WireRecord] = []
  @Field var token: String = ""
  @Field var more: Bool = false

  init() {}

  init(_ p: CloudPage) {
    records = p.records.map(WireRecord.init)
    token = p.token
    more = p.more
  }
}

struct SaveOutcome: Record {
  @Field var kind: String = ""
  @Field var id: String = ""
  @Field var ok: Bool = false
  @Field var tag: String? = nil
  @Field var conflict: WireRecord? = nil
  @Field var error: String? = nil

  init() {}

  init(_ o: CloudOutcome) {
    kind = o.kind
    id = o.id
    ok = o.ok
    tag = o.tag
    conflict = o.conflict.map(WireRecord.init)
    error = o.error
  }
}
// swiftlint:enable redundant_optional_initialization

/// iCloud no longer has the zone this device was syncing with. JavaScript sends everything again.
final class ZoneResetException: Exception, @unchecked Sendable {
  override var code: String { "ZONE_RESET" }
  override var reason: String { "iCloud no longer has this library" }
}

final class NotConfiguredException: Exception, @unchecked Sendable {
  override var reason: String { "This build has no iCloud container" }
}

// CloudKit failures, by what the reader can do about them. The code tells JavaScript which;
// the reason carries CloudKit's own words for Settings.

/// No network, or iCloud is busy. Everything stays queued for the next try.
final class CloudOfflineException: GenericException<String>, @unchecked Sendable {
  override var code: String { "CLOUD_OFFLINE" }
  override var reason: String { param }
}

/// The device is not signed in to iCloud, or iCloud is off for this app.
final class CloudNoAccountException: GenericException<String>, @unchecked Sendable {
  override var code: String { "CLOUD_NO_ACCOUNT" }
  override var reason: String { param }
}

/// The container or entitlement is wrong: an Apple Developer setup problem, not a network one.
final class CloudNotSetUpException: GenericException<String>, @unchecked Sendable {
  override var code: String { "CLOUD_NOT_SET_UP" }
  override var reason: String { param }
}

/// Anything else CloudKit refused.
final class CloudFailedException: GenericException<String>, @unchecked Sendable {
  override var code: String { "CLOUD_FAILED" }
  override var reason: String { param }
}
