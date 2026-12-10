# On-device text recognition for counting the words on a page (Apple Vision).
# Kept in apple/, not ios/: the repo's .gitignore drops every directory named ios/.
Pod::Spec.new do |s|
  s.name           = 'MarginaliaOcr'
  s.version        = '1.0.0'
  s.summary        = 'Reads the text on a photographed page with Apple Vision, on device.'
  s.description    = s.summary
  s.license        = 'UNLICENSED'
  s.author         = 'Jonah Rothman'
  s.homepage       = 'https://github.com/jonahr4/marginalia'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: 'https://github.com/jonahr4/marginalia.git' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.frameworks = 'Vision'

  s.source_files = '**/*.swift'
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
