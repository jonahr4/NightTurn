// The iCloud capability and the Info.plist key the module checks, set together so a build can
// never have one without the other.
const { withEntitlementsPlist, withInfoPlist } = require('expo/config-plugins');

module.exports = function withMarginaliaSync(config, { container } = {}) {
  if (!container) throw new Error('marginalia-sync: set the iCloud container, e.g. iCloud.com.example.app');
  config = withEntitlementsPlist(config, (c) => {
    c.modResults['com.apple.developer.icloud-container-identifiers'] = [container];
    c.modResults['com.apple.developer.icloud-services'] = ['CloudKit'];
    return c;
  });
  return withInfoPlist(config, (c) => {
    c.modResults.MarginaliaICloudContainer = container;
    return c;
  });
};
