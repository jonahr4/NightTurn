// The iCloud capability and the Info.plist key the module checks, set together so a build can
// never have one without the other.
//
// MARGINALIA_ICLOUD_ENV (set per build profile in eas.json) picks the CloudKit environment.
// Unset: Apple's default, which is Production for every EAS device build (internal and App
// Store alike). "Development" lets a phone build sync before the schema is deployed: CloudKit
// creates the record types there on first save, ready to deploy to Production.
const { withEntitlementsPlist, withInfoPlist } = require('expo/config-plugins');

const ENVIRONMENTS = ['Development', 'Production'];

module.exports = function withMarginaliaSync(config, { container } = {}) {
  if (!container) throw new Error('marginalia-sync: set the iCloud container, e.g. iCloud.com.example.app');
  const environment = process.env.MARGINALIA_ICLOUD_ENV;
  if (environment && !ENVIRONMENTS.includes(environment)) {
    throw new Error(`marginalia-sync: MARGINALIA_ICLOUD_ENV must be ${ENVIRONMENTS.join(' or ')}, not "${environment}"`);
  }
  config = withEntitlementsPlist(config, (c) => {
    c.modResults['com.apple.developer.icloud-container-identifiers'] = [container];
    c.modResults['com.apple.developer.icloud-services'] = ['CloudKit'];
    if (environment) c.modResults['com.apple.developer.icloud-container-environment'] = environment;
    else delete c.modResults['com.apple.developer.icloud-container-environment'];
    return c;
  });
  return withInfoPlist(config, (c) => {
    c.modResults.MarginaliaICloudContainer = container;
    return c;
  });
};
